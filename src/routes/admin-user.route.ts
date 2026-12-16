import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware.js";
import { authorize } from "../middlewares/role.middleware.js";
import {
  getAllUsers,
  getUserById,
  updateUserStatus,

} from "../controllers/admin-user.controller.js";

export const createAdminUserRoutes = (
  auth: Parameters<typeof authenticate>[0],
) => {
  const router = Router();

  router.get(
    "/",
    authenticate(auth),
    authorize("admin"),
    getAllUsers,
  );

  router.get(
    "/:userId",
    authenticate(auth),
    authorize("admin"),
    getUserById,
  );

  router.patch(
    "/:userId/status",
    authenticate(auth),
    authorize("admin"),
    updateUserStatus,
  );

  // router.patch(
  //   "/:userId/role",
  //   authenticate(auth),
  //   authorize("admin"),
  //   updateUserRole,
  // );

  return router;
};