import type { RequestHandler } from "express";
import {  type Filter } from "mongodb";
import { ObjectId } from "mongodb";
import {
  createCourseSchema,
  reviewCourseSchema,
  updateCourseSchema,
} from "../validations/course.validator.js";
import {
  adminCourseQuerySchema,
  courseQuerySchema,
  teacherCourseQuerySchema,
} from "../validations/course-query.validation.js";
import { getDatabase } from "../config/db.js";
import { AppError } from "../utils/app-error.js";
import { Course } from "../types/course.type.js";
import { sendResponse } from "../utils/api-response.js";
import { parseObjectId } from "../utils/object-id.js";
import { escapeRegex } from "../utils/regex.js";
import {
  buildPaginationMeta,
  paginationQuerySchema,
} from "../utils/pagination.js";

export const createCourseController = (): {
  createCourse: RequestHandler;
  updateCourse: RequestHandler;
  submitCourse: RequestHandler;
  reviewCourse: RequestHandler;
  publishCourse: RequestHandler;
  archiveCourse: RequestHandler;
  deleteCourse: RequestHandler;
  restoreCourse: RequestHandler;
  getMyCourses: RequestHandler;
  getPublishedCourses: RequestHandler;
  getCourseBySlug: RequestHandler;
  getPendingCourses: RequestHandler;
  getAllCourses: RequestHandler;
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
        requirements: data.requirements,
        learningOutcomes: data.learningOutcomes,

        price: data.price,
        currency: "usd",
        duration: data.duration,

        publishedAt: null,

        language: data.language,
        level: data.level,

        

        status: "draft",
        rejectionReason: null,
        reviewedBy: null,
        reviewedAt: null,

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

      const courseId = parseObjectId(req.params.courseId, "course ID");

      const courses = getDatabase().collection<Course>("courses");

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

      const { categoryId, ...rest } = validation.data;

      if (categoryId) {
        const category = await getDatabase()
          .collection("categories")
          .findOne({
            _id: new ObjectId(categoryId),
            status: "active",
            isDeleted: false,
          });

        if (!category) {
          throw new AppError("Category not found or inactive", 404);
        }
      }

      if (rest.slug) {
        const existingCourse = await courses.findOne({
          slug: rest.slug,
          _id: { $ne: courseId },
        });

        if (existingCourse) {
          throw new AppError("Course slug already exists", 409);
        }
      }

      const updateData: Partial<Course> = {
        ...rest,
        ...(categoryId ? { categoryId: new ObjectId(categoryId) } : {}),
        updatedAt: new Date(),
      };

      await courses.updateOne({ _id: courseId }, { $set: updateData });

      const updatedCourse = await courses.findOne({ _id: courseId });

      sendResponse(res, 200, "Course updated successfully", updatedCourse);
    } catch (error) {
      next(error);
    }
  };

  const submitCourse: RequestHandler = async (req, res, next) => {
    try {
      const courseId = parseObjectId(req.params.courseId, "course ID");

      const courses = getDatabase().collection<Course>("courses");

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

  const reviewCourse: RequestHandler = async (req, res, next) => {
    try {
      const validation = reviewCourseSchema.safeParse(req.body);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validation.error.issues,
        });
        return;
      }

      const courseId = parseObjectId(req.params.courseId, "course ID");

      const courses = getDatabase().collection<Course>("courses");

      const course = await courses.findOne({
        _id: courseId,
        isDeleted: false,
      });

      if (!course) {
        throw new AppError("Course not found", 404);
      }

      if (course.status !== "pending") {
        throw new AppError("Only pending courses can be reviewed", 400);
      }

      const data = validation.data;

      await courses.updateOne(
        { _id: courseId, status: "pending" },
        {
          $set: {
            status: data.status,
            rejectionReason:
              data.status === "rejected" ? data.rejectionReason : null,
            reviewedBy: req.user!.id,
            reviewedAt: new Date(),
            updatedAt: new Date(),
          },
        },
      );

      sendResponse(
        res,
        200,
        data.status === "approved"
          ? "Course approved successfully"
          : "Course rejected successfully",
        {
          courseId,
          status: data.status,
        },
      );
    } catch (error) {
      next(error);
    }
  };

  const publishCourse: RequestHandler = async (req, res, next) => {
    try {
      const courseId = parseObjectId(req.params.courseId, "course ID");

      const courses = getDatabase().collection<Course>("courses");

      const result = await courses.updateOne(
        {
          _id: courseId,
          teacherId: req.user!.id,
          status: "approved",
          isDeleted: false,
        },
        {
          $set: {
            status: "published",
            updatedAt: new Date(),
          },
        },
      );

      if (result.matchedCount === 0) {
        throw new AppError(
          "Course not found or not approved for publishing",
          400,
        );
      }

      sendResponse(res, 200, "Course published successfully", {
        courseId,
        status: "published",
      });
    } catch (error) {
      next(error);
    }
  };

  const archiveCourse: RequestHandler = async (req, res, next) => {
    try {
      const courseId = parseObjectId(req.params.courseId, "course ID");

      const courses = getDatabase().collection<Course>("courses");

      const result = await courses.updateOne(
        {
          _id: courseId,
          teacherId: req.user!.id,
          status: "published",
          isDeleted: false,
        },
        {
          $set: {
            status: "archived",
            updatedAt: new Date(),
          },
        },
      );

      if (result.matchedCount === 0) {
        throw new AppError(
          "Published course not found or you are not its owner",
          404,
        );
      }

      sendResponse(res, 200, "Course archived successfully", {
        courseId,
        status: "archived",
      });
    } catch (error) {
      next(error);
    }
  };

  const deleteCourse: RequestHandler = async (req, res, next) => {
    try {
      const courseId = parseObjectId(req.params.courseId, "course ID");
      const database = getDatabase();
      const courses = database.collection<Course>("courses");

      const course = await courses.findOne({
        _id: courseId,
        teacherId: req.user!.id,
        status: { $in: ["draft", "rejected", "archived"] },
        isDeleted: false,
      });

      if (!course) {
        throw new AppError(
          "Course not found or cannot be deleted in its current status",
          404,
        );
      }

      const activeEnrollment = await database
        .collection("enrollments")
        .findOne({
          courseId,
          status: "active",
        });

      if (activeEnrollment) {
        throw new AppError(
          "Cannot delete a course that has active enrollments",
          409,
        );
      }

      await courses.updateOne(
        { _id: courseId, isDeleted: false },
        {
          $set: {
            isDeleted: true,
            updatedAt: new Date(),
          },
        },
      );

      sendResponse(res, 200, "Course deleted successfully", {
        courseId: courseId.toHexString(),
      });
    } catch (error) {
      next(error);
    }
  };

  const restoreCourse: RequestHandler = async (req, res, next) => {
    try {
      const courseId = parseObjectId(req.params.courseId, "course ID");
      const database = getDatabase();
      const courses = database.collection<Course>("courses");

      const deletedCourse = await courses.findOne({
        _id: courseId,
        teacherId: req.user!.id,
        isDeleted: true,
      });

      if (!deletedCourse) {
        throw new AppError("Deleted course not found", 404);
      }

      const category = await database.collection("categories").findOne({
        _id: deletedCourse.categoryId,
        status: "active",
        isDeleted: false,
      });

      if (!category) {
        throw new AppError(
          "Cannot restore course because its category is inactive or deleted",
          400,
        );
      }

      await courses.updateOne(
        { _id: courseId, teacherId: req.user!.id, isDeleted: true },
        {
          $set: {
            isDeleted: false,
            updatedAt: new Date(),
          },
        },
      );

      sendResponse(res, 200, "Course restored successfully", {
        courseId: courseId.toHexString(),
      });
    } catch (error) {
      next(error);
    }
  };

  const getMyCourses: RequestHandler = async (req, res, next) => {
    try {
      const validation = teacherCourseQuerySchema.safeParse(req.query);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Invalid query parameters",
          errors: validation.error.issues,
        });
        return;
      }

      const { page, limit, status, search } = validation.data;
      const courses = getDatabase().collection<Course>("courses");
      const filter: Filter<Course> = {
        teacherId: req.user!.id,
        isDeleted: false,
        ...(status ? { status } : {}),
      };

      if (search) {
        const safeSearch = escapeRegex(search);
        filter.$or = [
          { title: { $regex: safeSearch, $options: "i" } },
          { subtitle: { $regex: safeSearch, $options: "i" } },
        ];
      }

      const [myCourses, total] = await Promise.all([
        courses
          .find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .toArray(),
        courses.countDocuments(filter),
      ]);

      sendResponse(res, 200, "Your courses retrieved successfully", {
        courses: myCourses,
        pagination: buildPaginationMeta(total, page, limit),
      });
    } catch (error) {
      next(error);
    }
  };

const getPublishedCourses: RequestHandler = async (req, res, next) => {
  try {
    const validation = courseQuerySchema.safeParse(req.query);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid query parameters",
        errors: validation.error.issues,
      });
      return;
    }

    const {
      search,
      categoryId,
      level,
      minPrice,
      maxPrice,
      sort,
      page,
      limit,
    } = validation.data;

    const filter: Filter<Course> = {
      status: "published",
      isDeleted: false,
    };

    if (categoryId) {
      filter.categoryId = new ObjectId(categoryId);
    }

    if (level) {
      filter.level = level;
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.price = {
        ...(minPrice !== undefined ? { $gte: minPrice } : {}),
        ...(maxPrice !== undefined ? { $lte: maxPrice } : {}),
      };
    }

    if (search) {
      const safeSearch = escapeRegex(search);
      filter.$or = [
        { title: { $regex: safeSearch, $options: "i" } },
        { subtitle: { $regex: safeSearch, $options: "i" } },
      ];
    }

    const sortOptions = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      "price-low": { price: 1 },
      "price-high": { price: -1 },
    } as const;

    const courses = getDatabase().collection<Course>("courses");

    const [data, total] = await Promise.all([
      courses
        .find(filter)
        .sort(sortOptions[sort])
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),

      courses.countDocuments(filter),
    ]);

    sendResponse(res, 200, "Published courses retrieved successfully", {
      courses: data,
      pagination: buildPaginationMeta(total, page, limit),
    });
  } catch (error) {
    next(error);
  }
};

  const getCourseBySlug: RequestHandler = async (req, res, next) => {
    try {
      const { slug } = req.params;

      if (typeof slug !== "string") {
        throw new AppError("Invalid course slug", 400);
      }

      const course = await getDatabase().collection<Course>("courses").findOne({
        slug,
        status: "published",
        isDeleted: false,
      });

      if (!course) {
        throw new AppError("Course not found", 404);
      }

      sendResponse(res, 200, "Course details retrieved successfully", course);
    } catch (error) {
      next(error);
    }
  };

  const getPendingCourses: RequestHandler = async (req, res, next) => {
    try {
      const validation = paginationQuerySchema.safeParse(req.query);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Invalid query parameters",
          errors: validation.error.issues,
        });
        return;
      }

      const { page, limit } = validation.data;
      const courses = getDatabase().collection<Course>("courses");
      const filter: Filter<Course> = {
        status: "pending",
        isDeleted: false,
      };

      const [pendingCourses, total] = await Promise.all([
        courses
          .find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .toArray(),
        courses.countDocuments(filter),
      ]);

      sendResponse(
        res,
        200,
        "Pending courses retrieved successfully",
        {
          courses: pendingCourses,
          pagination: buildPaginationMeta(total, page, limit),
        },
      );
    } catch (error) {
      next(error);
    }
  };

  const getAllCourses: RequestHandler = async (req, res, next) => {
    try {
      const validation = adminCourseQuerySchema.safeParse(req.query);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Invalid query parameters",
          errors: validation.error.issues,
        });
        return;
      }

      const { page, limit, status, categoryId, search } = validation.data;
      const courses = getDatabase().collection<Course>("courses");
      const filter: Filter<Course> = {
        isDeleted: false,
        ...(status ? { status } : {}),
        ...(categoryId ? { categoryId: new ObjectId(categoryId) } : {}),
      };

      if (search) {
        const safeSearch = escapeRegex(search);
        filter.$or = [
          { title: { $regex: safeSearch, $options: "i" } },
          { subtitle: { $regex: safeSearch, $options: "i" } },
        ];
      }

      const [allCourses, total] = await Promise.all([
        courses
          .find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .toArray(),
        courses.countDocuments(filter),
      ]);

      sendResponse(res, 200, "All courses retrieved successfully", {
        courses: allCourses,
        pagination: buildPaginationMeta(total, page, limit),
      });
    } catch (error) {
      next(error);
    }
  };

  return {
    createCourse,
    updateCourse,
    submitCourse,
    reviewCourse,
    publishCourse,
    archiveCourse,
    deleteCourse,
    restoreCourse,
    getMyCourses,
    getPublishedCourses,
    getCourseBySlug,
    getPendingCourses,
    getAllCourses,
  };
};
