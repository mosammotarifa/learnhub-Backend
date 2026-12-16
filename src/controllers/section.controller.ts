
import type { RequestHandler } from "express";
import { ObjectId } from "mongodb";
import { getDatabase } from "../config/db.js";
import { AppError } from "../utils/app-error.js";
import { Course } from "../types/course.type.js";
import { createSectionSchema, updateSectionSchema } from "../validations/section.validation.js";
import { Section } from "../types/section.type.js";
import type { Lesson } from "../types/lesson.type.js";
import { parseObjectId } from "../utils/object-id.js";

const db = () => getDatabase();

const getOwnedEditableCourse = async (
  courseId: ObjectId,
  teacherId: string,
): Promise<Course> => {
  const course = await db().collection<Course>("courses").findOne({
    _id: courseId,
    teacherId,
    isDeleted: false,
  });

  if (!course) {
    throw new AppError("Course not found or you are not the owner", 404);
  }

  if (!["draft", "rejected"].includes(course.status)) {
    throw new AppError(
      "Sections can only be modified while the course is draft or rejected",
      400,
    );
  }

  return course;
};

export const createSection: RequestHandler = async (req, res) => {
  const courseId = parseObjectId(req.params.courseId, "course ID");
  const teacherId = req.user!.id;

  await getOwnedEditableCourse(courseId, teacherId);

  const parsed = createSectionSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: parsed.error.issues,
    });
    return;
  }

  const sections = db().collection<Section>("sections");

  const existingSection = await sections.findOne({
    courseId,
    order: parsed.data.order,
    isDeleted: false,
  });

  if (existingSection) {
    throw new AppError("This section order is already used in this course", 409);
  }

  const now = new Date();

  const section: Section = {
    _id: new ObjectId(),
    courseId,
    teacherId,
    title: parsed.data.title,
    description: parsed.data.description,
    order: parsed.data.order,
    isDeleted: false,
    createdAt: now,
    updatedAt: now,
  };

  await sections.insertOne(section);

  res.status(201).json({
    success: true,
    message: "Section created successfully",
    data: section,
  });
};

export const getCourseSections: RequestHandler = async (req, res) => {
  const courseId = parseObjectId(req.params.courseId, "course ID");

  const course = await db().collection<Course>("courses").findOne({
    _id: courseId,
    isDeleted: false,
  });

  if (!course || course.status !== "published") {
    throw new AppError("Published course not found", 404);
  }

  const sections = await db()
    .collection<Section>("sections")
    .find({ courseId, isDeleted: false })
    .sort({ order: 1 })
    .toArray();

  res.status(200).json({
    success: true,
    message: "Sections retrieved successfully",
    data: sections,
  });
};

export const updateSection: RequestHandler = async (req, res) => {
  const sectionId = parseObjectId(req.params.sectionId, "section ID");
  const teacherId = req.user!.id;

  const sections = db().collection<Section>("sections");

  const section = await sections.findOne({
    _id: sectionId,
    teacherId,
    isDeleted: false,
  });

  if (!section) {
    throw new AppError("Section not found", 404);
  }

  await getOwnedEditableCourse(section.courseId, teacherId);

  const parsed = updateSectionSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: parsed.error.issues,
    });
    return;
  }

  if (parsed.data.order !== undefined) {
    const duplicateOrder = await sections.findOne({
      courseId: section.courseId,
      order: parsed.data.order,
      isDeleted: false,
      _id: { $ne: sectionId },
    });

    if (duplicateOrder) {
      throw new AppError("This section order is already used in this course", 409);
    }
  }

  await sections.updateOne(
    { _id: sectionId, teacherId, isDeleted: false },
    { $set: { ...parsed.data, updatedAt: new Date() } },
  );

  const updatedSection = await sections.findOne({ _id: sectionId });

  res.status(200).json({
    success: true,
    message: "Section updated successfully",
    data: updatedSection,
  });
};

export const deleteSection: RequestHandler = async (req, res) => {
  const sectionId = parseObjectId(req.params.sectionId, "section ID");
  const teacherId = req.user!.id;

  const sections = db().collection<Section>("sections");

  const section = await sections.findOne({
    _id: sectionId,
    teacherId,
    isDeleted: false,
  });

  if (!section) {
    throw new AppError("Section not found", 404);
  }

  await getOwnedEditableCourse(section.courseId, teacherId);

  const now = new Date();

  await sections.updateOne(
    { _id: sectionId, teacherId, isDeleted: false },
    { $set: { isDeleted: true, updatedAt: now } },
  );

  await db()
    .collection<Lesson>("lessons")
    .updateMany(
      { sectionId, teacherId, isDeleted: false },
      { $set: { isDeleted: true, deletedWithSection: true, updatedAt: now } },
    );

  res.status(200).json({
    success: true,
    message: "Section deleted successfully",
  });
};

export const restoreSection: RequestHandler = async (req, res) => {
  const sectionId = parseObjectId(req.params.sectionId, "section ID");
  const teacherId = req.user!.id;

  const sections = db().collection<Section>("sections");

  const section = await sections.findOne({
    _id: sectionId,
    teacherId,
    isDeleted: true,
  });

  if (!section) {
    throw new AppError("Deleted section not found", 404);
  }

  await getOwnedEditableCourse(section.courseId, teacherId);

  const duplicateOrder = await sections.findOne({
    courseId: section.courseId,
    order: section.order,
    isDeleted: false,
  });

  if (duplicateOrder) {
    throw new AppError("Cannot restore: this section order is already in use", 409);
  }

  const now = new Date();

  await sections.updateOne(
    { _id: sectionId, teacherId, isDeleted: true },
    { $set: { isDeleted: false, updatedAt: now } },
  );

  await db()
    .collection<Lesson>("lessons")
    .updateMany(
      { sectionId, teacherId, isDeleted: true, deletedWithSection: true },
      {
        $set: { isDeleted: false, updatedAt: now },
        $unset: { deletedWithSection: "" },
      },
    );

  const restoredSection = await sections.findOne({ _id: sectionId });

  res.status(200).json({
    success: true,
    message: "Section restored successfully",
    data: restoredSection,
  });
};
