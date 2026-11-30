const { ObjectId } = require("mongodb");
const AppError = require("../utils/AppError");

const getAllCourses = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const coursesCollection = db.collection("courses");
    const { search, category, sort, minPrice, maxPrice } = req.query;
    let sortOption = {};
    if (sort === "price_asc") {
      sortOption = { price: 1 };
    } else if (sort === "price_desc") {
      sortOption = { price: -1 };
    } else if (sort === "newest") {
      sortOption = { _id: -1 };
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
    const filter = {};
    if (search) {
      filter.title = { $regex: search, $options: "i" };
    }
    if (category) {
      filter.category = category;
    }
    if (minPrice || maxPrice) {
      filter.price = {};

      if (minPrice) {
        filter.price.$gte = Number(minPrice);
      }

      if (maxPrice) {
        filter.price.$lte = Number(maxPrice);
      }
    }
    const totalCourses = await coursesCollection.countDocuments(filter);
    const courses = await coursesCollection
      .find(filter)
      .sort(sortOption)
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray();
    res.status(200).send({
      success: true,
      message: "Courses retrieve successfully",
      data: courses,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(totalCourses / limit),
        totalCourses,
      },
    });
  } catch (error) {
    next(error);
  }
};
const getCourseById = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const courseCollection = db.collection("courses");
    const id = req.params.id;
    if (!ObjectId.isValid(id)) {
      throw new AppError("Invalid course Id", 400);
    }
    const course = await courseCollection.findOne({
      _id: new ObjectId(id),
    });
    if (!course) {
      throw new AppError("course not found ", 404);
    }
    res.status(200).send({
      success: true,
      message: "course retrieved successfully",
      data: course,
    });
  } catch (error) {
    next(error);
  }
};
const createCourses = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const courseCollection = db.collection("courses");
    const courseData = {
      ...req.body,
      lessons: req.body.lessons.map((lesson) => ({
        ...lesson,
        _id: new ObjectId(),
      })),
      instructorId: req.user.userId,
      createdAt: new Date(),
    };
    const result = await courseCollection.insertOne(courseData);
    res.status(201).send({
      success: true,
      message: "course created successfully  ",
      data: { _id: result.insertedId, ...courseData },
    });
  } catch (error) {
    next(error);
  }
};
const updateCourses = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const courseCollection = db.collection("courses");
    const id = req.params.id;
    if (!ObjectId.isValid(id)) {
      throw new AppError("Invalid course Id", 400);
    }
    const course = await courseCollection.findOne({ _id: new ObjectId(id) });
    if (!course) {
      throw new AppError("course not found", 404);
    }
    //instructor can update only their own courses
    if (
      req.user.role === "instructor" &&
      course.instructorId !== req.user.userId
    ) {
      throw new AppError("you can update only your onwn courses", 403);
    }
    const { instructorId, createdAt, ...data } = req.body;
    if (data.lessons) {
      data.lessons = data.lessons.map((lesson) => ({
        ...lesson,
        _id: lesson._id ? new ObjectId(lesson._id) : new ObjectId(),
      }));
    }
    const result = await courseCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: data },
    );
    // if (result.matchedCount === 0) {
    //   throw new AppError("Course not found", 404);
    // }
    res.status(200).send({
      success: true,
      message: "course updated",
      data: { modifiedCount: result.modifiedCount },
    });
  } catch (error) {
    next(error);
  }
};
const deletedCourses = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const courseCollection = db.collection("courses");
    const id = req.params.id;
    if (!ObjectId.isValid(id)) {
      throw new AppError("Invalid course Id", 400);
    }
    const course = await courseCollection.findOne({
      _id: new ObjectId(id),
    });
    if (!course) {
      throw new AppError("Course not found", 404);
    }
    //INstructor can delete only their own courses
    if (
      req.user.role === "instructor" &&
      course.instructorId !== req.user.userId
    ) {
      throw new AppError("you can delete  only your own courses", 403);
    }
    const result = await courseCollection.deleteOne({ _id: new ObjectId(id) });
    // if (result.deletedCount === 0) {
    //   throw new AppError("course notfound", 404);
    // }
    res.status(200).send({
      success: true,
      message: "Course deleted successfully",
      data: { deletedCount: result.deletedCount },
    });
  } catch (error) {
    next(error);
  }
};
const getCourseStats = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const courseCollection = db.collection("courses");
    const totalCourses = await courseCollection.countDocuments();

    const publishedCourses = await courseCollection.countDocuments({
      status: "published",
    });

    const unpublishedCourses = await courseCollection.countDocuments({
      status: "unpublished",
    });
    const coursesByCategory = await courseCollection
      .aggregate([
        {
          $group: {
            _id: "$category",
            totalCourses: { $sum: 1 },
          },
        },
        {
          $sort: { totalCourses: -1 },
        },
      ])
      .toArray();
    res.status(200).send({
      success: true,
      data: {
        totalCourses,
        publishedCourses,
        unpublishedCourses,
        coursesByCategory,
      },
    });
  } catch (error) {
    next(error);
  }
};
const getInstructorStats = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const courseCollection = db.collection("courses");
    const instructorStats = await courseCollection
      .aggregate([
        {
          $group: {
            _id: "$instructorId",
            totalCourses: { $sum: 1 },
          },
        },
        {
          $sort: { totalCourses: -1 },
        },
      ])
      .toArray();
    res.status(200).send({
      success: true,
      data: instructorStats,
    });
  } catch (error) {
    next(error);
  }
};
module.exports = {
  getAllCourses,
  getCourseById,
  createCourses,
  updateCourses,
  deletedCourses,
  getCourseStats,
  getInstructorStats,
};
