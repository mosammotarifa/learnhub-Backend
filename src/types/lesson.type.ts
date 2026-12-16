import type { ObjectId } from "mongodb";

export type LessonType = "lesson" | "lecture";

export interface Lesson {
  _id: ObjectId;
  courseId: ObjectId;
  sectionId: ObjectId;
  teacherId: string;
  title: string;
  type: LessonType;
  description: string;
  content: string;
  duration: number;
  order: number;
  isDeleted: boolean;
  deletedWithSection?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateLessonBody {
  title: string;
  type: LessonType;
  description: string;
  content: string;
  duration: number;
  order: number;
}

export interface UpdateLessonBody {
  title?: string;
  type?: LessonType;
  description?: string;
  content?: string;
  duration?: number;
  order?: number;
}