
import type { ObjectId } from "mongodb";

export type TeacherApplicationStatus =
  | "pending"
  | "approved"
  | "rejected";

export interface TeacherApplication {
  _id: ObjectId;
  userId: string;

  bio: string;
  expertise: string[];
  experienceYears: number;
  qualifications: string;

  status: TeacherApplicationStatus;

  reviewedBy: string | null;
  reviewedAt: Date | null;
  rejectionReason: string | null;

  createdAt: Date;
  updatedAt: Date;
}

export interface CreateTeacherApplicationBody {
  bio: string;
  expertise: string[];
  experienceYears: number;
  qualifications: string;
}
export type ReviewTeacherApplicationBody = {
  status: "approved" | "rejected";
  rejectionReason?: string;
};