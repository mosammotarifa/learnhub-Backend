import type { RequestHandler } from "express";
import Stripe from "stripe";
import { type ClientSession, MongoServerError, ObjectId } from "mongodb";

import { stripe } from "./stripe.js";
import { env } from "./env.js";
import { getDatabase } from "./db.js";
import {
  failPendingCheckout,
  settlePaidCheckoutSession,
} from "../utils/payment-settlement.js";

import type { StripeWebhookEvent } from "../types/stripe-event.type.js";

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

      await failPendingCheckout(db, {
        paymentId: new ObjectId(paymentId),
        orderId: new ObjectId(orderId),
        stripeCheckoutSessionId: session.id,
        failureReason: "Checkout expired or payment failed",
        afterUpdate: async (txSession) => {
          await markEventStatus("processed", null, txSession);
        },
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

    const result = await settlePaidCheckoutSession(db, {
      paymentId: new ObjectId(paymentId),
      orderId: new ObjectId(orderId),
      studentId,
      courseId: new ObjectId(courseId),
      stripeCheckoutSessionId: session.id,
      stripePaymentIntentId:
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : null,
      amountTotal: session.amount_total,
      currency: session.currency,
      afterSettlement: async (txSession) => {
        await markEventStatus("processed", null, txSession);
      },
    });

    if (result.outcome === "not_found") {
      await markEventStatus("ignored", "Payment record not found");
      res.status(400).json({
        success: false,
        message: "Payment record not found",
      });
      return;
    }

    if (result.outcome === "invalid_state") {
      await markEventStatus("ignored", result.reason);
      res.status(400).json({
        success: false,
        message: "Payment record is not pending",
      });
      return;
    }

    if (result.outcome === "mismatch") {
      await markEventStatus("ignored", "Payment details do not match order");
      res.status(400).json({
        success: false,
        message: "Payment details do not match the order",
      });
      return;
    }

    res.status(200).json(
      result.outcome === "duplicate"
        ? { received: true, duplicate: true }
        : { received: true },
    );
  } catch (error) {
    const reason =
      error instanceof Error ? error.message : "Webhook processing error";
    await markEventStatus("failed", reason);
    throw error;
  }
};
