import type { ObjectId } from "mongodb";

export interface LessonProgress {
  _id: ObjectId;
  studentId: string;
  courseId: ObjectId;
  sectionId: ObjectId;
  lessonId: ObjectId;
  isCompleted: boolean;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}