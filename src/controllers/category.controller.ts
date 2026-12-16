import type { RequestHandler } from "express";
import {
  categoryQuerySchema,
  createCategorySchema,
  updateCategorySchema,
  updateCategoryStatusSchema,
} from "../validations/category.validation.js";
import { getDatabase } from "../config/db.js";
import { Category } from "../types/category.type.js";
import { AppError } from "../utils/app-error.js";
import { sendResponse } from "../utils/api-response.js";
import { parseObjectId } from "../utils/object-id.js";
import { buildPaginationMeta } from "../utils/pagination.js";

export const createCategoryController = (): {
  createCategory: RequestHandler;
    getCategories: RequestHandler;
    updateCategory: RequestHandler;
    deleteCategory: RequestHandler;
    restoreCategory: RequestHandler;
    updateCategoryStatus: RequestHandler
} => {
  const createCategory: RequestHandler = async (req, res, next) => {
    try {
      const validation = createCategorySchema.safeParse(req.body);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validation.error.issues,
        });
        return;
      }

      const database = getDatabase();
      const categories = database.collection<Category>("categories");

      const existingCategory = await categories.findOne({
        slug: validation.data.slug,
      });

      if (existingCategory) {
        throw new AppError("Category slug already exists", 409);
      }

      const now = new Date();

      const category: Omit<Category, "_id"> = {
        ...validation.data,
        status: "active",
        isDeleted: false,
        createdAt: now,
        updatedAt: now,
      };

      const result = await categories.insertOne(category as Category);

      sendResponse(res, 201, "Category created successfully", {
        categoryId: result.insertedId,
        ...category,
      });
    } catch (error) {
      next(error);
    }
  };
const getCategories: RequestHandler = async (req, res, next) => {
  try {
    const validation = categoryQuerySchema.safeParse(req.query);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.issues,
      });
      return;
    }

    const { page, limit, status } = validation.data;
    const database = getDatabase();
    const filter = {
      isDeleted: false,
      ...(status !== "all" ? { status } : {}),
    };

    const [categories, total] = await Promise.all([
      database
        .collection<Category>("categories")
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
      database.collection<Category>("categories").countDocuments(filter),
    ]);

    sendResponse(
      res,
      200,
      "Categories retrieved successfully",
      {
        categories,
        pagination: buildPaginationMeta(total, page, limit),
      },
    );
  } catch (error) {
    next(error);
  }
};
const updateCategory: RequestHandler = async (req, res, next) => {
  try {
    const validation = updateCategorySchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.issues,
      });
      return;
    }

    const categoryObjectId = parseObjectId(req.params.categoryId, "category ID");

    const database = getDatabase();
    const categories = database.collection<Category>("categories");

    const existingCategory = await categories.findOne({
      _id: categoryObjectId,
      isDeleted: false,
    });

    if (!existingCategory) {
      throw new AppError("Category not found", 404);
    }

    if (validation.data.slug) {
      const duplicateSlug = await categories.findOne({
        slug: validation.data.slug,
        _id: { $ne: existingCategory._id },
      });

      if (duplicateSlug) {
        throw new AppError("Category slug already exists", 409);
      }
    }

    await categories.updateOne(
      { _id: existingCategory._id },
      {
        $set: {
          ...validation.data,
          updatedAt: new Date(),
        },
      },
    );

    const updatedCategory = await categories.findOne({
      _id: existingCategory._id,
    });

    sendResponse(
      res,
      200,
      "Category updated successfully",
      updatedCategory,
    );
  } catch (error) {
    next(error);
  }
};
const deleteCategory: RequestHandler = async (req, res, next) => {
  try {
    const categoryObjectId = parseObjectId(req.params.categoryId, "category ID");

    const database = getDatabase();
    const categories = database.collection<Category>("categories");

    const result = await categories.updateOne(
      {
        _id: categoryObjectId,
        isDeleted: false,
      },
      {
        $set: {
          isDeleted: true,
          updatedAt: new Date(),
        },
      },
    );

    if (result.matchedCount === 0) {
      throw new AppError("Category not found", 404);
    }

    sendResponse(res, 200, "Category deleted successfully", {
      categoryId: categoryObjectId.toHexString(),
    });
  } catch (error) {
    next(error);
  }
};
const restoreCategory: RequestHandler = async (req, res, next) => {
  try {
    const categoryObjectId = parseObjectId(req.params.categoryId, "category ID");

    const database = getDatabase();
    const categories = database.collection<Category>("categories");

    const result = await categories.updateOne(
      {
        _id: categoryObjectId,
        isDeleted: true,
      },
      {
        $set: {
          isDeleted: false,
          updatedAt: new Date(),
        },
      },
    );

    if (result.matchedCount === 0) {
      throw new AppError("Deleted category not found", 404);
    }

    sendResponse(res, 200, "Category restored successfully", {
      categoryId: categoryObjectId.toHexString(),
    });
  } catch (error) {
    next(error);
  }
};
const updateCategoryStatus: RequestHandler = async (req, res, next) => {
  try {
    const validation = updateCategoryStatusSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.issues,
      });
      return;
    }

    const categoryObjectId = parseObjectId(req.params.categoryId, "category ID");

    const database = getDatabase();
    const categories = database.collection<Category>("categories");

    const result = await categories.updateOne(
      {
        _id: categoryObjectId,
        isDeleted: false,
      },
      {
        $set: {
          status: validation.data.status,
          updatedAt: new Date(),
        },
      },
    );

    if (result.matchedCount === 0) {
      throw new AppError("Category not found", 404);
    }

    sendResponse(res, 200, "Category status updated successfully", {
      categoryId: categoryObjectId.toHexString(),
      status: validation.data.status,
    });
  } catch (error) {
    next(error);
  }
};
 return {
  createCategory,
  getCategories,
  updateCategory,
  deleteCategory,
  restoreCategory,
  updateCategoryStatus
};
};