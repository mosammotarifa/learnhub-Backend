
import type { RequestHandler } from "express";
import { MongoServerError, ObjectId } from "mongodb";
import { getDatabase, withTransaction } from "../config/db.js";
import { AppError } from "../utils/app-error.js";
import { createCheckoutSchema, paymentQuerySchema } from "../validations/payment.validation.js";
import { Course } from "../types/course.type.js";
import { Order } from "../types/order.type.js";
import { Payment } from "../types/payment.type.js";
import { stripe } from "../config/stripe.js";
import { env } from "../config/env.js";
import { buildPaginationMeta } from "../utils/pagination.js";
import { reconcilePendingStudentPayments } from "../utils/payment-settlement.js";



const db = () => getDatabase();

export const createCheckoutSession: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const parsed = createCheckoutSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: parsed.error.issues,
    });
    return;
  }

  const courseId = new ObjectId(parsed.data.courseId);

  const course = await db().collection<Course>("courses").findOne({
    _id: courseId,
    status: "published",
    isDeleted: false,
  });

  if (!course) {
    throw new AppError("Published course not found", 404);
  }

  // Prevent duplicate purchases
  const existingEnrollment = await db()
    .collection("enrollments")
    .findOne({
      studentId: req.user.id,
      courseId,
      status: "active",
    });

  if (existingEnrollment) {
    throw new AppError("You are already enrolled in this course", 409);
  }

  // Supersede any stale pending checkout for the same student and course
  const existingPendingPayment = await db()
    .collection<Payment>("payments")
    .findOne({
      studentId: req.user.id,
      courseId,
      status: "pending",
    });

  if (existingPendingPayment) {
    if (existingPendingPayment.stripeCheckoutSessionId) {
      try {
        const existingSession = await stripe.checkout.sessions.retrieve(
          existingPendingPayment.stripeCheckoutSessionId,
        );

        if (existingSession.payment_status === "paid") {
          throw new AppError(
            "Payment for this course has already been completed and is awaiting confirmation",
            409,
          );
        }

        if (existingSession.status === "open") {
          await stripe.checkout.sessions.expire(existingSession.id);
        }
      } catch (stripeError) {
        if (stripeError instanceof AppError) {
          throw stripeError;
        }
      }
    }

    const supersedeAt = new Date();
    await withTransaction(async (session) => {
      const txOpts = session ? { session } : {};
      await db().collection<Payment>("payments").updateOne(
        { _id: existingPendingPayment._id, status: "pending" },
        {
          $set: {
            status: "failed",
            failureReason: "Superseded by a new checkout session",
            updatedAt: supersedeAt,
          },
        },
        txOpts,
      );
      await db().collection<Order>("orders").updateOne(
        { _id: existingPendingPayment.orderId, status: "pending" },
        {
          $set: {
            status: "failed",
            updatedAt: supersedeAt,
          },
        },
        txOpts,
      );
    });
  }

  // Convert course price to smallest currency unit
  const currency = env.STRIPE_CURRENCY.toLowerCase();
  const amount = Math.round(course.price * 100);

  if (amount <= 0) {
    throw new AppError("Invalid course price", 400);
  }

  const orderId = new ObjectId();
  const paymentId = new ObjectId();
  const now = new Date();

  const order: Order = {
    _id: orderId,
    studentId: req.user.id,
    courseId,
    amount,
    currency,
    status: "pending",
    createdAt: now,
    updatedAt: now,
  };

  const payment: Payment = {
    _id: paymentId,
    orderId,
    studentId: req.user.id,
    courseId,
    amount,
    currency,
    provider: "stripe",
    status: "pending",
    stripeCheckoutSessionId: null,
    stripePaymentIntentId: null,
    failureReason: null,
    refundedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await withTransaction(async (session) => {
      const txOpts = session ? { session } : {};
      await db().collection<Order>("orders").insertOne(order, txOpts);
      await db().collection<Payment>("payments").insertOne(payment, txOpts);
    });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      throw new AppError(
        "A checkout session is already in progress for this course",
        409,
      );
    }
    throw error;
  }

  let createdSessionId: string | null = null;

  try {
    const checkoutSession = await stripe.checkout.sessions.create({
      mode: "payment",
      allowed_payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency,
            product_data: {
              name: course.title,
              description: course.subtitle,
            },
            unit_amount: amount,
          },
          quantity: 1,
        },
      ],
      metadata: {
        orderId: orderId.toHexString(),
        paymentId: paymentId.toHexString(),
        studentId: req.user.id,
        courseId: courseId.toHexString(),
      },
      success_url: env.STRIPE_SUCCESS_URL,
      cancel_url: env.STRIPE_CANCEL_URL,
    });

    createdSessionId = checkoutSession.id;

    if (!checkoutSession.url) {
      throw new AppError("Failed to generate Stripe checkout URL", 502);
    }

    await db().collection<Payment>("payments").updateOne(
      { _id: paymentId, status: "pending" },
      {
        $set: {
          stripeCheckoutSessionId: checkoutSession.id,
          updatedAt: new Date(),
        },
      },
    );

    res.status(201).json({
      success: true,
      message: "Checkout session created successfully",
      data: {
        orderId: orderId.toHexString(),
        checkoutUrl: checkoutSession.url,
      },
    });
  } catch (error) {
    if (createdSessionId) {
      await stripe.checkout.sessions.expire(createdSessionId).catch(() => {});
    }

    const failedAt = new Date();
    await withTransaction(async (session) => {
      const txOpts = session ? { session } : {};
      await db().collection<Order>("orders").updateOne(
        { _id: orderId, status: "pending" },
        { $set: { status: "failed", updatedAt: failedAt } },
        txOpts,
      );

      await db().collection<Payment>("payments").updateOne(
        { _id: paymentId, status: "pending" },
        {
          $set: {
            status: "failed",
            failureReason: "Stripe checkout session creation failed",
            updatedAt: failedAt,
          },
        },
        txOpts,
      );
    });

    throw error;
  }
};
// Student: Get my payment history
export const getMyPayments: RequestHandler = async (req, res) => {
  const parsed = paymentQuerySchema.safeParse(req.query);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: parsed.error.issues,
    });
    return;
  }

  const { page, limit, status } = parsed.data;
  const studentId = req.user!.id;

  await reconcilePendingStudentPayments(db(), studentId);

  const filter = {
    studentId,
    ...(status ? { status } : {}),
  };

  const database = getDatabase();

  const [payments, totalPayments] = await Promise.all([
    database
      .collection<Payment>("payments")
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),

    database.collection<Payment>("payments").countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    message: "Payment history retrieved successfully",
    data: {
      payments,
      pagination: buildPaginationMeta(totalPayments, page, limit),
    },
  });
};

// Admin: Get all payments
export const getAllPayments: RequestHandler = async (req, res) => {
  const parsed = paymentQuerySchema.safeParse(req.query);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: parsed.error.issues,
    });
    return;
  }

  const { page, limit, status } = parsed.data;

  const filter = status ? { status } : {};
  const database = db();

  const [payments, totalPayments] = await Promise.all([
    database
      .collection<Payment>("payments")
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),

    database.collection<Payment>("payments").countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    message: "All payments retrieved successfully",
    data: {
      payments,
      pagination: buildPaginationMeta(totalPayments, page, limit),
    },
  });
};