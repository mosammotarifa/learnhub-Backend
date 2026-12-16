
import { Router } from "express";

import {
  getMyEnrollments,
  getAllEnrollments,
} from "../controllers/enrollment.controller.js";

import { authenticate } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/role.middleware.js";

export const createEnrollmentRoutes = (
  auth: Parameters<typeof authenticate>[0],
) => {
  const router = Router();

  router.get(
    "/my",
    authenticate(auth),
    authorize("student"),
    getMyEnrollments,
  );

  router.get(
    "/admin/all",
    authenticate(auth),
    authorize("admin"),
    getAllEnrollments,
  );

  return router;
};
