
import type { ObjectId } from "mongodb";

export type PaymentStatus =
  | "pending"
  | "succeeded"
  | "failed"
  | "refunded";

export interface Payment {
  _id: ObjectId;

  orderId: ObjectId;
  studentId: string;
  courseId: ObjectId;

  amount: number;
  currency: string;

  provider: "stripe";
  status: PaymentStatus;

  stripeCheckoutSessionId: string | null;
  stripePaymentIntentId: string | null;

  failureReason: string | null;
  refundedAt: Date | null;

  createdAt: Date;
  updatedAt: Date;
}
