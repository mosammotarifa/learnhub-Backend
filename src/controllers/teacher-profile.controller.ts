import type { RequestHandler } from "express";
import { type Db, type Filter, MongoServerError, ObjectId } from "mongodb";
import { getDatabase } from "../config/db.js";
import { AppError } from "../utils/app-error.js";
import { sendResponse } from "../utils/api-response.js";
import { parseObjectId } from "../utils/object-id.js";
import { escapeRegex } from "../utils/regex.js";
import { buildPaginationMeta } from "../utils/pagination.js";
import type { Course } from "../types/course.type.js";
import type {
  TeacherProfile,
  TeacherSocialLinks,
} from "../types/teacher-profile.type.js";
import {
  createTeacherProfileSchema,
  reviewTeacherProfileSchema,
  teacherProfileQuerySchema,
  updateTeacherProfileSchema,
} from "../validations/teacher-profile.validation.js";

interface TeacherUserSummary {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: string;
  status: string;
  teacherApprovalStatus: string;
}

const DEFAULT_SOCIAL_LINKS: TeacherSocialLinks = {
  website: null,
  linkedin: null,
  github: null,
  youtube: null,
};

const mergeSocialLinks = (
  base: TeacherSocialLinks,
  updates?: Partial<TeacherSocialLinks>,
): TeacherSocialLinks => {
  if (!updates) {
    return base;
  }

  return {
    website: updates.website !== undefined ? updates.website : base.website,
    linkedin: updates.linkedin !== undefined ? updates.linkedin : base.linkedin,
    github: updates.github !== undefined ? updates.github : base.github,
    youtube: updates.youtube !== undefined ? updates.youtube : base.youtube,
  };
};

const buildIdentifierFilter = (identifier: unknown): Filter<TeacherProfile> => {
  if (typeof identifier !== "string" || identifier.trim() === "") {
    throw new AppError("Invalid teacher profile identifier", 400);
  }

  const trimmed = identifier.trim();

  if (ObjectId.isValid(trimmed)) {
    return {
      $or: [{ _id: new ObjectId(trimmed) }, { userId: trimmed }],
    };
  }

  return { userId: trimmed };
};

const loadTeacherUsersMap = async (
  database: Db,
  userIds: string[],
): Promise<Map<string, TeacherUserSummary>> => {
  const uniqueIds = [...new Set(userIds)];
  if (uniqueIds.length === 0) {
    return new Map();
  }

  const objectIds = uniqueIds
    .filter((id) => ObjectId.isValid(id))
    .map((id) => new ObjectId(id));

  const docs = await database
    .collection("user")
    .find(
      {
        $or: [
          ...(objectIds.length > 0 ? [{ _id: { $in: objectIds } }] : []),
          { id: { $in: uniqueIds } },
        ],
      },
      {
        projection: {
          name: 1,
          email: 1,
          image: 1,
          role: 1,
          status: 1,
          teacherApprovalStatus: 1,
          id: 1,
        },
      },
    )
    .toArray();

  const userMap = new Map<string, TeacherUserSummary>();

  for (const doc of docs) {
    const id =
      typeof doc.id === "string" ? doc.id : doc._id.toHexString();
    userMap.set(id, {
      id,
      name: typeof doc.name === "string" ? doc.name : "",
      email: typeof doc.email === "string" ? doc.email : "",
      image: typeof doc.image === "string" ? doc.image : null,
      role: typeof doc.role === "string" ? doc.role : "",
      status: typeof doc.status === "string" ? doc.status : "",
      teacherApprovalStatus:
        typeof doc.teacherApprovalStatus === "string"
          ? doc.teacherApprovalStatus
          : "",
    });
  }

  return userMap;
};

export const createTeacherProfileController = (): {
  createMyProfile: RequestHandler;
  getMyProfile: RequestHandler;
  updateMyProfile: RequestHandler;
  submitMyProfile: RequestHandler;
  getApprovedProfiles: RequestHandler;
  getApprovedProfileById: RequestHandler;
  getAllProfilesAdmin: RequestHandler;
  getProfileByIdAdmin: RequestHandler;
  reviewProfile: RequestHandler;
} => {
  const createMyProfile: RequestHandler = async (req, res, next) => {
    try {
      const validation = createTeacherProfileSchema.safeParse(req.body);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validation.error.issues,
        });
        return;
      }

      const database = getDatabase();
      const profiles = database.collection<TeacherProfile>("teacherProfiles");
      const teacherId = req.user!.id;

      const existing = await profiles.findOne({ userId: teacherId });
      if (existing) {
        throw new AppError("Teacher profile already exists", 409);
      }

      const now = new Date();
      const { socialLinks, ...rest } = validation.data;

      const profile: TeacherProfile = {
        _id: new ObjectId(),
        userId: teacherId,
        ...rest,
        socialLinks: mergeSocialLinks(DEFAULT_SOCIAL_LINKS, socialLinks),
        status: "draft",
        rejectionReason: null,
        reviewedBy: null,
        reviewedAt: null,
        createdAt: now,
        updatedAt: now,
      };

      try {
        await profiles.insertOne(profile);
      } catch (error) {
        if (error instanceof MongoServerError && error.code === 11000) {
          throw new AppError("Teacher profile already exists", 409);
        }
        throw error;
      }

      sendResponse(res, 201, "Teacher profile created successfully", profile);
    } catch (error) {
      next(error);
    }
  };

  const getMyProfile: RequestHandler = async (req, res, next) => {
    try {
      const database = getDatabase();
      const profile = await database
        .collection<TeacherProfile>("teacherProfiles")
        .findOne({ userId: req.user!.id });

      if (!profile) {
        throw new AppError("Teacher profile not found", 404);
      }

      sendResponse(res, 200, "Teacher profile retrieved successfully", profile);
    } catch (error) {
      next(error);
    }
  };

  const updateMyProfile: RequestHandler = async (req, res, next) => {
    try {
      const validation = updateTeacherProfileSchema.safeParse(req.body);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validation.error.issues,
        });
        return;
      }

      const database = getDatabase();
      const profiles = database.collection<TeacherProfile>("teacherProfiles");
      const existing = await profiles.findOne({ userId: req.user!.id });

      if (!existing) {
        throw new AppError("Teacher profile not found", 404);
      }

      if (existing.status === "pending") {
        throw new AppError(
          "Cannot update profile while it is pending admin review",
          400,
        );
      }

      const { socialLinks, ...rest } = validation.data;
      const now = new Date();
      const needsReapproval = existing.status === "approved";

      const updatedProfile = await profiles.findOneAndUpdate(
        { _id: existing._id, userId: req.user!.id },
        {
          $set: {
            ...rest,
            ...(socialLinks
              ? { socialLinks: mergeSocialLinks(existing.socialLinks, socialLinks) }
              : {}),
            ...(needsReapproval
              ? {
                  status: "draft",
                  rejectionReason: null,
                  reviewedBy: null,
                  reviewedAt: null,
                }
              : {}),
            updatedAt: now,
          },
        },
        { returnDocument: "after" },
      );

      sendResponse(
        res,
        200,
        needsReapproval
          ? "Teacher profile updated; please submit again for admin approval"
          : "Teacher profile updated successfully",
        updatedProfile,
      );
    } catch (error) {
      next(error);
    }
  };

  const submitMyProfile: RequestHandler = async (req, res, next) => {
    try {
      const database = getDatabase();
      const profiles = database.collection<TeacherProfile>("teacherProfiles");
      const profile = await profiles.findOne({ userId: req.user!.id });

      if (!profile) {
        throw new AppError("Teacher profile not found", 404);
      }

      if (!["draft", "rejected"].includes(profile.status)) {
        throw new AppError(
          "Only draft or rejected teacher profiles can be submitted for approval",
          400,
        );
      }

      const updatedProfile = await profiles.findOneAndUpdate(
        { _id: profile._id, status: profile.status },
        {
          $set: {
            status: "pending",
            rejectionReason: null,
            reviewedBy: null,
            reviewedAt: null,
            updatedAt: new Date(),
          },
        },
        { returnDocument: "after" },
      );

      if (!updatedProfile) {
        throw new AppError("Teacher profile could not be submitted", 409);
      }

      sendResponse(
        res,
        200,
        "Teacher profile submitted for admin approval",
        updatedProfile,
      );
    } catch (error) {
      next(error);
    }
  };

  const getApprovedProfiles: RequestHandler = async (req, res, next) => {
    try {
      const validation = teacherProfileQuerySchema.safeParse(req.query);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Invalid query parameters",
          errors: validation.error.issues,
        });
        return;
      }

      const { page, limit, search } = validation.data;
      const database = getDatabase();

      const activeTeachers = await database
        .collection("user")
        .find(
          {
            role: "teacher",
            status: "active",
            teacherApprovalStatus: "approved",
          },
          { projection: { name: 1, image: 1, id: 1 } },
        )
        .toArray();

      const activeTeacherIds = activeTeachers.map((doc) =>
        typeof doc.id === "string" ? doc.id : doc._id.toHexString(),
      );

      if (activeTeacherIds.length === 0) {
        sendResponse(res, 200, "Teacher profiles retrieved successfully", {
          profiles: [],
          pagination: buildPaginationMeta(0, page, limit),
        });
        return;
      }

      const filter: Filter<TeacherProfile> = {
        status: "approved",
        userId: { $in: activeTeacherIds },
      };

      if (search) {
        const safeSearch = escapeRegex(search);
        const matchingUserIds = activeTeachers
          .filter(
            (doc) =>
              typeof doc.name === "string" &&
              new RegExp(safeSearch, "i").test(doc.name),
          )
          .map((doc) =>
            typeof doc.id === "string" ? doc.id : doc._id.toHexString(),
          );

        filter.$or = [
          { headline: { $regex: safeSearch, $options: "i" } },
          { bio: { $regex: safeSearch, $options: "i" } },
          { expertise: { $regex: safeSearch, $options: "i" } },
          ...(matchingUserIds.length > 0
            ? [{ userId: { $in: matchingUserIds } }]
            : []),
        ];
      }

      const profilesCollection =
        database.collection<TeacherProfile>("teacherProfiles");

      const [profiles, total] = await Promise.all([
        profilesCollection
          .find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .toArray(),
        profilesCollection.countDocuments(filter),
      ]);

      const pageTeacherIds = profiles.map((p) => p.userId);
      const [userMap, courseCounts] = await Promise.all([
        loadTeacherUsersMap(database, pageTeacherIds),
        pageTeacherIds.length === 0
          ? []
          : database
              .collection<Course>("courses")
              .aggregate<{ _id: string; count: number }>([
                {
                  $match: {
                    teacherId: { $in: pageTeacherIds },
                    status: "published",
                    isDeleted: false,
                  },
                },
                { $group: { _id: "$teacherId", count: { $sum: 1 } } },
              ])
              .toArray(),
      ]);

      const courseCountMap = new Map(
        courseCounts.map((item) => [item._id, item.count]),
      );

      const enrichedProfiles = profiles.map((profile) => {
        const user = userMap.get(profile.userId);
        return {
          ...profile,
          teacher: user
            ? { id: user.id, name: user.name, image: user.image }
            : null,
          publishedCoursesCount: courseCountMap.get(profile.userId) ?? 0,
        };
      });

      sendResponse(res, 200, "Teacher profiles retrieved successfully", {
        profiles: enrichedProfiles,
        pagination: buildPaginationMeta(total, page, limit),
      });
    } catch (error) {
      next(error);
    }
  };

  const getApprovedProfileById: RequestHandler = async (req, res, next) => {
    try {
      const database = getDatabase();
      const filter: Filter<TeacherProfile> = {
        ...buildIdentifierFilter(req.params.identifier),
        status: "approved",
      };

      const profile = await database
        .collection<TeacherProfile>("teacherProfiles")
        .findOne(filter);

      if (!profile) {
        throw new AppError("Teacher profile not found", 404);
      }

      const userMap = await loadTeacherUsersMap(database, [profile.userId]);
      const user = userMap.get(profile.userId);

      if (
        !user ||
        user.status !== "active" ||
        user.role !== "teacher" ||
        user.teacherApprovalStatus !== "approved"
      ) {
        throw new AppError("Teacher profile not found", 404);
      }

      const courses = await database
        .collection<Course>("courses")
        .find({
          teacherId: profile.userId,
          status: "published",
          isDeleted: false,
        })
        .sort({ createdAt: -1 })
        .toArray();

      sendResponse(res, 200, "Teacher profile retrieved successfully", {
        profile,
        teacher: {
          id: user.id,
          name: user.name,
          image: user.image,
        },
        courses,
      });
    } catch (error) {
      next(error);
    }
  };

  const getAllProfilesAdmin: RequestHandler = async (req, res, next) => {
    try {
      const validation = teacherProfileQuerySchema.safeParse(req.query);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Invalid query parameters",
          errors: validation.error.issues,
        });
        return;
      }

      const { page, limit, status, search } = validation.data;
      const database = getDatabase();
      const filter: Filter<TeacherProfile> = {
        ...(status ? { status } : {}),
      };

      if (search) {
        const safeSearch = escapeRegex(search);
        const matchingUsers = await database
          .collection("user")
          .find(
            {
              $or: [
                { name: { $regex: safeSearch, $options: "i" } },
                { email: { $regex: safeSearch, $options: "i" } },
              ],
            },
            { projection: { id: 1 } },
          )
          .toArray();

        const matchingUserIds = matchingUsers.map((doc) =>
          typeof doc.id === "string" ? doc.id : doc._id.toHexString(),
        );

        filter.$or = [
          { headline: { $regex: safeSearch, $options: "i" } },
          { bio: { $regex: safeSearch, $options: "i" } },
          { expertise: { $regex: safeSearch, $options: "i" } },
          ...(matchingUserIds.length > 0
            ? [{ userId: { $in: matchingUserIds } }]
            : []),
        ];
      }

      const profilesCollection =
        database.collection<TeacherProfile>("teacherProfiles");

      const [profiles, total] = await Promise.all([
        profilesCollection
          .find(filter)
          .sort({ updatedAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .toArray(),
        profilesCollection.countDocuments(filter),
      ]);

      const userMap = await loadTeacherUsersMap(
        database,
        profiles.map((p) => p.userId),
      );

      const enrichedProfiles = profiles.map((profile) => {
        const user = userMap.get(profile.userId);
        return {
          ...profile,
          teacher: user
            ? {
                id: user.id,
                name: user.name,
                email: user.email,
                image: user.image,
                accountStatus: user.status,
                teacherApprovalStatus: user.teacherApprovalStatus,
              }
            : null,
        };
      });

      sendResponse(res, 200, "Teacher profiles retrieved successfully", {
        profiles: enrichedProfiles,
        pagination: buildPaginationMeta(total, page, limit),
      });
    } catch (error) {
      next(error);
    }
  };

  const getProfileByIdAdmin: RequestHandler = async (req, res, next) => {
    try {
      const database = getDatabase();
      const profile = await database
        .collection<TeacherProfile>("teacherProfiles")
        .findOne(buildIdentifierFilter(req.params.identifier));

      if (!profile) {
        throw new AppError("Teacher profile not found", 404);
      }

      const userMap = await loadTeacherUsersMap(database, [profile.userId]);
      const user = userMap.get(profile.userId) ?? null;

      sendResponse(res, 200, "Teacher profile retrieved successfully", {
        profile,
        teacher: user,
      });
    } catch (error) {
      next(error);
    }
  };

  const reviewProfile: RequestHandler = async (req, res, next) => {
    try {
      const validation = reviewTeacherProfileSchema.safeParse(req.body);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: validation.error.issues,
        });
        return;
      }

      const profileId = parseObjectId(req.params.profileId, "profile ID");
      const database = getDatabase();
      const profiles = database.collection<TeacherProfile>("teacherProfiles");

      const profile = await profiles.findOne({
        _id: profileId,
        status: "pending",
      });

      if (!profile) {
        throw new AppError("Pending teacher profile not found", 404);
      }

      if (profile.userId === req.user!.id) {
        throw new AppError("You cannot review your own teacher profile", 403);
      }

      const userMap = await loadTeacherUsersMap(database, [profile.userId]);
      const teacherUser = userMap.get(profile.userId);

      if (!teacherUser) {
        throw new AppError("Teacher user account not found", 404);
      }

      if (teacherUser.status !== "active") {
        throw new AppError(
          "Cannot review profile for a suspended or inactive user",
          400,
        );
      }

      if (
        teacherUser.role !== "teacher" ||
        teacherUser.teacherApprovalStatus !== "approved"
      ) {
        throw new AppError(
          "User must be an approved teacher before profile review",
          409,
        );
      }

      const now = new Date();
      const { status } = validation.data;
      const rejectionReason =
        status === "rejected" ? validation.data.rejectionReason : null;

      const updatedProfile = await profiles.findOneAndUpdate(
        { _id: profile._id, status: "pending" },
        {
          $set: {
            status,
            rejectionReason,
            reviewedBy: req.user!.id,
            reviewedAt: now,
            updatedAt: now,
          },
        },
        { returnDocument: "after" },
      );

      if (!updatedProfile) {
        throw new AppError("Teacher profile has already been reviewed", 409);
      }

      sendResponse(
        res,
        200,
        `Teacher profile ${status} successfully`,
        updatedProfile,
      );
    } catch (error) {
      next(error);
    }
  };

  return {
    createMyProfile,
    getMyProfile,
    updateMyProfile,
    submitMyProfile,
    getApprovedProfiles,
    getApprovedProfileById,
    getAllProfilesAdmin,
    getProfileByIdAdmin,
    reviewProfile,
  };
};
