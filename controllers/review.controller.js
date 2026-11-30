const { ObjectId } = require("mongodb");
const AppError = require("../utils/AppError");

const createReview = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const reviewCollection = db.collection("reviews");
    const { courseId, rating, comment } = req.body;
    if (!ObjectId.isValid(courseId)) {
      throw new AppError("Invalid course ID", 400);
    }
    const courseCollection = db.collection("courses");

    const course = await courseCollection.findOne({
      _id: new ObjectId(courseId),
    });

    if (!course) {
      throw new AppError("Course not found", 404);
    }
    const enrollmentCollection = db.collection("enrollments");

    const enrollment = await enrollmentCollection.findOne({
      userId: req.user.userId,
      courseId: new ObjectId(courseId),
      status: "active",
    });

    if (!enrollment) {
      throw new AppError(
        "You must enroll in this course before reviewing",
        403,
      );
    }
    const existingReview = await reviewCollection.findOne({
      userId: req.user.userId,
      courseId: new ObjectId(courseId),
    });

    if (existingReview) {
      throw new AppError("You have already reviewed this course", 409);
    }
    const reviewData = {
      userId: req.user.userId,
      courseId: new ObjectId(courseId),
      rating,
      comment,
      createdAt: new Date(),
    };
    const result = await reviewCollection.insertOne(reviewData);
    res.status(201).send({
      success: true,
      message: "Review created successfully",
      data: {
        _id: result.insertedId,
        ...reviewData,
      },
    });
  } catch (error) {
    next(error);
  }
};
const getCourseReviews = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const reviewCollection = db.collection("reviews");
    const { courseId } = req.params;

    if (!ObjectId.isValid(courseId)) {
      throw new AppError("Invalid course ID", 400);
    }
    const reviews = await reviewCollection
      .find({ courseId: new ObjectId(courseId) })
      .sort({ createdAt: -1 })
      .toArray();
    res.status(200).send({
      success: true,
      totalReviews: reviews.length,
      data: reviews,
    });
  } catch (error) {
    next(error);
  }
};
const updateReview = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const reviewCollection = db.collection("reviews");
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      throw new AppError("Invalid review ID", 400);
    }
    const review = await reviewCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!review) {
      throw new AppError("Review not found", 404);
    }
    if (review.userId !== req.user.userId) {
      throw new AppError("You can update only your own review", 403);
    }
    const { rating, comment } = req.body;

    const result = await reviewCollection.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          rating,
          comment,
          updatedAt: new Date(),
        },
      },
    );
    res.status(200).send({
      success: true,
      message: "Review updated successfully",
      data: {
        modifiedCount: result.modifiedCount,
      },
    });
  } catch (error) {
    next(error);
  }
};
const deleteReview = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const reviewCollection = db.collection("reviews");
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      throw new AppError("Invalid review ID", 400);
    }
    const review = await reviewCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!review) {
      throw new AppError("Review not found", 404);
    }
    if (review.userId !== req.user.userId) {
      throw new AppError("You can delete only your own review", 403);
    }
    const result = await reviewCollection.deleteOne({
      _id: new ObjectId(id),
    });
    res.status(200).send({
      success: true,
      message: "Review deleted successfully",
      data: {
        deletedCount: result.deletedCount,
      },
    });
  } catch (error) {
    next(error);
  }
};
const getReviewStats = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const reviewCollection = db.collection("reviews");
    const stats = await reviewCollection
      .aggregate([
        {
          $group: {
            _id: null,
            totalReviews: { $sum: 1 },
            averageRating: { $avg: "$rating" },
          },
        },
      ])
      .toArray();
    const ratingDistribution = await reviewCollection
      .aggregate([
        {
          $group: {
            _id: "$rating",
            count: { $sum: 1 },
          },
        },
        {
          $sort: { _id: -1 },
        },
      ])
      .toArray();
    res.status(200).send({
      success: true,
      data: {
        ...(stats[0] || {
          totalReviews: 0,
          averageRating: 0,
        }),
        ratingDistribution,
      },
    });
  } catch (error) {
    next(error);
  }
};
const getCourseRatingSummary = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const reviewCollection = db.collection("reviews");
    const { courseId } = req.params;
    if (!ObjectId.isValid(courseId)) {
      throw new AppError("Invalid course ID", 400);
    }
    const summary = await reviewCollection
      .aggregate([
        {
          $match: {
            courseId: new ObjectId(courseId),
          },
        },
        {
          $group: {
            _id: "$courseId",
            totalReviews: { $sum: 1 },
            averageRating: { $avg: "$rating" },
          },
        },
      ])
      .toArray();
    res.status(200).send({
      success: true,
      data: summary[0] || {
        totalReviews: 0,
        averageRating: 0,
      },
    });
  } catch (error) {
    next(error);
  }
};
module.exports = {
  createReview,
  getCourseReviews,
  updateReview,
  deleteReview,
  getReviewStats,
  getCourseRatingSummary
};
