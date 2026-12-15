
import type { RequestHandler } from "express";
import { getDatabase } from "../config/db.js";
import { AppError } from "../utils/app-error.js";
import { Order } from "../types/order.type.js";



const db = () => getDatabase();

// Get logged-in student's orders
export const getMyOrders: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const orders = await db()
    .collection<Order>("orders")
    .find({ studentId: req.user.id })
    .sort({ createdAt: -1 })
    .toArray();

  res.status(200).json({
    success: true,
    message: "Orders retrieved successfully",
    data: orders,
  });
};

// Get all orders (admin)
export const getAllOrders: RequestHandler = async (_req, res) => {
  const orders = await db()
    .collection<Order>("orders")
    .find({})
    .sort({ createdAt: -1 })
    .toArray();

  res.status(200).json({
    success: true,
    message: "All orders retrieved successfully",
    data: orders,
  });
};
