import type { RequestHandler } from "express";
import { ObjectId } from "mongodb";
import { getDatabase } from "../config/db.js";
import { AppError } from "../utils/app-error.js";
import { parseObjectId } from "../utils/object-id.js";
import { buildPaginationMeta } from "../utils/pagination.js";
import type { Course } from "../types/course.type.js";
import type { Enrollment } from "../types/enrollment.type.js";
import type { Review } from "../types/review.type.js";
import {
  createReviewSchema,
  reviewQuerySchema,
  updateReviewSchema,
} from "../validations/review.validation.js";

// Create a review
export const createReview: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const courseId = parseObjectId(req.params.courseId, "course ID");
  const parsed = createReviewSchema.safeParse(req.body);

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

  const course = await database.collection<Course>("courses").findOne({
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
    throw new AppError("You must be enrolled to review this course", 403);
  }

  const existingReview = await database
    .collection<Review>("reviews")
    .findOne({ studentId, courseId });

  if (existingReview && !existingReview.isDeleted) {
    throw new AppError("You have already reviewed this course", 409);
  }

  const now = new Date();

  if (existingReview && existingReview.isDeleted) {
    const reactivatedReview = await database
      .collection<Review>("reviews")
      .findOneAndUpdate(
        { _id: existingReview._id, isDeleted: true },
        {
          $set: {
            rating: parsed.data.rating,
            comment: parsed.data.comment,
            isDeleted: false,
            updatedAt: now,
          },
        },
        { returnDocument: "after" },
      );

    res.status(201).json({
      success: true,
      message: "Review created successfully",
      data: reactivatedReview,
    });
    return;
  }

  const review: Review = {
    _id: new ObjectId(),
    studentId,
    courseId,
    rating: parsed.data.rating,
    comment: parsed.data.comment,
    isDeleted: false,
    createdAt: now,
    updatedAt: now,
  };

  await database.collection<Review>("reviews").insertOne(review);

  res.status(201).json({
    success: true,
    message: "Review created successfully",
    data: review,
  });
};

// Get reviews for a course
export const getCourseReviews: RequestHandler = async (req, res) => {
  const courseId = parseObjectId(req.params.courseId, "course ID");

  const parsed = reviewQuerySchema.safeParse(req.query);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: parsed.error.issues,
    });
    return;
  }

  const { page, limit, sort } = parsed.data;
  const database = getDatabase();

  const course = await database.collection<Course>("courses").findOne({
    _id: courseId,
    status: "published",
    isDeleted: false,
  });

  if (!course) {
    throw new AppError("Course not found or unavailable", 404);
  }

  const sortOptions = {
    newest: { createdAt: -1 as const },
    oldest: { createdAt: 1 as const },
    "highest-rating": { rating: -1 as const, createdAt: -1 as const },
    "lowest-rating": { rating: 1 as const, createdAt: -1 as const },
  };

  const filter = { courseId, isDeleted: false };

  const [reviews, totalReviews] = await Promise.all([
    database.collection<Review>("reviews")
      .find(filter)
      .sort(sortOptions[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),

    database.collection<Review>("reviews").countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    message: "Course reviews retrieved successfully",
    data: {
      reviews,
      pagination: buildPaginationMeta(totalReviews, page, limit),
    },
  });
};
// Update own review
export const updateReview: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const reviewId = parseObjectId(req.params.reviewId, "review ID");
  const parsed = updateReviewSchema.safeParse(req.body);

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

  const result = await database.collection<Review>("reviews").findOneAndUpdate(
    { _id: reviewId, studentId, isDeleted: false },
    { $set: { ...parsed.data, updatedAt: new Date() } },
    { returnDocument: "after" },
  );

  if (!result) {
    throw new AppError("Review not found", 404);
  }

  res.status(200).json({
    success: true,
    message: "Review updated successfully",
    data: result,
  });
};

// Soft delete own review
export const deleteReview: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const reviewId = parseObjectId(req.params.reviewId, "review ID");
  const database = getDatabase();

  const result = await database.collection<Review>("reviews").updateOne(
    { _id: reviewId, studentId: req.user.id, isDeleted: false },
    { $set: { isDeleted: true, updatedAt: new Date() } },
  );

  if (result.matchedCount === 0) {
    throw new AppError("Review not found", 404);
  }

  res.status(200).json({
    success: true,
    message: "Review deleted successfully",
  });
};