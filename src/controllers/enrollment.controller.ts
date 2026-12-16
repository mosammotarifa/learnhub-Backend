
import type { RequestHandler } from "express";

import { getDatabase } from "../config/db.js";
import { AppError } from "../utils/app-error.js";
import type { Enrollment } from "../types/enrollment.type.js";

const db = () => getDatabase();

// Get logged-in student's enrollments
export const getMyEnrollments: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const enrollments = await db()
    .collection<Enrollment>("enrollments")
    .find({
      studentId: req.user.id,
      status: "active",
    })
    .sort({ enrolledAt: -1 })
    .toArray();

  res.status(200).json({
    success: true,
    message: "Enrollments retrieved successfully",
    data: enrollments,
  });
};

// Get all enrollments (admin)
export const getAllEnrollments: RequestHandler = async (_req, res) => {
  const enrollments = await db()
    .collection<Enrollment>("enrollments")
    .find({})
    .sort({ enrolledAt: -1 })
    .toArray();

  res.status(200).json({
    success: true,
    message: "All enrollments retrieved successfully",
    data: enrollments,
  });
};
