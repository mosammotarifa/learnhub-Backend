
import type { RequestHandler } from "express";
import Stripe from "stripe";
import { ObjectId } from "mongodb";

import { stripe } from "./stripe.js";
import { env } from "./env.js";
import { getDatabase } from "./db.js";

import type { Payment } from "../types/payment.type.js";
import type { Order } from "../types/order.type.js";
import type { Enrollment } from "../types/enrollment.type.js";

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
      res.status(400).json({
        success: false,
        message: "Invalid checkout metadata",
      });
      return;
    }

    const now = new Date();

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
          updatedAt: now,
        },
      },
    );

    await db.collection<Order>("orders").updateOne(
      {
        _id: new ObjectId(orderId),
        status: "pending",
      },
      {
        $set: {
          status: "failed",
          updatedAt: now,
        },
      },
    );

    res.status(200).json({ received: true });
    return;
  }

  if (event.type !== "checkout.session.completed") {
    res.status(200).json({ received: true });
    return;
  }

  const session = event.data.object as Stripe.Checkout.Session;

  if (session.payment_status !== "paid") {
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
    status: "pending",
  });

  if (!payment) {
    const existingPayment = await payments.findOne({
      _id: paymentObjectId,
      status: "succeeded",
      stripeCheckoutSessionId: session.id,
    });

    if (existingPayment) {
      res.status(200).json({ received: true });
      return;
    }

    res.status(400).json({
      success: false,
      message: "Payment record not found or already processed",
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
    res.status(400).json({
      success: false,
      message: "Payment details do not match the order",
    });
    return;
  }

  const now = new Date();

  await payments.updateOne(
    { _id: paymentObjectId, status: "pending" },
    {
      $set: {
        status: "succeeded",
        stripePaymentIntentId:
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : null,
        updatedAt: now,
      },
    },
  );

  await orders.updateOne(
    { _id: orderObjectId, status: "pending" },
    {
      $set: {
        status: "completed",
        updatedAt: now,
      },
    },
  );

  const existingEnrollment = await enrollments.findOne({
    studentId,
    courseId: courseObjectId,
  });

  if (!existingEnrollment) {
    const enrollment: Enrollment = {
      _id: new ObjectId(),
      studentId,
      courseId: courseObjectId,
      orderId: orderObjectId,
      paymentId: paymentObjectId,
      status: "active",
      enrolledAt: now,
      createdAt: now,
      updatedAt: now,
    };

    await enrollments.insertOne(enrollment);
  }

  res.status(200).json({ received: true });
};
