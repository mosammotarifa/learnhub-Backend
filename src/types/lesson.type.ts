
import type { ObjectId } from "mongodb";

export interface Lesson {
  _id: ObjectId;

  courseId: ObjectId;
  sectionId: ObjectId;
  teacherId: string;

  title: string;
  description: string;
  content: string;
  duration: number;
  order: number;

  isPreview: boolean;
  isDeleted: boolean;

  createdAt: Date;
  updatedAt: Date;
}

export interface CreateLessonBody {
  title: string;
  description: string;
  content: string;
  duration: number;
  order: number;
  isPreview: boolean;
}

export interface UpdateLessonBody {
  title?: string;
  description?: string;
  content?: string;
  duration?: number;
  order?: number;
  isPreview?: boolean;
}
