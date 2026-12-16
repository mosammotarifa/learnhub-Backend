import type { ObjectId } from "mongodb";

export interface Review {
  _id: ObjectId;
  studentId: string;
  courseId: ObjectId;
  rating: number;
  comment: string;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateReviewBody {
  rating: number;
  comment: string;
}

export interface UpdateReviewBody {
  rating?: number;
  comment?: string;
}