import type { ObjectId } from "mongodb";

export type TeacherProfileStatus =
  | "draft"
  | "pending"
  | "approved"
  | "rejected";

export interface TeacherSocialLinks {
  website: string | null;
  linkedin: string | null;
  github: string | null;
  youtube: string | null;
}

export interface TeacherProfile {
  _id: ObjectId;
  userId: string;

  headline: string;
  bio: string;
  expertise: string[];
  experienceYears: number;
  qualifications: string;
  socialLinks: TeacherSocialLinks;

  status: TeacherProfileStatus;
  rejectionReason: string | null;
  reviewedBy: string | null;
  reviewedAt: Date | null;

  createdAt: Date;
  updatedAt: Date;
}

export interface CreateTeacherProfileBody {
  headline: string;
  bio: string;
  expertise: string[];
  experienceYears: number;
  qualifications: string;
  socialLinks?: Partial<TeacherSocialLinks>;
}

export type UpdateTeacherProfileBody = Partial<CreateTeacherProfileBody>;

export type ReviewTeacherProfileBody =
  | { status: "approved" }
  | { status: "rejected"; rejectionReason: string };
