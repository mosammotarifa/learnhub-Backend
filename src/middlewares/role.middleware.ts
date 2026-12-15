
import type { RequestHandler } from "express";
import { AppError } from "../utils/app-error.js";

type UserRole = "student" | "teacher" | "admin";

export const authorize = (
  ...allowedRoles: UserRole[]
): RequestHandler => {
  return (req, _res, next): void => {
    if (!req.user) {
      next(new AppError("Authentication required", 401));
      return;
    }

    if (!allowedRoles.includes(req.user.role as UserRole)) {
      next(new AppError("You are not authorized to access this resource", 403));
      return;
    }

    next();
  };
};
