
import type { RequestHandler } from "express";
import { fromNodeHeaders } from "better-auth/node";

import type { createAuth } from "../lib/auth.js";

type AuthInstance = ReturnType<typeof createAuth>;
type AuthSession = AuthInstance["$Infer"]["Session"];
type AuthUser = AuthSession["user"];

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      session?: AuthSession["session"];
    }
  }
}

export const authenticate = (
  auth: AuthInstance,
): RequestHandler => {
  return async (req, res, next): Promise<void> => {
    try {
      const session = await auth.api.getSession({
        headers: fromNodeHeaders(req.headers),
      });

      if (!session) {
        res.status(401).json({
          success: false,
          message: "Unauthorized. Please sign in.",
        });
        return;
      }

      if (session.user.status !== "active") {
        res.status(403).json({
          success: false,
          message: "Your account is suspended or inactive",
        });
        return;
      }

      req.user = session.user;
      req.session = session.session;

      next();
    } catch (error) {
      next(error);
    }
  };
};
