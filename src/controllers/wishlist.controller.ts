import type { RequestHandler } from "express";
import { ObjectId } from "mongodb";
import { getDatabase } from "../config/db.js";
import { AppError } from "../utils/app-error.js";
import {
  addToWishlistSchema,
  wishlistQuerySchema,
} from "../validations/wishlist.validation.js";
import { parseObjectId } from "../utils/object-id.js";
import { buildPaginationMeta } from "../utils/pagination.js";
import type { Course } from "../types/course.type.js";
import type { Wishlist } from "../types/wishlist.type.js";

// Add course to wishlist
export const addToWishlist: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const parsed = addToWishlistSchema.safeParse(req.body);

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
  const courseId = new ObjectId(parsed.data.courseId);

  const course = await database.collection<Course>("courses").findOne({
    _id: courseId,
    status: "published",
    isDeleted: false,
  });

  if (!course) {
    throw new AppError("Course not found or unavailable", 404);
  }

  const existingItem = await database
    .collection<Wishlist>("wishlists")
    .findOne({ studentId, courseId });

  if (existingItem) {
    throw new AppError("Course is already in your wishlist", 409);
  }

  const wishlistItem: Wishlist = {
    _id: new ObjectId(),
    studentId,
    courseId,
    createdAt: new Date(),
  };

  await database.collection<Wishlist>("wishlists").insertOne(wishlistItem);

  res.status(201).json({
    success: true,
    message: "Course added to wishlist successfully",
    data: wishlistItem,
  });
};

// Get student's wishlist
export const getMyWishlist: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const parsed = wishlistQuerySchema.safeParse(req.query);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: parsed.error.issues,
    });
    return;
  }

  const { page, limit } = parsed.data;
  const database = getDatabase();

  const wishlist = await database
    .collection<Wishlist>("wishlists")
    .find({ studentId: req.user.id })
    .sort({ createdAt: -1 })
    .toArray();

  const courseIds = wishlist.map((item) => item.courseId);

  const publishedCourses =
    courseIds.length === 0
      ? []
      : await database
          .collection<Course>("courses")
          .find({
            _id: { $in: courseIds },
            status: "published",
            isDeleted: false,
          })
          .project<{ _id: ObjectId }>({ _id: 1 })
          .toArray();

  const publishedIds = new Set(
    publishedCourses.map((course) => course._id.toHexString()),
  );

  const activeWishlist = wishlist.filter((item) =>
    publishedIds.has(item.courseId.toHexString()),
  );

  const total = activeWishlist.length;
  const paginatedWishlist = activeWishlist.slice(
    (page - 1) * limit,
    page * limit,
  );

  res.status(200).json({
    success: true,
    message: "Wishlist retrieved successfully",
    data: {
      wishlist: paginatedWishlist,
      pagination: buildPaginationMeta(total, page, limit),
    },
  });
};

// Remove course from wishlist
export const removeFromWishlist: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const courseId = parseObjectId(req.params.courseId, "course ID");

  const database = getDatabase();

  const result = await database.collection<Wishlist>("wishlists").deleteOne({
    studentId: req.user.id,
    courseId,
  });

  if (result.deletedCount === 0) {
    throw new AppError("Wishlist item not found", 404);
  }

  res.status(200).json({
    success: true,
    message: "Course removed from wishlist successfully",
  });
};