import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "node:process";
import { notFoundHandler } from "./src/middlewares/not-found.middleware.js";
import { errorHandler } from "./src/middlewares/global-error.middleware.js";
import { toNodeHandler } from "better-auth/node";
import { createAuth } from "./src/lib/auth.js";
import { connectDatabase } from "./src/config/db.js";
import { createUserRoutes } from "./src/routes/user.route.js";
import { createTeacherApplicationRoutes } from "./src/routes/teacher-application.route.js";

;

const startServer = async (): Promise<void> => {
  // 1. Connect MongoDB
  await connectDatabase();

  // 2. Initialize Better Auth after database connection
  const auth = createAuth();

  // 3. Create Express application
  const app = express();

  // 4. Security headers
  app.use(helmet());

  // 5. CORS
  app.use(
    cors({
      origin: env.FRONTEND_URL,
      credentials: true,
    }),
  );

  // 6. Request logging
  app.use(morgan("dev"));

  // 8. Body parsing
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // 7. Better Auth routes (before body parsers)
  app.all("/api/auth/*splat", toNodeHandler(auth));

  // 9. API versioning
  const apiRouter = express.Router();
  app.use("/api/v1", apiRouter);
  apiRouter.use("/users", createUserRoutes(auth));
  apiRouter.use("/teacher-applications", createTeacherApplicationRoutes(auth));
  // 10. Not-found middleware
  app.use(notFoundHandler);

  // 11. Global error handler
  app.use(errorHandler);

  // 12. Start server
  app.listen(env.PORT, () => {
    console.log(`LearnHub server running on port ${env.PORT}`);
  });
};

startServer().catch((error: unknown) => {
  console.error("Server startup failed:", error);
  process.exit(1);
});
