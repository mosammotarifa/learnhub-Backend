import { MongoClient, type Db } from "mongodb";
import { env } from "./env.js";
import process from "node:process";

const client = new MongoClient(env.MONGODB_URI);

let database: Db | undefined;
const createDatabaseIndexes = async (): Promise<void> => {
  if (!database) {
    throw new Error("Database is not connected");
  }

  await Promise.all([
    // Unique course slugs
    database.collection("courses").createIndex({ slug: 1 }, { unique: true }),

    // Unique category slugs
    database
      .collection("categories")
      .createIndex({ slug: 1 }, { unique: true }),

    // One enrollment per student per course
    database
      .collection("enrollments")
      .createIndex({ studentId: 1, courseId: 1 }, { unique: true }),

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

    // Query indexes for courses, sections, lessons, orders, and enrollments
    database
      .collection("courses")
      .createIndex({ status: 1, categoryId: 1, isDeleted: 1 }),
    database.collection("courses").createIndex({ teacherId: 1, isDeleted: 1 }),
    database
      .collection("sections")
      .createIndex({ courseId: 1, isDeleted: 1, order: 1 }),
    database
      .collection("lessons")
      .createIndex({ courseId: 1, sectionId: 1, isDeleted: 1, order: 1 }),
    database.collection("orders").createIndex({ studentId: 1, createdAt: -1 }),
    database.collection("enrollments").createIndex({ studentId: 1, status: 1 }),
    // Published course listing
    database.collection("courses").createIndex({
      status: 1,
      isDeleted: 1,
      createdAt: -1,
    }),

    // Course price filtering
    database.collection("courses").createIndex({
      price: 1,
      status: 1,
      isDeleted: 1,
    }),

    // Payment history
    database.collection("payments").createIndex({
      studentId: 1,
      createdAt: -1,
    }),

    // Review listing
    database.collection("reviews").createIndex({
      courseId: 1,
      isDeleted: 1,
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

export const closeDatabase = async (): Promise<void> => {
  await client.close();
  database = undefined;
  console.log("MongoDB connection closed");
};
