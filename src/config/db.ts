import {
  type ClientSession,
  MongoClient,
  MongoServerError,
  type Db,
} from "mongodb";
import { env } from "./env.js";
import process from "node:process";

const client = new MongoClient(env.MONGODB_URI);

let database: Db | undefined;
const createDatabaseIndexes = async (): Promise<void> => {
  if (!database) {
    throw new Error("Database is not connected");
  }

  await Promise.all([
    // Unique course slugs (ignores legacy documents without a string slug)
    database.collection("courses").createIndex(
      { slug: 1 },
      {
        unique: true,
        partialFilterExpression: { slug: { $type: "string" } },
      },
    ),

    // Unique category slugs (ignores legacy documents without a string slug)
    database.collection("categories").createIndex(
      { slug: 1 },
      {
        unique: true,
        partialFilterExpression: { slug: { $type: "string" } },
      },
    ),

    // One enrollment per student per course (ignores legacy documents without studentId)
    database.collection("enrollments").createIndex(
      { studentId: 1, courseId: 1 },
      {
        unique: true,
        partialFilterExpression: { studentId: { $type: "string" } },
      },
    ),

    // One review per student per course
    database
      .collection("reviews")
      .createIndex({ studentId: 1, courseId: 1 }, { unique: true }),

    // One wishlist entry per student per course
    database
      .collection("wishlists")
      .createIndex({ studentId: 1, courseId: 1 }, { unique: true }),

    // One progress record per student per lesson
    database
      .collection("lessonProgress")
      .createIndex({ studentId: 1, lessonId: 1 }, { unique: true }),

    // One pending teacher application per user
    database.collection("teacherApplications").createIndex(
      { userId: 1 },
      {
        unique: true,
        partialFilterExpression: { status: "pending" },
      },
    ),

    // Admin user filtering and counts
    database
      .collection("user")
      .createIndex({ role: 1, status: 1, createdAt: -1 }),
    database.collection("user").createIndex({ status: 1, createdAt: -1 }),

    // One teacher profile per teacher user
    database
      .collection("teacherProfiles")
      .createIndex({ userId: 1 }, { unique: true }),

    // Teacher application listings and pending counts
    database
      .collection("teacherApplications")
      .createIndex({ status: 1, createdAt: -1 }),

    // Teacher profile listings by status
    database
      .collection("teacherProfiles")
      .createIndex({ status: 1, createdAt: -1 }),

    // Category listing
    database
      .collection("categories")
      .createIndex({ isDeleted: 1, status: 1, createdAt: -1 }),

    // Course listing, filtering, and ESR-ordered sorting
    database.collection("courses").createIndex({
      status: 1,
      isDeleted: 1,
      createdAt: -1,
    }),
    database.collection("courses").createIndex({
      status: 1,
      isDeleted: 1,
      categoryId: 1,
      createdAt: -1,
    }),
    database.collection("courses").createIndex({
      status: 1,
      isDeleted: 1,
      price: 1,
    }),
    database.collection("courses").createIndex({
      teacherId: 1,
      isDeleted: 1,
      status: 1,
      createdAt: -1,
    }),
    database.collection("courses").createIndex({
      isDeleted: 1,
      createdAt: -1,
    }),

    // Sections & lessons curriculum lookups
    database
      .collection("sections")
      .createIndex({ courseId: 1, isDeleted: 1, order: 1 }),
    database
      .collection("lessons")
      .createIndex({ courseId: 1, sectionId: 1, isDeleted: 1, order: 1 }),

    // Orders listing and revenue aggregation
    database
      .collection("orders")
      .createIndex({ studentId: 1, status: 1, createdAt: -1 }),
    database.collection("orders").createIndex({ status: 1, createdAt: -1 }),

    // Enrollments lookup by student or course
    database
      .collection("enrollments")
      .createIndex({ studentId: 1, status: 1, enrolledAt: -1 }),
    database.collection("enrollments").createIndex({ courseId: 1, status: 1 }),

    // Payment history & admin payment queries
    database.collection("payments").createIndex({
      studentId: 1,
      status: 1,
      createdAt: -1,
    }),
    database.collection("payments").createIndex({
      status: 1,
      createdAt: -1,
    }),

    // Review listing (date & rating sorts)
    database.collection("reviews").createIndex({
      courseId: 1,
      isDeleted: 1,
      createdAt: -1,
    }),
    database.collection("reviews").createIndex({
      courseId: 1,
      isDeleted: 1,
      rating: -1,
      createdAt: -1,
    }),

    // Wishlist listing
    database.collection("wishlists").createIndex({
      studentId: 1,
      createdAt: -1,
    }),

    // Lesson progress lookup
    database.collection("lessonProgress").createIndex({
      studentId: 1,
      courseId: 1,
      isCompleted: 1,
    }),
    // Unique non-null Stripe Checkout session IDs
    database.collection("payments").createIndex(
      { stripeCheckoutSessionId: 1 },
      {
        unique: true,
        partialFilterExpression: {
          stripeCheckoutSessionId: { $type: "string" },
        },
      },
    ),

    // Idempotent Stripe webhook event tracking
    database
      .collection("stripeEvents")
      .createIndex({ eventId: 1 }, { unique: true }),

    // At most one pending order/payment per student per course
    database.collection("orders").createIndex(
      { studentId: 1, courseId: 1 },
      {
        unique: true,
        partialFilterExpression: { status: "pending" },
      },
    ),
    database.collection("payments").createIndex(
      { studentId: 1, courseId: 1 },
      {
        unique: true,
        partialFilterExpression: { status: "pending" },
      },
    ),
  ]);

  console.log("MongoDB indexes created successfully");
};
export const connectDatabase = async (): Promise<void> => {
  try {
    await client.connect();

    database = client.db(env.DB_NAME);

    await database.command({ ping: 1 });

    await createDatabaseIndexes();

    console.log("MongoDB connected successfully");
  } catch (error) {
    console.error("MongoDB connection failed:", error);
    await client.close();
    process.exit(1);
  }
};

export const getDatabase = (): Db => {
  if (!database) {
    throw new Error("Database is not connected");
  }

  return database;
};

/**
 * Executes a multi-document operation inside a MongoDB ACID transaction
 * when supported by the deployment (replica set / Atlas).
 */
export const withTransaction = async <T>(
  operation: (session?: ClientSession) => Promise<T>,
): Promise<T> => {
  const session = client.startSession();

  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await operation(session);
    });
    return result;
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 20) {
      return operation(undefined);
    }
    throw error;
  } finally {
    await session.endSession();
  }
};

export const closeDatabase = async (): Promise<void> => {
  await client.close();
  database = undefined;
  console.log("MongoDB connection closed");
};
