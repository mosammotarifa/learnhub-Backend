import { Router } from "express";
import { createAuth } from "../lib/auth.js";
import { createTeacherApplicationController } from "../controllers/teacher.application.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/role.middleware.js";


type AuthInstance = ReturnType<typeof createAuth>;

export const createTeacherApplicationRoutes = (
  auth: AuthInstance,
): Router => {
  const router = Router();
  const controller = createTeacherApplicationController();

  router.post(
    "/",
    authenticate(auth),
    authorize("student"),
    controller.submitApplication,
  );
router.get(
  "/",
  authenticate(auth),
  authorize("admin"),
  controller.getApplications,
);
router.patch(
  "/:applicationId/review",
  authenticate(auth),
  authorize("admin"),
  controller.reviewApplication,
);
  return router;
};