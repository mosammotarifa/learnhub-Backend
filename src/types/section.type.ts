
import type { ObjectId } from "mongodb";

export interface Section {
  _id: ObjectId;
  courseId: ObjectId;
  teacherId: string;

  title: string;
  description: string;
  order: number;

  isDeleted: boolean;

  createdAt: Date;
  updatedAt: Date;
}

export interface CreateSectionBody {
  title: string;
  description: string;
  order: number;
}

export interface UpdateSectionBody {
  title?: string;
  description?: string;
  order?: number;
}
