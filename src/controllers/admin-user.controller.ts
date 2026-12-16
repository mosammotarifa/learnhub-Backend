import type { RequestHandler } from "express";
import { getDatabase } from "../config/db.js";
import { AppError } from "../utils/app-error.js";
import { parseObjectId } from "../utils/object-id.js";
import { escapeRegex } from "../utils/regex.js";
import { buildPaginationMeta } from "../utils/pagination.js";
import {
  adminUserQuerySchema,
  updateUserStatusSchema,

} from "../validations/admin-user.validation.js";

// Get all users with search and filters
export const getAllUsers: RequestHandler = async (req, res) => {
  const parsed = adminUserQuerySchema.safeParse(req.query);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: parsed.error.issues,
    });
    return;
  }

  const { search, role, status, page, limit } = parsed.data;
  const database = getDatabase();
  const safeSearch = search ? escapeRegex(search) : undefined;

  const filter = {
    ...(role ? { role } : {}),
    ...(status ? { status } : {}),
    ...(safeSearch
      ? {
          $or: [
            { name: { $regex: safeSearch, $options: "i" } },
            { email: { $regex: safeSearch, $options: "i" } },
          ],
        }
      : {}),
  };

  const [users, totalUsers] = await Promise.all([
    database.collection("user")
      .find(filter, {
        projection: { password: 0 },
      })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    database.collection("user").countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    message: "Users retrieved successfully",
    data: {
      users,
      pagination: buildPaginationMeta(totalUsers, page, limit),
    },
  });
};

// Get user details
export const getUserById: RequestHandler = async (req, res) => {
  const userId = parseObjectId(req.params.userId, "user ID");
  const database = getDatabase();

  const user = await database.collection("user").findOne(
    { _id: userId },
    { projection: { password: 0 } },
  );

  if (!user) {
    throw new AppError("User not found", 404);
  }

  res.status(200).json({
    success: true,
    message: "User retrieved successfully",
    data: user,
  });
};

// Update user status
export const updateUserStatus: RequestHandler = async (req, res) => {
  const userId = parseObjectId(req.params.userId, "user ID");
  const parsed = updateUserStatusSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: parsed.error.issues,
    });
    return;
  }

  if (req.user?.id === req.params.userId && parsed.data.status === "suspended") {
    throw new AppError("You cannot suspend your own account", 403);
  }

  const database = getDatabase();

  const targetUser = await database
    .collection("user")
    .findOne({ _id: userId }, { projection: { role: 1 } });

  if (!targetUser) {
    throw new AppError("User not found", 404);
  }

  if (targetUser.role === "admin" && parsed.data.status === "suspended") {
    throw new AppError("Admin accounts cannot be suspended", 403);
  }

  await database.collection("user").updateOne(
    { _id: userId },
    { $set: { status: parsed.data.status, updatedAt: new Date() } },
  );

  if (parsed.data.status === "suspended") {
    await database.collection("session").deleteMany({
      userId: { $in: [userId, userId.toHexString()] },
    });
  }

  res.status(200).json({
    success: true,
    message: "User status updated successfully",
    data: { status: parsed.data.status },
  });
};

// // Update user role
// export const updateUserRole: RequestHandler = async (req, res) => {
//   const userId = parseObjectId(req.params.userId, "user ID");
//   const parsed = updateUserRoleSchema.safeParse(req.body);

//   if (!parsed.success) {
//     res.status(400).json({
//       success: false,
//       message: "Validation failed",
//       errors: parsed.error.issues,
//     });
//     return;
//   }

//   if (req.user?.id === req.params.userId) {
//     throw new AppError("You cannot change your own role", 403);
//   }

//   const database = getDatabase();

//   const result = await database.collection("user").updateOne(
//     { _id: userId },
//     {
//       $set: {
//         role: parsed.data.role,
//         ...(parsed.data.role === "student"
//           ? { teacherApprovalStatus: "not_applied" }
//           : { teacherApprovalStatus: "approved" }),
//         updatedAt: new Date(),
//       },
//     },
//   );

//   if (result.matchedCount === 0) {
//     throw new AppError("User not found", 404);
//   }

//   res.status(200).json({
//     success: true,
//     message: "User role updated successfully",
//     data: { role: parsed.data.role },
//   });
// };