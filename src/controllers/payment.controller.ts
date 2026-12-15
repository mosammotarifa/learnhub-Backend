
import type { RequestHandler } from "express";
import { ObjectId } from "mongodb";
import { getDatabase } from "../config/db.js";
import { AppError } from "../utils/app-error.js";
import { createCheckoutSchema } from "../validations/payment.validation.js";
import { Course } from "../types/course.type.js";
import { Order } from "../types/order.type.js";
import { Payment } from "../types/payment.type.js";
import { stripe } from "../config/stripe.js";



const db = () => getDatabase();

export const createCheckoutSession: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const parsed = createCheckoutSchema.safeParse(req.body);

  if (!parsed.success) {
    throw new AppError("Validation failed", 400, parsed.error.issues);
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
    });

  if (existingEnrollment) {
    throw new AppError("You are already enrolled in this course", 409);
  }

  // Convert USD to cents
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
    currency: "usd",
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
    currency: "usd",
    provider: "stripe",
    status: "pending",
    stripeCheckoutSessionId: null,
    stripePaymentIntentId: null,
    failureReason: null,
    refundedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  await db().collection<Order>("orders").insertOne(order);
  await db().collection<Payment>("payments").insertOne(payment);

  try {
    const checkoutSession = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "usd",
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

    await db().collection<Payment>("payments").updateOne(
      { _id: paymentId },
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
    await db().collection<Order>("orders").updateOne(
      { _id: orderId },
      { $set: { status: "failed", updatedAt: new Date() } },
    );

    await db().collection<Payment>("payments").updateOne(
      { _id: paymentId },
      {
        $set: {
          status: "failed",
          failureReason: "Stripe checkout session creation failed",
          updatedAt: new Date(),
        },
      },
    );

    throw error;
  }
};
