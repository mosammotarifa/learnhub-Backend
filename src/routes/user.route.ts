
import { Router } from "express";
import { createAuth } from "../lib/auth.js";
import { createUserController } from "../controllers/user.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";



type AuthInstance = ReturnType<typeof createAuth>;

export const createUserRoutes = (auth: AuthInstance): Router => {
  const router = Router();

  const userController = createUserController(auth);

  // Update current user's profile
  router.patch(
    "/me",
    authenticate(auth),
    userController.updateProfile,
  );

  return router;
};
