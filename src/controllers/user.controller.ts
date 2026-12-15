
import type { RequestHandler } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { createAuth } from "../lib/auth.js";
import { updateUserSchema } from "../validations/user.validation.js";
import { sendResponse } from "../utils/api-response.js";



type AuthInstance = ReturnType<typeof createAuth>;

export const createUserController = (
  auth: AuthInstance,
): { updateProfile: RequestHandler } => {
  const updateProfile: RequestHandler = async (req, res, next) => {
    try {
      const validation = updateUserSchema.safeParse(req.body);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validation.error.issues,
        });
        return;
      }

      const updatedUser = await auth.api.updateUser({
        headers: fromNodeHeaders(req.headers),
        body: validation.data,
      });

      sendResponse(
        res,
        200,
        "Profile updated successfully",
        updatedUser,
      );
    } catch (error) {
      next(error);
    }
  };

  return { updateProfile };
};
