import {
  type ClientSession,
  type Collection,
  type Db,
  ObjectId,
} from "mongodb";
import { withTransaction } from "../config/db.js";
import { stripe } from "../config/stripe.js";
import type { Enrollment } from "../types/enrollment.type.js";
import type { Order } from "../types/order.type.js";
import type { Payment } from "../types/payment.type.js";

export const ensureEnrollment = async (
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

export type SettleResult =
  | { outcome: "settled" }
  | { outcome: "duplicate" }
  | { outcome: "not_found" }
  | { outcome: "invalid_state"; reason: string }
  | { outcome: "mismatch" };

export const settlePaidCheckoutSession = async (
  database: Db,
  params: {
    paymentId: ObjectId;
    orderId: ObjectId;
    studentId: string;
    courseId: ObjectId;
    stripeCheckoutSessionId: string;
    stripePaymentIntentId: string | null;
    amountTotal: number | null;
    currency: string | null;
    afterSettlement?: (txSession?: ClientSession) => Promise<void>;
  },
): Promise<SettleResult> => {
  const payments = database.collection<Payment>("payments");
  const orders = database.collection<Order>("orders");
  const enrollments = database.collection<Enrollment>("enrollments");

  const payment = await payments.findOne({
    _id: params.paymentId,
    orderId: params.orderId,
    studentId: params.studentId,
    courseId: params.courseId,
    stripeCheckoutSessionId: params.stripeCheckoutSessionId,
  });

  if (!payment) {
    return { outcome: "not_found" };
  }

  if (payment.status === "succeeded") {
    await withTransaction(async (txSession) => {
      const now = new Date();
      await orders.updateOne(
        { _id: params.orderId, status: "pending" },
        { $set: { status: "completed", updatedAt: now } },
        txSession ? { session: txSession } : {},
      );

      await ensureEnrollment(
        enrollments,
        {
          studentId: params.studentId,
          courseId: params.courseId,
          orderId: params.orderId,
          paymentId: params.paymentId,
          now,
        },
        txSession,
      );

      if (params.afterSettlement) {
        await params.afterSettlement(txSession);
      }
    });

    return { outcome: "duplicate" };
  }

  if (payment.status !== "pending") {
    return {
      outcome: "invalid_state",
      reason: `Payment cannot be completed from status: ${payment.status}`,
    };
  }

  const order = await orders.findOne({
    _id: params.orderId,
    studentId: params.studentId,
    courseId: params.courseId,
    status: "pending",
    amount: payment.amount,
    currency: payment.currency,
  });

  if (
    !order ||
    params.amountTotal !== payment.amount ||
    params.currency !== payment.currency
  ) {
    return { outcome: "mismatch" };
  }

  const completedAt = new Date();

  const wasDuplicate = await withTransaction(async (txSession) => {
    const txOpts = txSession ? { session: txSession } : {};

    const updatedPayment = await payments.findOneAndUpdate(
      { _id: params.paymentId, status: "pending" },
      {
        $set: {
          status: "succeeded",
          stripePaymentIntentId: params.stripePaymentIntentId,
          updatedAt: completedAt,
        },
      },
      { returnDocument: "after", ...txOpts },
    );

    if (!updatedPayment) {
      await ensureEnrollment(
        enrollments,
        {
          studentId: params.studentId,
          courseId: params.courseId,
          orderId: params.orderId,
          paymentId: params.paymentId,
          now: completedAt,
        },
        txSession,
      );
      if (params.afterSettlement) {
        await params.afterSettlement(txSession);
      }
      return true;
    }

    await orders.updateOne(
      { _id: params.orderId, status: "pending" },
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
        studentId: params.studentId,
        courseId: params.courseId,
        orderId: params.orderId,
        paymentId: params.paymentId,
        now: completedAt,
      },
      txSession,
    );

    if (params.afterSettlement) {
      await params.afterSettlement(txSession);
    }

    return false;
  });

  return { outcome: wasDuplicate ? "duplicate" : "settled" };
};

export const failPendingCheckout = async (
  database: Db,
  params: {
    paymentId: ObjectId;
    orderId: ObjectId;
    stripeCheckoutSessionId: string;
    failureReason: string;
    afterUpdate?: (txSession?: ClientSession) => Promise<void>;
  },
): Promise<void> => {
  const now = new Date();

  await withTransaction(async (txSession) => {
    const txOpts = txSession ? { session: txSession } : {};

    await database.collection<Payment>("payments").updateOne(
      {
        _id: params.paymentId,
        stripeCheckoutSessionId: params.stripeCheckoutSessionId,
        status: "pending",
      },
      {
        $set: {
          status: "failed",
          failureReason: params.failureReason,
          updatedAt: now,
        },
      },
      txOpts,
    );

    await database.collection<Order>("orders").updateOne(
      {
        _id: params.orderId,
        status: "pending",
      },
      {
        $set: {
          status: "failed",
          updatedAt: now,
        },
      },
      txOpts,
    );

    if (params.afterUpdate) {
      await params.afterUpdate(txSession);
    }
  });
};

/**
 * Reconciles any pending Stripe Checkout payments for a student directly against Stripe.
 * Ensures enrollments settle even if local webhook forwarding was offline during checkout.
 */
export const reconcilePendingStudentPayments = async (
  database: Db,
  studentId: string,
): Promise<void> => {
  const pendingPayments = await database
    .collection<Payment>("payments")
    .find({
      studentId,
      status: "pending",
      stripeCheckoutSessionId: { $type: "string" },
    })
    .toArray();

  for (const payment of pendingPayments) {
    if (!payment.stripeCheckoutSessionId) {
      continue;
    }

    try {
      const session = await stripe.checkout.sessions.retrieve(
        payment.stripeCheckoutSessionId,
      );

      if (session.payment_status === "paid") {
        await settlePaidCheckoutSession(database, {
          paymentId: payment._id,
          orderId: payment.orderId,
          studentId: payment.studentId,
          courseId: payment.courseId,
          stripeCheckoutSessionId: session.id,
          stripePaymentIntentId:
            typeof session.payment_intent === "string"
              ? session.payment_intent
              : null,
          amountTotal: session.amount_total,
          currency: session.currency,
        });
      } else if (session.status === "expired") {
        await failPendingCheckout(database, {
          paymentId: payment._id,
          orderId: payment.orderId,
          stripeCheckoutSessionId: session.id,
          failureReason: "Checkout session expired",
        });
      }
    } catch (error) {
      console.error(
        "Failed to reconcile pending Stripe payment:",
        payment._id.toHexString(),
        error,
      );
    }
  }
};
