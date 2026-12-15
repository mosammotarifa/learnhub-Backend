
import type { RequestHandler } from "express";
import { ObjectId } from "mongodb";
import { createCourseSchema } from "../validations/course.validator.js";
import { getDatabase } from "../config/db.js";
import { AppError } from "../utils/app-error.js";
import { Course } from "../types/course.type.js";
import { sendResponse } from "../utils/api-response.js";
import { updateCourseSchema } from "../validations/category.validation.js";



export const createCourseController = (): {
  createCourse: RequestHandler;
} => {
  const createCourse: RequestHandler = async (req, res, next) => {
    try {
      // 1. Validate request body
      const validation = createCourseSchema.safeParse(req.body);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validation.error.issues,
        });
        return;
      }

      const data = validation.data;
      const database = getDatabase();

      // 2. Check category
      const category = await database.collection("categories").findOne({
        _id: new ObjectId(data.categoryId),
        status: "active",
        isDeleted: false,
      });

      if (!category) {
        throw new AppError("Category not found or inactive", 404);
      }

      // 3. Check duplicate slug
      const courses = database.collection<Course>("courses");

      const existingCourse = await courses.findOne({
        slug: data.slug,
      });

      if (existingCourse) {
        throw new AppError("A course with this slug already exists", 409);
      }

      // 4. Create course
      const now = new Date();

      const course: Course = {
        _id: new ObjectId(),
        teacherId: req.user!.id,
        categoryId: new ObjectId(data.categoryId),

        title: data.title,
        slug: data.slug,
        subtitle: data.subtitle,
        description: data.description,
        thumbnail: data.thumbnail,

        language: data.language,
        level: data.level,

        price: data.price,
        duration: data.duration,

        status: "draft",
        rejectionReason: null,

        isDeleted: false,

        createdAt: now,
        updatedAt: now,
      };

      await courses.insertOne(course);

      sendResponse(res, 201, "Course created successfully", course);
    } catch (error) {
      next(error);
    }
  };

  const updateCourse: RequestHandler = async (req, res, next) => {
    try {
      const validation = updateCourseSchema.safeParse(req.body);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validation.error.issues,
        });
        return;
      }

      if (!ObjectId.isValid(req.params.courseId)) {
        throw new AppError("Invalid course ID", 400);
      }

      const courses = getDatabase().collection<Course>("courses");
      const courseId = new ObjectId(req.params.courseId);

      const course = await courses.findOne({
        _id: courseId,
        teacherId: req.user!.id,
        isDeleted: false,
      });

      if (!course) {
        throw new AppError("Course not found", 404);
      }

      if (!["draft", "rejected"].includes(course.status)) {
        throw new AppError(
          "Only draft or rejected courses can be updated",
          403,
        );
      }

      const data = validation.data;

      if (data.categoryId) {
        const category = await getDatabase()
          .collection("categories")
          .findOne({
            _id: new ObjectId(data.categoryId),
            status: "active",
            isDeleted: false,
          });

        if (!category) {
          throw new AppError("Category not found or inactive", 404);
        }
      }

      if (data.slug) {
        const existingCourse = await courses.findOne({
          slug: data.slug,
          _id: { $ne: courseId },
        });

        if (existingCourse) {
          throw new AppError("Course slug already exists", 409);
        }
      }

      const updateData = {
        ...data,
        ...(data.categoryId
          ? { categoryId: new ObjectId(data.categoryId) }
          : {}),
        updatedAt: new Date(),
      };

      await courses.updateOne(
        { _id: courseId },
        { $set: updateData },
      );

      const updatedCourse = await courses.findOne({ _id: courseId });

      sendResponse(
        res,
        200,
        "Course updated successfully",
        updatedCourse,
      );
    } catch (error) {
      next(error);
    }
  };

const submitCourse: RequestHandler = async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.courseId)) {
      throw new AppError("Invalid course ID", 400);
    }

    const courses = getDatabase().collection<Course>("courses");

    const course = await courses.findOne({
      _id: new ObjectId(req.params.courseId),
      teacherId: req.user!.id,
      isDeleted: false,
    });

    if (!course) {
      throw new AppError("Course not found", 404);
    }

    if (!["draft", "rejected"].includes(course.status)) {
      throw new AppError(
        "Only draft or rejected courses can be submitted",
        400,
      );
    }

    await courses.updateOne(
      { _id: course._id, status: course.status },
      {
        $set: {
          status: "pending",
          rejectionReason: null,
          updatedAt: new Date(),
        },
      },
    );

    sendResponse(
      res,
      200,
      "Course submitted for admin approval successfully",
      { courseId: course._id, status: "pending" },
    );
  } catch (error) {
    next(error);
  }
};

 return { createCourse, updateCourse, submitCourse };
};
