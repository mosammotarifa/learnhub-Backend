import { Router } from "express";
import { createAuth } from "../lib/auth.js";
import { createTeacherProfileController } from "../controllers/teacher-profile.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { requireApprovedTeacher } from "../middlewares/approved-teacher.middleware.js";
import { authorize } from "../middlewares/role.middleware.js";

type AuthInstance = ReturnType<typeof createAuth>;

export const createTeacherProfileRoutes = (auth: AuthInstance): Router => {
  const router = Router();
  const controller = createTeacherProfileController();

  // Teacher: Create, view, update, and submit own teacher profile
  router.get(
    "/me",
    authenticate(auth),
    requireApprovedTeacher,
    controller.getMyProfile,
  );
  router.post(
    "/me",
    authenticate(auth),
    requireApprovedTeacher,
    controller.createMyProfile,
  );
  router.patch(
    "/me",
    authenticate(auth),
    requireApprovedTeacher,
    controller.updateMyProfile,
  );
  router.patch(
    "/me/submit",
    authenticate(auth),
    requireApprovedTeacher,
    controller.submitMyProfile,
  );

  // Admin: List, view, and approve/reject teacher profiles
  router.get(
    "/admin/all",
    authenticate(auth),
    authorize("admin"),
    controller.getAllProfilesAdmin,
  );
  router.get(
    "/admin/:identifier",
    authenticate(auth),
    authorize("admin"),
    controller.getProfileByIdAdmin,
  );
  router.patch(
    "/:profileId/review",
    authenticate(auth),
    authorize("admin"),
    controller.reviewProfile,
  );

  // Public / Student: Browse and visit approved teacher profiles
  router.get("/", controller.getApprovedProfiles);
  router.get("/:identifier", controller.getApprovedProfileById);

  return router;
};
