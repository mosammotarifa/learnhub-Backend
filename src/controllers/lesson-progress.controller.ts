import type { RequestHandler } from "express";
import { ObjectId } from "mongodb";
import { getDatabase } from "../config/db.js";
import { AppError } from "../utils/app-error.js";
import { parseObjectId } from "../utils/object-id.js";
import { Lesson } from "../types/lesson.type.js";
import type { Section } from "../types/section.type.js";
import { Enrollment } from "../types/enrollment.type.js";
import { LessonProgress } from "../types/lesson-progress.type.js";
import { updateLessonProgressSchema } from "../validations/lesson-progress.validation.js";
import { getActiveCourseLessonIds } from "../utils/course-lessons.js";

// Mark lesson as completed or incomplete
export const updateLessonProgress: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const lessonId = parseObjectId(req.params.lessonId, "lesson ID");

  const parsed = updateLessonProgressSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: parsed.error.issues,
    });
    return;
  }

  const database = getDatabase();
  const studentId = req.user.id;

  // Find lesson
  const lesson = await database.collection<Lesson>("lessons").findOne({
    _id: lessonId,
    isDeleted: false,
  });

  if (!lesson) {
    throw new AppError("Lesson not found", 404);
  }

  const section = await database.collection<Section>("sections").findOne({
    _id: lesson.sectionId,
    isDeleted: false,
  });

  if (!section) {
    throw new AppError("Lesson section not found", 404);
  }

  // Check published course
  const course = await database.collection("courses").findOne({
    _id: lesson.courseId,
    status: "published",
    isDeleted: false,
  });

  if (!course) {
    throw new AppError("Course not found or unavailable", 404);
  }

  // Check active enrollment
  const enrollment = await database
    .collection<Enrollment>("enrollments")
    .findOne({
      studentId,
      courseId: lesson.courseId,
      status: "active",
    });

  if (!enrollment) {
    throw new AppError("You are not enrolled in this course", 403);
  }

  const now = new Date();

  await database.collection<LessonProgress>("lessonProgress").updateOne(
    { studentId, lessonId },
    {
      $set: {
        isCompleted: parsed.data.isCompleted,
        completedAt: parsed.data.isCompleted ? now : null,
        updatedAt: now,
      },
      $setOnInsert: {
        _id: new ObjectId(),
        studentId,
        courseId: lesson.courseId,
        sectionId: lesson.sectionId,
        lessonId,
        createdAt: now,
      },
    },
    { upsert: true },
  );

  const progress = await database
    .collection<LessonProgress>("lessonProgress")
    .findOne({ studentId, lessonId });

  res.status(200).json({
    success: true,
    message: "Lesson progress updated successfully",
    data: progress,
  });
};
// Get student's progress for a course
export const getCourseProgress: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const courseId = parseObjectId(req.params.courseId, "course ID");
  const studentId = req.user.id;
  const database = getDatabase();

  const course = await database.collection("courses").findOne({
    _id: courseId,
    status: "published",
    isDeleted: false,
  });

  if (!course) {
    throw new AppError("Course not found or unavailable", 404);
  }

  const enrollment = await database
    .collection<Enrollment>("enrollments")
    .findOne({
      studentId,
      courseId,
      status: "active",
    });

  if (!enrollment) {
    throw new AppError("You are not enrolled in this course", 403);
  }

  const activeLessonIds = await getActiveCourseLessonIds(database, courseId);
  const totalLessons = activeLessonIds.length;

  const completedProgress =
    totalLessons === 0
      ? []
      : await database
          .collection<LessonProgress>("lessonProgress")
          .find({
            studentId,
            courseId,
            isCompleted: true,
            lessonId: { $in: activeLessonIds },
          })
          .project<{ lessonId: ObjectId }>({ lessonId: 1, _id: 0 })
          .toArray();

  const completedLessons = completedProgress.length;

  const completionPercentage =
    totalLessons === 0
      ? 0
      : Math.round((completedLessons / totalLessons) * 100);

  res.status(200).json({
    success: true,
    message: "Course progress retrieved successfully",
    data: {
      courseId,
      totalLessons,
      completedLessons,
      completionPercentage,
      completedLessonIds: completedProgress.map(
        (progress) => progress.lessonId,
      ),
    },
  });
};
