import type { ObjectId } from "mongodb";

export type StripeEventProcessingStatus =
  | "processing"
  | "processed"
  | "failed"
  | "ignored";

export interface StripeWebhookEvent {
  _id: ObjectId;
  eventId: string;
  type: string;
  status: StripeEventProcessingStatus;
  failureReason: string | null;
  processedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
