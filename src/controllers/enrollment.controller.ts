import type { RequestHandler } from "express";

import { getDatabase } from "../config/db.js";
import { AppError } from "../utils/app-error.js";
import type { Enrollment } from "../types/enrollment.type.js";
import { enrollmentQuerySchema } from "../validations/enrollment.validation.js";
import { buildPaginationMeta } from "../utils/pagination.js";
import { reconcilePendingStudentPayments } from "../utils/payment-settlement.js";

const db = () => getDatabase();

// Get logged-in student's enrollments
export const getMyEnrollments: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const parsed = enrollmentQuerySchema.safeParse(req.query);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: parsed.error.issues,
    });
    return;
  }

  const { page, limit, status } = parsed.data;
  await reconcilePendingStudentPayments(db(), req.user.id);

  const filter = {
    studentId: req.user.id,
    status: status ?? "active",
  };

  const [enrollments, total] = await Promise.all([
    db()
      .collection<Enrollment>("enrollments")
      .find(filter)
      .sort({ enrolledAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    db().collection<Enrollment>("enrollments").countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    message: "Enrollments retrieved successfully",
    data: {
      enrollments,
      pagination: buildPaginationMeta(total, page, limit),
    },
  });
};

// Get all enrollments (admin)
export const getAllEnrollments: RequestHandler = async (req, res) => {
  const parsed = enrollmentQuerySchema.safeParse(req.query);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: parsed.error.issues,
    });
    return;
  }

  const { page, limit, status } = parsed.data;
  const filter = status ? { status } : {};

  const [enrollments, total] = await Promise.all([
    db()
      .collection<Enrollment>("enrollments")
      .find(filter)
      .sort({ enrolledAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    db().collection<Enrollment>("enrollments").countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    message: "All enrollments retrieved successfully",
    data: {
      enrollments,
      pagination: buildPaginationMeta(total, page, limit),
    },
  });
};
