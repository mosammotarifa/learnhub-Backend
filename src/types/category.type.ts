import type { ObjectId } from "mongodb";

export type CategoryStatus = "active" | "inactive";

export interface Category {
  _id: ObjectId;
  name: string;
  slug: string;
  description: string;
  status: CategoryStatus;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateCategoryBody {
  name: string;
  slug: string;
  description: string;
}

export interface UpdateCategoryBody {
  name?: string;
  slug?: string;
  description?: string;
}
export interface UpdateCourseBody {
  categoryId?: string;
  title?: string;
  slug?: string;
  subtitle?: string;
  description?: string;
  thumbnail?: string;
  language?: string;
  level?: "beginner" | "intermediate" | "advanced";
  price?: number;
  duration?: number;
}

export interface ReviewCourseBody {
  status: "approved" | "rejected";
  rejectionReason?: string;
}