
import type { ObjectId } from "mongodb";

export type OrderStatus =
  | "pending"
  | "completed"
  | "failed"
  | "refunded";

export interface Order {
  _id: ObjectId;

  studentId: string;
  courseId: ObjectId;

  amount: number;
  currency: string;

  status: OrderStatus;

  createdAt: Date;
  updatedAt: Date;
}
