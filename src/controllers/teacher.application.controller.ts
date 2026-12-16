import type { RequestHandler } from "express";
import { MongoServerError } from "mongodb";
import {
  createTeacherApplicationSchema,
  reviewTeacherApplicationSchema,
  teacherApplicationQuerySchema,
} from "../validations/teacher-application.validation.js";
import { AppError } from "../utils/app-error.js";
import { getDatabase } from "../config/db.js";
import { TeacherApplication } from "../types/teacher.application.type.js";
import { sendResponse } from "../utils/api-response.js";
import { parseObjectId } from "../utils/object-id.js";
import { buildPaginationMeta } from "../utils/pagination.js";

export const createTeacherApplicationController = (): {
  submitApplication: RequestHandler;
  getApplications: RequestHandler;
  reviewApplication: RequestHandler;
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

      const userObjectId = parseObjectId(req.user.id, "user ID");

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

      try {
        await applicationCollection.insertOne(application as TeacherApplication);
      } catch (insertError) {
        if (insertError instanceof MongoServerError && insertError.code === 11000) {
          throw new AppError("You already have a pending application", 409);
        }
        throw insertError;
      }

      await database.collection("user").updateOne(
        { _id: userObjectId },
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

  const getApplications: RequestHandler = async (req, res, next) => {
    try {
      const validation = teacherApplicationQuerySchema.safeParse(req.query);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validation.error.issues,
        });
        return;
      }

      const { page, limit, status } = validation.data;
      const database = getDatabase();
      const filter = status ? { status } : {};

      const [applications, total] = await Promise.all([
        database
          .collection<TeacherApplication>("teacherApplications")
          .find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .toArray(),
        database
          .collection<TeacherApplication>("teacherApplications")
          .countDocuments(filter),
      ]);

      sendResponse(
        res,
        200,
        "Teacher applications retrieved successfully",
        {
          applications,
          pagination: buildPaginationMeta(total, page, limit),
        },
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

    const applicationObjectId = parseObjectId(
      req.params.applicationId,
      "application ID",
    );

    const database = getDatabase();
    const applications = database.collection<TeacherApplication>(
      "teacherApplications",
    );

    const application = await applications.findOne({
      _id: applicationObjectId,
      status: "pending",
    });

    if (!application) {
      throw new AppError("Pending application not found", 404);
    }

    if (application.userId === req.user!.id) {
      throw new AppError("You cannot review your own application", 403);
    }

    const applicantObjectId = parseObjectId(application.userId, "user ID");
    const applicant = await database
      .collection("user")
      .findOne(
        { _id: applicantObjectId },
        { projection: { role: 1, status: 1 } },
      );

    if (!applicant) {
      throw new AppError("Applicant user not found", 404);
    }

    if (applicant.status !== "active") {
      throw new AppError(
        "Cannot review application for a suspended or inactive user",
        400,
      );
    }

    if (applicant.role !== "student") {
      throw new AppError(
        "Only student accounts can be reviewed for teacher approval",
        409,
      );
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

    await database.collection("user").updateOne(
      { _id: applicantObjectId },
      {
        $set: {
          ...(status === "approved" ? { role: "teacher" } : {}),
          teacherApprovalStatus: status,
          updatedAt: now,
        },
      },
    );

    sendResponse(res, 200, `Teacher application ${status} successfully`, {
      applicationId: applicationObjectId.toHexString(),
      status,
    });
  } catch (error) {
    next(error);
  }
};

  return { submitApplication, getApplications, reviewApplication };
};
