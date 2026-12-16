
import type { RequestHandler } from "express";
import { AppError } from "../utils/app-error.js";

export const requireApprovedTeacher: RequestHandler = (
  req,
  _res,
  next,
): void => {
  if (!req.user) {
    next(new AppError("Authentication required", 401));
    return;
  }

  if (req.user.status !== "active") {
    next(new AppError("Your account is suspended or inactive", 403));
    return;
  }

  if (
    req.user.role !== "teacher" ||
    req.user.teacherApprovalStatus !== "approved"
  ) {
    next(
      new AppError("You must be an approved teacher to access this resource", 403),
    );
    return;
  }

  next();
};
