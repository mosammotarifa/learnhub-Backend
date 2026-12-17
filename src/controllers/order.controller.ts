import type { RequestHandler } from "express";
import { getDatabase } from "../config/db.js";
import { AppError } from "../utils/app-error.js";
import { Order } from "../types/order.type.js";
import { orderQuerySchema } from "../validations/order.validation.js";
import { buildPaginationMeta } from "../utils/pagination.js";
import { reconcilePendingStudentPayments } from "../utils/payment-settlement.js";

const db = () => getDatabase();

// Get logged-in student's orders
export const getMyOrders: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const parsed = orderQuerySchema.safeParse(req.query);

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
    ...(status ? { status } : {}),
  };

  const [orders, total] = await Promise.all([
    db()
      .collection<Order>("orders")
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    db().collection<Order>("orders").countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    message: "Orders retrieved successfully",
    data: {
      orders,
      pagination: buildPaginationMeta(total, page, limit),
    },
  });
};

// Get all orders (admin)
export const getAllOrders: RequestHandler = async (req, res) => {
  const parsed = orderQuerySchema.safeParse(req.query);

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

  const [orders, total] = await Promise.all([
    db()
      .collection<Order>("orders")
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    db().collection<Order>("orders").countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    message: "All orders retrieved successfully",
    data: {
      orders,
      pagination: buildPaginationMeta(total, page, limit),
    },
  });
};
