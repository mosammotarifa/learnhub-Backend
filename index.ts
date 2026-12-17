import process from "node:process";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { allowedOrigins, env } from "./src/config/env.js";
import { notFoundHandler } from "./src/middlewares/not-found.middleware.js";
import { errorHandler } from "./src/middlewares/global-error.middleware.js";
import { toNodeHandler } from "better-auth/node";
import { createAuth } from "./src/lib/auth.js";
import { connectDatabase } from "./src/config/db.js";
import { createUserRoutes } from "./src/routes/user.route.js";
import { createTeacherApplicationRoutes } from "./src/routes/teacher-application.route.js";
import { createTeacherProfileRoutes } from "./src/routes/teacher-profile.route.js";
import { createCategoryRoutes } from "./src/routes/category.route.js";
import { createCourseRoutes } from "./src/routes/course.route.js";
import { createSectionRoutes } from "./src/routes/section.route.js";
import { createLessonRoutes } from "./src/routes/lesson.route.js";
import { createOrderRoutes } from "./src/routes/order.route.js";
import { createPaymentRoutes } from "./src/routes/payment.route.js";
import paymentWebhookRouter from "./src/routes/payment.webhook.route.js";
import { createEnrollmentRoutes } from "./src/routes/enrollment.route.js";
import { createLessonProgressRoutes } from "./src/routes/lesson-progress.route.js";
import { createReviewRoutes } from "./src/routes/review.route.js";
import { createWishlistRoutes } from "./src/routes/wishlist.route.js";
import { createDashboardRoutes } from "./src/routes/dashboard.route.js";
import { createAdminUserRoutes } from "./src/routes/admin-user.route.js";

const startServer = async (): Promise<void> => {
  // 1. Connect MongoDB
  await connectDatabase();

  // 2. Initialize Better Auth after database connection
  const auth = createAuth();

  // 3. Create Express application
  const app = express();
  app.set("trust proxy", 1);

  // 4. Security headers
  app.use(helmet());

  // 5. CORS
  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
    }),
  );

  // 6. Request logging
  app.use(morgan("dev"));

  // 7. Better Auth routes (before body parsers)
  app.all("/api/auth/*splat", toNodeHandler(auth));

// Stripe webhook BEFORE JSON parser
app.use("/api/v1/payments", paymentWebhookRouter);

  // 8. Body parsing
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // 9. API versioning
  const apiRouter = express.Router();
  app.use("/api/v1", apiRouter);
  apiRouter.use("/users", createUserRoutes(auth));
  apiRouter.use("/teacher-applications", createTeacherApplicationRoutes(auth));
  apiRouter.use("/teacher-profiles", createTeacherProfileRoutes(auth));
  apiRouter.use("/categories", createCategoryRoutes(auth));
  apiRouter.use("/courses", createCourseRoutes(auth));
  apiRouter.use("/sections", createSectionRoutes(auth));
  apiRouter.use("/lessons", createLessonRoutes(auth));
  apiRouter.use("/orders", createOrderRoutes(auth));
  apiRouter.use("/payments", createPaymentRoutes(auth));
  apiRouter.use("/enrollments", createEnrollmentRoutes(auth))
  apiRouter.use("/lesson-progress", createLessonProgressRoutes(auth));
  apiRouter.use("/reviews", createReviewRoutes(auth));
  apiRouter.use("/wishlists", createWishlistRoutes(auth));
  apiRouter.use("/dashboard", createDashboardRoutes(auth));
  apiRouter.use("/admin/users", createAdminUserRoutes(auth));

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
