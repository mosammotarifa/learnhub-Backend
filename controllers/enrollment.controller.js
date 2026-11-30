const { ObjectId } = require("mongodb");
const AppError = require("../utils/AppError");

const enrollCourse = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const enrollmentCollection = db.collection("enrollments");
    const courseCollection = db.collection("courses");
    const { courseId } = req.body;
    //validate course Id
    if (!ObjectId.isValid(courseId)) {
      throw new AppError("INvalid course ID", 400);
    }
    //check whether course exists
    const course = await courseCollection.findOne({
      _id: new ObjectId(courseId),
    });
    if (!course) {
      throw new AppError("course not found", 404);
    }
    //check duplicate enrollment
    const existingEnrollment = await enrollmentCollection.findOne({
      userId: req.user.userId,
      courseId: new ObjectId(courseId),
    });
    if (existingEnrollment) {
      throw new AppError("Already enrolled in this course", 409);
    }
    //create enrollment
    const enrollmentData = {
      userId: req.user.userId,
      courseId: new ObjectId(courseId),
      enrolledAt: new Date(),
      status: "active",
    };
    const result = await enrollmentCollection.insertOne(enrollmentData);
    res.status(201).send({
      success: true,
      message: "course enrolled succeddfully",
      data: {
        _id: result.insertedId,
        ...enrollmentData,
      },
    });
  } catch (error) {
    next(error);
  }
};
const cancelEnrollment = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const enrollmentCollection = db.collection("enrollments");
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      throw new AppError("Invalid enrollment ID", 400);
    }
    const enrollment = await enrollmentCollection.findOne({
      _id: new ObjectId(id),
    });
    if (!enrollment) {
      throw new AppError("Enrollment not found", 404);
    }
    if (enrollment.userId !== req.user.userId && req.user.role !== "admin") {
      throw new AppError("You are not allowed to cancel this enrollment", 403);
    }
    if (enrollment.status === "cancelled") {
      throw new AppError("Enrollment is already cancelled", 400);
    }
    await enrollmentCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { status: "cancelled" } },
    );
    res.status(200).send({
      success: true,
      message: "Enrollment cancelled successfully",
    });
  } catch (error) {
    next(error);
  }
};
const getMyEnrollments = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const enrollmentCollection = db.collection("enrollments");
    //pagination
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
    const skip = (page - 1) * limit;
    //Find Ligged-in student's enrollments
    const filter = { userId: req.user.userId };
    const { courseId, startDate, endDate, status } = req.query;
    if (courseId) {
      if (!ObjectId.isValid(courseId)) {
        throw new AppError("Invalid course ID", 400);
      }
      filter.courseId = new ObjectId(courseId);
    }
    if (startDate) {
      const date = new Date(startDate);
      if (isNaN(date.getTime())) {
        throw new AppError("Invalid start date ", 400);
      }
    }
    if (endDate) {
      const date = new Date(endDate);
      if (isNaN(date.getTime())) {
        throw new AppError("Invalied end date", 400);
      }
    }
    if (startDate || endDate) {
      filter.enrolledAt = {};
      if (startDate) {
        filter.enrolledAt.$gte = new Date(startDate);
      }
      if (endDate) {
        const date = new Date(endDate);
        date.setDate(date.getDate() + 1);
        filter.enrolledAt.$lt = date;
      }
    }
    if (startDate && endDate) {
      if (new Date(startDate) > new Date(endDate)) {
        throw new AppError("start date cannot be greater than  end date", 400);
      }
    }
    if (status) {
      if (!["active", "cancelled"].includes(status)) {
        throw new AppError("Invalid enrollment status", 400);
      }
      filter.status = status;
    }
    const totalEnrollments = await enrollmentCollection.countDocuments(filter);
    const enrollments = await enrollmentCollection
      .aggregate([
        { $match: filter },
        { $sort: { enrolledAt: -1 } },
        { $skip: skip },
        { $limit: limit },
        {
          $lookup: {
            from: "courses",
            localField: "courseId",
            foreignField: "_id",
            as: "course",
          },
        },
        {
          $unwind: {
            path: "$course",
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $project: {
            userId: 1,
            courseId: 1,
            enrolledAt: 1,
            status: 1,
            course: {
              title: "$course.title",
              category: "$course.category",
              price: "$course.price",
            },
          },
        },
      ])
      .toArray();

    res.status(200).send({
      success: true,
      currentPage: page,
      totalPages: Math.ceil(totalEnrollments / limit),
      totalEnrollments,
      data: enrollments,
    });
  } catch (error) {
    next(error);
  }
};
const getEnrollmentById = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const enrollmentCollection = db.collection("enrollments");
    const id = req.params.id;
    if (!ObjectId.isValid(id)) {
      throw new AppError("Invalid enrollment ID", 400);
    }
    const query = {
      _id: new ObjectId(id),
    };
    if (req.user.role !== "admin") {
      query.userId = req.user.userId;
    }
    const enrollments = await enrollmentCollection
      .aggregate([
        { $match: query },
        {
          $lookup: {
            from: "courses",
            localField: "courseId",
            foreignField: "_id",
            as: "course",
          },
        },
        {
          $unwind: {
            path: "$course",
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $project: {
            userId: 1,
            courseId: 1,
            enrolledAt: 1,
            course: {
              title: "$course.title",
              category: "$course.category",
              price: "$course.price",
            },
          },
        },
      ])
      .toArray();

    const enrollment = enrollments[0];
    if (!enrollment) {
      throw new AppError("Enrollment notfound", 404);
    }
    res.status(200).send({
      success: true,
      data: enrollment,
    });
  } catch (error) {
    next(error);
  }
};
const getAllEnrollments = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const enrollmentCollection = db.collection("enrollments");
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
    const skip = (page - 1) * limit;
    const filter = {};
    const { studentId, courseId, startDate, endDate, status } = req.query;
    if (studentId) {
      filter.userId = studentId;
    }
    if (courseId) {
      if (!ObjectId.isValid(courseId)) {
        throw new AppError("Invalid course ID", 400);
      }

      filter.courseId = new ObjectId(courseId);
    }
    if (startDate) {
      const date = new Date(startDate);

      if (isNaN(date.getTime())) {
        throw new AppError("Invalid start date", 400);
      }
    }
    if (endDate) {
      const date = new Date(endDate);

      if (isNaN(date.getTime())) {
        throw new AppError("Invalid end date", 400);
      }
    }
    if (startDate || endDate) {
      filter.enrolledAt = {};

      if (startDate) {
        filter.enrolledAt.$gte = new Date(startDate);
      }

      if (endDate) {
        const date = new Date(endDate);
        date.setDate(date.getDate() + 1);
        filter.enrolledAt.$lt = date;
      }
    }
    if (startDate && endDate) {
      if (new Date(startDate) > new Date(endDate)) {
        throw new AppError("Start date cannot be greater than end date", 400);
      }
    }
    if (status) {
      if (!["active", "cancelled"].includes(status)) {
        throw new AppError("Invalid enrollment status", 400);
      }
      filter.status = status;
    }
    const totalEnrollments = await enrollmentCollection.countDocuments(filter);
    const enrollments = await enrollmentCollection
      .find(filter)
      .skip(skip)
      .limit(limit)
      .sort({ enrolledAt: -1 })
      .toArray();
    res.status(200).send({
      success: true,
      currentPage: page,
      totalPages: Math.ceil(totalEnrollments / limit),
      totalEnrollments,
      data: enrollments,
    });
  } catch (error) {
    next(error);
  }
};
const getEnrollmentStats = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const enrollmentCollection = db.collection("enrollments");
    const totalEnrollments = await enrollmentCollection.countDocuments();
    const activeEnrollments = await enrollmentCollection.countDocuments({
      status: "active",
    });
    const cancelledEnrollments = await enrollmentCollection.countDocuments({
      status: "cancelled",
    });
    res.status(200).send({
      success: true,
      data: {
        totalEnrollments,
        activeEnrollments,
        cancelledEnrollments,
      },
    });
  } catch (error) {
    next(error);
  }
};
const getPopularCourses = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const enrollmentCollection = db.collection("enrollments");
    const popularCourses = await enrollmentCollection
      .aggregate([
        {
          $match: { status: "active" },
        },
        {
          $group: {
            _id: "$courseId",
            totalEnrollments: { $sum: 1 },
          },
        },
        {
          $sort: { totalEnrollments: -1 },
        },
        {
          $limit: 5,
        },
      ])
      .toArray();
    res.status(200).send({
      success: true,
      data: popularCourses,
    });
  } catch (error) {
    next(error);
  }
};
module.exports = {
  enrollCourse,
  cancelEnrollment,
  getMyEnrollments,
  getEnrollmentById,
  getAllEnrollments,
  getEnrollmentStats,
  getPopularCourses,
};
