import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/role.middleware.js";
import { requireApprovedTeacher } from "../middlewares/approved-teacher.middleware.js";
import {
  getStudentDashboard,
  getTeacherDashboard,
  getAdminDashboard,
} from "../controllers/dashboard.controller.js";

export const createDashboardRoutes = (
  auth: Parameters<typeof authenticate>[0],
) => {
  const router = Router();

  router.get(
    "/student",
    authenticate(auth),
    authorize("student"),
    getStudentDashboard,
  );

  router.get(
    "/teacher",
    authenticate(auth),
    requireApprovedTeacher,
    getTeacherDashboard,
  );

  router.get(
    "/admin",
    authenticate(auth),
    authorize("admin"),
    getAdminDashboard,
  );

  return router;
};