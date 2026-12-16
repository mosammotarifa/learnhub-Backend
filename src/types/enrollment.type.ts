
import type { ObjectId } from "mongodb";

export type EnrollmentStatus = "active" | "refunded";

export interface Enrollment {
  _id: ObjectId;

  studentId: string;
  courseId: ObjectId;
  orderId: ObjectId;
  paymentId: ObjectId;

  status: EnrollmentStatus;

  enrolledAt: Date;
  createdAt: Date;
  updatedAt: Date;
}
