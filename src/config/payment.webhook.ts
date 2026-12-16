import type { RequestHandler } from "express";
import Stripe from "stripe";
import {
  type ClientSession,
  type Collection,
  MongoServerError,
  ObjectId,
} from "mongodb";

import { stripe } from "./stripe.js";
import { env } from "./env.js";
import { getDatabase, withTransaction } from "./db.js";

import type { Payment } from "../types/payment.type.js";
import type { Order } from "../types/order.type.js";
import type { Enrollment } from "../types/enrollment.type.js";
import type { StripeWebhookEvent } from "../types/stripe-event.type.js";

const ensureEnrollment = async (
  enrollments: Collection<Enrollment>,
  params: {
    studentId: string;
    courseId: ObjectId;
    orderId: ObjectId;
    paymentId: ObjectId;
    now: Date;
  },
  session?: ClientSession,
): Promise<void> => {
  await enrollments.updateOne(
    {
      studentId: params.studentId,
      courseId: params.courseId,
    },
    {
      $set: {
        orderId: params.orderId,
        paymentId: params.paymentId,
        status: "active",
        enrolledAt: params.now,
        updatedAt: params.now,
      },
      $setOnInsert: {
        _id: new ObjectId(),
        studentId: params.studentId,
        courseId: params.courseId,
        createdAt: params.now,
      },
    },
    {
      upsert: true,
      ...(session ? { session } : {}),
    },
  );
};

export const stripeWebhook: RequestHandler = async (req, res) => {
  const signature = req.headers["stripe-signature"];

  if (!signature || typeof signature !== "string") {
    res.status(400).json({
      success: false,
      message: "Missing Stripe signature",
    });
    return;
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body as Buffer,
      signature,
      env.STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    res.status(400).json({
      success: false,
      message: "Invalid Stripe webhook signature",
    });
    return;
  }

  const db = getDatabase();
  const stripeEvents = db.collection<StripeWebhookEvent>("stripeEvents");
  const now = new Date();

  try {
    await stripeEvents.insertOne({
      _id: new ObjectId(),
      eventId: event.id,
      type: event.type,
      status: "processing",
      failureReason: null,
      processedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  } catch (error) {
    if (!(error instanceof MongoServerError) || error.code !== 11000) {
      throw error;
    }

    const existingEvent = await stripeEvents.findOne({ eventId: event.id });

    if (
      existingEvent?.status === "processed" ||
      existingEvent?.status === "ignored"
    ) {
      res.status(200).json({ received: true, duplicate: true });
      return;
    }

    if (existingEvent?.status === "failed") {
      const reclaimed = await stripeEvents.findOneAndUpdate(
        { eventId: event.id, status: "failed" },
        {
          $set: {
            status: "processing",
            failureReason: null,
            updatedAt: now,
          },
        },
        { returnDocument: "after" },
      );

      if (!reclaimed) {
        res.status(409).json({
          success: false,
          message: "Stripe event is currently being processed",
        });
        return;
      }
    } else {
      res.status(409).json({
        success: false,
        message: "Stripe event is currently being processed",
      });
      return;
    }
  }

  const markEventStatus = async (
    status: StripeWebhookEvent["status"],
    failureReason: string | null = null,
    txSession?: ClientSession,
  ): Promise<void> => {
    const finishedAt = new Date();
    await stripeEvents.updateOne(
      { eventId: event.id },
      {
        $set: {
          status,
          failureReason,
          processedAt: status === "processed" ? finishedAt : null,
          updatedAt: finishedAt,
        },
      },
      txSession ? { session: txSession } : {},
    );
  };

  try {
    if (
      event.type === "checkout.session.expired" ||
      event.type === "checkout.session.async_payment_failed"
    ) {
      const session = event.data.object as Stripe.Checkout.Session;
      const paymentId = session.metadata?.paymentId;
      const orderId = session.metadata?.orderId;

      if (
        !paymentId ||
        !orderId ||
        !ObjectId.isValid(paymentId) ||
        !ObjectId.isValid(orderId)
      ) {
        await markEventStatus("ignored", "Invalid checkout metadata");
        res.status(400).json({
          success: false,
          message: "Invalid checkout metadata",
        });
        return;
      }

      const eventNow = new Date();

      await withTransaction(async (txSession) => {
        const txOpts = txSession ? { session: txSession } : {};

        await db.collection<Payment>("payments").updateOne(
          {
            _id: new ObjectId(paymentId),
            stripeCheckoutSessionId: session.id,
            status: "pending",
          },
          {
            $set: {
              status: "failed",
              failureReason: "Checkout expired or payment failed",
              updatedAt: eventNow,
            },
          },
          txOpts,
        );

        await db.collection<Order>("orders").updateOne(
          {
            _id: new ObjectId(orderId),
            status: "pending",
          },
          {
            $set: {
              status: "failed",
              updatedAt: eventNow,
            },
          },
          txOpts,
        );

        await markEventStatus("processed", null, txSession);
      });

      res.status(200).json({ received: true });
      return;
    }

    if (event.type !== "checkout.session.completed") {
      await markEventStatus("processed");
      res.status(200).json({ received: true });
      return;
    }

    const session = event.data.object as Stripe.Checkout.Session;

    if (session.payment_status !== "paid") {
      await markEventStatus("processed");
      res.status(200).json({ received: true });
      return;
    }

    const orderId = session.metadata?.orderId;
    const paymentId = session.metadata?.paymentId;
    const studentId = session.metadata?.studentId;
    const courseId = session.metadata?.courseId;

    if (
      !orderId ||
      !paymentId ||
      !studentId ||
      !courseId ||
      !ObjectId.isValid(orderId) ||
      !ObjectId.isValid(paymentId) ||
      !ObjectId.isValid(courseId)
    ) {
      await markEventStatus("ignored", "Invalid checkout metadata");
      res.status(400).json({
        success: false,
        message: "Invalid checkout metadata",
      });
      return;
    }

    const payments = db.collection<Payment>("payments");
    const orders = db.collection<Order>("orders");
    const enrollments = db.collection<Enrollment>("enrollments");

    const paymentObjectId = new ObjectId(paymentId);
    const orderObjectId = new ObjectId(orderId);
    const courseObjectId = new ObjectId(courseId);

    const payment = await payments.findOne({
      _id: paymentObjectId,
      orderId: orderObjectId,
      studentId,
      courseId: courseObjectId,
      stripeCheckoutSessionId: session.id,
    });

    if (!payment) {
      await markEventStatus("ignored", "Payment record not found");
      res.status(400).json({
        success: false,
        message: "Payment record not found",
      });
      return;
    }

    if (payment.status === "succeeded") {
      await withTransaction(async (txSession) => {
        await orders.updateOne(
          { _id: orderObjectId, status: "pending" },
          { $set: { status: "completed", updatedAt: new Date() } },
          txSession ? { session: txSession } : {},
        );

        await ensureEnrollment(
          enrollments,
          {
            studentId,
            courseId: courseObjectId,
            orderId: orderObjectId,
            paymentId: paymentObjectId,
            now: new Date(),
          },
          txSession,
        );

        await markEventStatus("processed", null, txSession);
      });

      res.status(200).json({ received: true, duplicate: true });
      return;
    }

    if (payment.status !== "pending") {
      await markEventStatus(
        "ignored",
        `Payment cannot be completed from status: ${payment.status}`,
      );
      res.status(400).json({
        success: false,
        message: "Payment record is not pending",
      });
      return;
    }

    const order = await orders.findOne({
      _id: orderObjectId,
      studentId,
      courseId: courseObjectId,
      status: "pending",
      amount: payment.amount,
      currency: payment.currency,
    });

    if (
      !order ||
      session.amount_total !== payment.amount ||
      session.currency !== payment.currency
    ) {
      await markEventStatus("ignored", "Payment details do not match order");
      res.status(400).json({
        success: false,
        message: "Payment details do not match the order",
      });
      return;
    }

    const completedAt = new Date();

    const wasDuplicate = await withTransaction(async (txSession) => {
      const txOpts = txSession ? { session: txSession } : {};

      const updatedPayment = await payments.findOneAndUpdate(
        { _id: paymentObjectId, status: "pending" },
        {
          $set: {
            status: "succeeded",
            stripePaymentIntentId:
              typeof session.payment_intent === "string"
                ? session.payment_intent
                : null,
            updatedAt: completedAt,
          },
        },
        { returnDocument: "after", ...txOpts },
      );

      if (!updatedPayment) {
        await ensureEnrollment(
          enrollments,
          {
            studentId,
            courseId: courseObjectId,
            orderId: orderObjectId,
            paymentId: paymentObjectId,
            now: completedAt,
          },
          txSession,
        );
        await markEventStatus("processed", null, txSession);
        return true;
      }

      await orders.updateOne(
        { _id: orderObjectId, status: "pending" },
        {
          $set: {
            status: "completed",
            updatedAt: completedAt,
          },
        },
        txOpts,
      );

      await ensureEnrollment(
        enrollments,
        {
          studentId,
          courseId: courseObjectId,
          orderId: orderObjectId,
          paymentId: paymentObjectId,
          now: completedAt,
        },
        txSession,
      );

      await markEventStatus("processed", null, txSession);
      return false;
    });

    res.status(200).json(
      wasDuplicate ? { received: true, duplicate: true } : { received: true },
    );
  } catch (error) {
    const reason =
      error instanceof Error ? error.message : "Webhook processing error";
    await markEventStatus("failed", reason);
    throw error;
  }
};
