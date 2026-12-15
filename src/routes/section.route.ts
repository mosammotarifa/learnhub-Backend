import { Router } from "express";

import {
  createSection,
  getCourseSections,
  updateSection,
  deleteSection,
  restoreSection,
} from "../controllers/section.controller.js";

import { authenticate } from "../middlewares/auth.middleware.js";
import { requireApprovedTeacher } from "../middlewares/approved-teacher.middleware.js";

export const createSectionRoutes = (auth: Parameters<typeof authenticate>[0]) => {
  const router = Router();

  // Create section
  router.post(
    "/:courseId",
    authenticate(auth),
    requireApprovedTeacher,
    createSection,
  );

  // Get published course sections
  router.get("/course/:courseId", getCourseSections);

  // Update section
  router.patch(
    "/:sectionId",
    authenticate(auth),
    requireApprovedTeacher,
    updateSection,
  );

  // Soft delete section
  router.delete(
    "/:sectionId",
    authenticate(auth),
    requireApprovedTeacher,
    deleteSection,
  );

  // Restore section
  router.patch(
    "/:sectionId/restore",
    authenticate(auth),
    requireApprovedTeacher,
    restoreSection,
  );

  return router;
};