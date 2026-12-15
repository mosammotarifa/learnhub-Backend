import type { ObjectId } from "mongodb";

export type CourseStatus =
  | "draft"
  | "pending"
  | "approved"
  | "rejected"
  | "published"
  | "archived";

export interface Course {
  _id: ObjectId;
  teacherId: string;
  categoryId: ObjectId;

  title: string;
  slug: string;
  subtitle: string;
  description: string;
  thumbnail: string;

  language: string;
  level: "beginner" | "intermediate" | "advanced";

  price: number;
  duration: number;

  status: CourseStatus;
  rejectionReason: string | null;
  reviewedBy: string | null;
reviewedAt: Date | null;

  isDeleted: boolean;

  createdAt: Date;
  updatedAt: Date;
}

export interface CreateCourseBody {
  categoryId: string;
  title: string;
  slug: string;
  subtitle: string;
  description: string;
  thumbnail: string;
  language: string;
  level: "beginner" | "intermediate" | "advanced";
  price: number;
  duration: number;
}