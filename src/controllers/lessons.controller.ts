
import type { RequestHandler } from "express";
import { ObjectId } from "mongodb";
import { getDatabase } from "../config/db.js";
import { AppError } from "../utils/app-error.js";
import { Section } from "../types/section.type.js";
import { Course } from "../types/course.type.js";
import { createLessonSchema, updateLessonSchema } from "../validations/lesson.validation.js";
import { Lesson } from "../types/lesson.type.js";
import { parseObjectId } from "../utils/object-id.js";


const db = () => getDatabase();

const getEditableSection = async (
  sectionId: ObjectId,
  teacherId: string,
): Promise<Section> => {
  const section = await db()
    .collection<Section>("sections")
    .findOne({
      _id: sectionId,
      teacherId,
      isDeleted: false,
    });

  if (!section) {
    throw new AppError("Section not found or you are not the owner", 404);
  }

  const course = await db()
    .collection<Course>("courses")
    .findOne({
      _id: section.courseId,
      teacherId,
      isDeleted: false,
    });

  if (!course) {
    throw new AppError("Course not found or you are not the owner", 404);
  }

  if (!["draft", "rejected"].includes(course.status)) {
    throw new AppError(
      "Lessons can only be modified while the course is draft or rejected",
      400,
    );
  }

  return section;
};

// Create lesson
export const createLesson: RequestHandler = async (req, res) => {
  const sectionId = parseObjectId(req.params.sectionId, "section ID");
  const teacherId = req.user!.id;

  const section = await getEditableSection(sectionId, teacherId);

  const parsed = createLessonSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: parsed.error.issues,
    });
    return;
  }

  const lessons = db().collection<Lesson>("lessons");

  const duplicate = await lessons.findOne({
    sectionId,
    order: parsed.data.order,
    isDeleted: false,
  });

  if (duplicate) {
    throw new AppError("This lesson order is already used in this section", 409);
  }

  const now = new Date();

  const lesson: Lesson = {
    _id: new ObjectId(),
    courseId: section.courseId,
    sectionId,
    teacherId,
    ...parsed.data,
    isDeleted: false,
    createdAt: now,
    updatedAt: now,
  };

  await lessons.insertOne(lesson);

  res.status(201).json({
    success: true,
    message: "Lesson created successfully",
    data: lesson,
  });
};

// Get lessons for the owning teacher
export const getSectionLessons: RequestHandler = async (req, res) => {
  const sectionId = parseObjectId(req.params.sectionId, "section ID");
  const teacherId = req.user!.id;

  await getEditableSection(sectionId, teacherId);

  const lessons = await db()
    .collection<Lesson>("lessons")
    .find({
      sectionId,
      teacherId,
      isDeleted: false,
    })
    .sort({ order: 1 })
    .toArray();

  res.status(200).json({
    success: true,
    message: "Lessons retrieved successfully",
    data: lessons,
  });
};

// Update lesson
export const updateLesson: RequestHandler = async (req, res) => {
  const lessonId = parseObjectId(req.params.lessonId, "lesson ID");
  const teacherId = req.user!.id;

  const lessons = db().collection<Lesson>("lessons");

  const lesson = await lessons.findOne({
    _id: lessonId,
    teacherId,
    isDeleted: false,
  });

  if (!lesson) {
    throw new AppError("Lesson not found", 404);
  }

  await getEditableSection(lesson.sectionId, teacherId);

  const parsed = updateLessonSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: parsed.error.issues,
    });
    return;
  }

  if (parsed.data.order !== undefined) {
    const duplicate = await lessons.findOne({
      sectionId: lesson.sectionId,
      order: parsed.data.order,
      isDeleted: false,
      _id: { $ne: lessonId },
    });

    if (duplicate) {
      throw new AppError("This lesson order is already used in this section", 409);
    }
  }

  await lessons.updateOne(
    { _id: lessonId, teacherId, isDeleted: false },
    { $set: { ...parsed.data, updatedAt: new Date() } },
  );

  const updatedLesson = await lessons.findOne({ _id: lessonId });

  res.status(200).json({
    success: true,
    message: "Lesson updated successfully",
    data: updatedLesson,
  });
};

// Soft delete lesson
export const deleteLesson: RequestHandler = async (req, res) => {
  const lessonId = parseObjectId(req.params.lessonId, "lesson ID");
  const teacherId = req.user!.id;

  const lessons = db().collection<Lesson>("lessons");

  const lesson = await lessons.findOne({
    _id: lessonId,
    teacherId,
    isDeleted: false,
  });

  if (!lesson) {
    throw new AppError("Lesson not found", 404);
  }

  await getEditableSection(lesson.sectionId, teacherId);

  await lessons.updateOne(
    { _id: lessonId, teacherId, isDeleted: false },
    { $set: { isDeleted: true, updatedAt: new Date() } },
  );

  res.status(200).json({
    success: true,
    message: "Lesson deleted successfully",
  });
};

// Restore lesson
export const restoreLesson: RequestHandler = async (req, res) => {
  const lessonId = parseObjectId(req.params.lessonId, "lesson ID");
  const teacherId = req.user!.id;

  const lessons = db().collection<Lesson>("lessons");

  const lesson = await lessons.findOne({
    _id: lessonId,
    teacherId,
    isDeleted: true,
  });

  if (!lesson) {
    throw new AppError("Deleted lesson not found", 404);
  }

  await getEditableSection(lesson.sectionId, teacherId);

  const duplicate = await lessons.findOne({
    sectionId: lesson.sectionId,
    order: lesson.order,
    isDeleted: false,
  });

  if (duplicate) {
    throw new AppError("Cannot restore: this lesson order is already in use", 409);
  }

  await lessons.updateOne(
    { _id: lessonId, teacherId, isDeleted: true },
    { $set: { isDeleted: false, updatedAt: new Date() } },
  );

  const restoredLesson = await lessons.findOne({ _id: lessonId });

  res.status(200).json({
    success: true,
    message: "Lesson restored successfully",
    data: restoredLesson,
  });
};
