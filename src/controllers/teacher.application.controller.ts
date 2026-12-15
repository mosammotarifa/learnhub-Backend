import type { RequestHandler } from "express";
import { ObjectId } from "mongodb";
import { createTeacherApplicationSchema, reviewTeacherApplicationSchema } from "../validations/teacher-application.validation.js";
import { AppError } from "../utils/app-error.js";
import { getDatabase } from "../config/db.js";
import { TeacherApplication } from "../types/teacher.application.type.js";
import { sendResponse } from "../utils/api-response.js";

export const createTeacherApplicationController = (): {
  submitApplication: RequestHandler;
  getApplications: RequestHandler;
} => {
  const submitApplication: RequestHandler = async (req, res, next) => {
    try {
      const validation = createTeacherApplicationSchema.safeParse(req.body);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validation.error.issues,
        });
        return;
      }

      if (!req.user) {
        throw new AppError("Authentication required", 401);
      }

      if (!ObjectId.isValid(req.user.id)) {
        throw new AppError("Invalid user ID", 400);
      }

      if (req.user.role !== "student") {
        throw new AppError("Only students can apply to become teachers", 403);
      }

      if (req.user.teacherApprovalStatus === "pending") {
        throw new AppError("You already have a pending application", 409);
      }

      if (req.user.teacherApprovalStatus === "approved") {
        throw new AppError("Your teacher application is already approved", 409);
      }

      const database = getDatabase();

      const applicationCollection =
        database.collection<TeacherApplication>("teacherApplications");

      const existingApplication = await applicationCollection.findOne({
        userId: req.user.id,
        status: "pending",
      });

      if (existingApplication) {
        throw new AppError("You already have a pending application", 409);
      }

      const now = new Date();

      const application: Omit<TeacherApplication, "_id"> = {
        userId: req.user.id,
        ...validation.data,
        status: "pending",
        reviewedBy: null,
        reviewedAt: null,
        rejectionReason: null,
        createdAt: now,
        updatedAt: now,
      };

      await applicationCollection.insertOne(application as TeacherApplication);

      await database.collection("user").updateOne(
        { _id: new ObjectId(req.user.id) },
        {
          $set: {
            teacherApprovalStatus: "pending",
            updatedAt: now,
          },
        },
      );

      sendResponse(res, 201, "Teacher application submitted successfully", {
        status: "pending",
      });
    } catch (error) {
      next(error);
    }
  };

  const getApplications: RequestHandler = async (_req, res, next) => {
    try {
      const database = getDatabase();

      const applications = await database
        .collection<TeacherApplication>("teacherApplications")
        .find({})
        .sort({ createdAt: -1 })
        .toArray();

      sendResponse(
        res,
        200,
        "Teacher applications retrieved successfully",
        applications,
      );
    } catch (error) {
      next(error);
    }
  };
const reviewApplication: RequestHandler = async (req, res, next) => {
  try {
    const validation = reviewTeacherApplicationSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.issues,
      });
      return;
    }

    const { applicationId } = req.params;

    if (!ObjectId.isValid(applicationId)) {
      throw new AppError("Invalid application ID", 400);
    }

    const database = getDatabase();
    const applications = database.collection<TeacherApplication>(
      "teacherApplications",
    );

    const application = await applications.findOne({
      _id: new ObjectId(applicationId),
      status: "pending",
    });

    if (!application) {
      throw new AppError("Pending application not found", 404);
    }

    const now = new Date();
    const { status } = validation.data;

    const rejectionReason =
      status === "rejected" ? validation.data.rejectionReason : null;

    const result = await applications.updateOne(
      { _id: application._id, status: "pending" },
      {
        $set: {
          status,
          rejectionReason,
          reviewedBy: req.user!.id,
          reviewedAt: now,
          updatedAt: now,
        },
      },
    );

    if (result.modifiedCount === 0) {
      throw new AppError("Application has already been reviewed", 409);
    }

    if (status === "approved") {
      await database.collection("user").updateOne(
        { _id: application.userId },
        {
          $set: {
            role: "teacher",
            teacherApprovalStatus: "approved",
            updatedAt: now,
          },
        },
      );
    } else {
      await database.collection("user").updateOne(
        { _id: application.userId },
        {
          $set: {
            teacherApprovalStatus: "rejected",
            updatedAt: now,
          },
        },
      );
    }

    sendResponse(res, 200, `Teacher application ${status} successfully`, {
      applicationId,
      status,
    });
  } catch (error) {
    next(error);
  }
};
  return { submitApplication, getApplications, reviewApplication };
};