import type { RequestHandler } from "express";
import { getDatabase } from "../config/db.js";
import { AppError } from "../utils/app-error.js";
import type { Enrollment } from "../types/enrollment.type.js";
import type { Wishlist } from "../types/wishlist.type.js";
import type { Review } from "../types/review.type.js";
import type { LessonProgress } from "../types/lesson-progress.type.js";
import { Course } from "../types/course.type.js";
import { TeacherApplication } from "../types/teacher.application.type.js";
import { Order } from "../types/order.type.js";
import { AdminDashboard, TeacherDashboard } from "../types/dashboard.type.js";
import { countActiveCourseLessons } from "../utils/course-lessons.js";

// Student dashboard
export const getStudentDashboard: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const database = getDatabase();
  const studentId = req.user.id;

  const [
    totalEnrollments,
    totalWishlistItems,
    totalReviews,
    enrollments,
  ] = await Promise.all([
    database.collection<Enrollment>("enrollments").countDocuments({
      studentId,
      status: "active",
    }),
    database.collection<Wishlist>("wishlists").countDocuments({
      studentId,
    }),
    database.collection<Review>("reviews").countDocuments({
      studentId,
      isDeleted: false,
    }),
    database.collection<Enrollment>("enrollments").find({
      studentId,
      status: "active",
    }).toArray(),
  ]);

  let totalCompletedCourses = 0;

  for (const enrollment of enrollments) {
    const totalLessons = await countActiveCourseLessons(
      database,
      enrollment.courseId,
    );

    if (totalLessons === 0) continue;

    const completedLessons = await database
      .collection<LessonProgress>("lessonProgress")
      .countDocuments({
        studentId,
        courseId: enrollment.courseId,
        isCompleted: true,
      });

    if (completedLessons >= totalLessons) {
      totalCompletedCourses++;
    }
  }

  res.status(200).json({
    success: true,
    message: "Student dashboard retrieved successfully",
    data: {
      totalEnrollments,
      totalCompletedCourses,
      totalWishlistItems,
      totalReviews,
    },
  });
};
// Teacher dashboard
export const getTeacherDashboard: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const database = getDatabase();
  const teacherId = req.user.id;

  const courses = await database.collection<Course>("courses")
    .find({ teacherId, isDeleted: false })
    .toArray();

  const courseIds = courses.map((course) => course._id);

  let totalStudents = 0;

  if (courseIds.length > 0) {
    const students = await database
      .collection<Enrollment>("enrollments")
      .aggregate<{ _id: string }>([
        {
          $match: {
            courseId: { $in: courseIds },
            status: "active",
          },
        },
        {
          $group: {
            _id: "$studentId",
          },
        },
      ])
      .toArray();

    totalStudents = students.length;
  }

  const data: TeacherDashboard = {
    totalCourses: courses.length,
    publishedCourses: courses.filter(
      (course) => course.status === "published",
    ).length,
    pendingCourses: courses.filter(
      (course) => course.status === "pending",
    ).length,
    rejectedCourses: courses.filter(
      (course) => course.status === "rejected",
    ).length,
    totalStudents,
  };

  res.status(200).json({
    success: true,
    message: "Teacher dashboard retrieved successfully",
    data,
  });
};
// Admin dashboard
export const getAdminDashboard: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const database = getDatabase();

  const [
    totalUsers,
    totalStudents,
    totalTeachers,
    totalCourses,
    publishedCourses,
    pendingTeacherApplications,
    pendingCourses,
    totalOrders,
    revenueResult,
  ] = await Promise.all([
    database.collection("user").countDocuments(),
    database.collection("user").countDocuments({ role: "student" }),
    database.collection("user").countDocuments({ role: "teacher" }),
    database.collection<Course>("courses").countDocuments({ isDeleted: false }),
    database.collection<Course>("courses").countDocuments({
      status: "published",
      isDeleted: false,
    }),
    database.collection<TeacherApplication>("teacherApplications")
      .countDocuments({ status: "pending" }),
    database.collection<Course>("courses").countDocuments({
      status: "pending",
      isDeleted: false,
    }),
    database.collection<Order>("orders").countDocuments(),
    database.collection<Order>("orders").aggregate<{ _id: null; total: number }>([
      { $match: { status: "completed" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]).toArray(),
  ]);

  const data: AdminDashboard = {
    totalUsers,
    totalStudents,
    totalTeachers,
    totalCourses,
    publishedCourses,
    pendingTeacherApplications,
    pendingCourses,
    totalOrders,
    totalRevenue: revenueResult[0]?.total ?? 0,
  };

  res.status(200).json({
    success: true,
    message: "Admin dashboard retrieved successfully",
    data,
  });
};