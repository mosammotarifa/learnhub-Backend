const { ObjectId } = require("mongodb");
const AppError = require("../utils/AppError");

const getProgress = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const progressCollection = db.collection("progress");
    const { courseId } = req.params;

    if (!ObjectId.isValid(courseId)) {
      throw new AppError("Invalid course ID", 400);
    }

    const progress = await progressCollection.findOne({
      userId: req.user.userId,
      courseId: new ObjectId(courseId),
    });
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
      throw new AppError("You must enroll in this course first", 403);
    }
    const totalLessons = course.lessons.length;

    const completedLessons = progress ? progress.completedLessons.length : 0;

    const completionPercentage =
      totalLessons === 0
        ? 0
        : Math.round((completedLessons / totalLessons) * 100);
    res.status(200).send({
      success: true,
      data: {
        courseId,
        totalLessons,
        completedLessons,
        completionPercentage,
        completedLessonIds: progress ? progress.completedLessons : [],
      },
    });
  } catch (error) {
    next(error);
  }
};
const markLessonCompleted = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const progressCollection = db.collection("progress");
    const { courseId } = req.params;
    const { lessonId } = req.body;

    if (!ObjectId.isValid(courseId)) {
      throw new AppError("Invalid course ID", 400);
    }

    if (!ObjectId.isValid(lessonId)) {
      throw new AppError("Invalid lesson ID", 400);
    }
    const courseCollection = db.collection("courses");

    const course = await courseCollection.findOne({
      _id: new ObjectId(courseId),
    });

    if (!course) {
      throw new AppError("Course not found", 404);
    }
    const lesson = course.lessons.find(
      (lesson) => lesson._id.toString() === lessonId,
    );
    if (!lesson) {
      throw new AppError("Lesson not found in this course", 404);
    }
    const enrollmentCollection = db.collection("enrollments");

    const enrollment = await enrollmentCollection.findOne({
      userId: req.user.userId,
      courseId: new ObjectId(courseId),
      status: "active",
    });

    if (!enrollment) {
      throw new AppError("You must enroll in this course first", 403);
    }

    await progressCollection.updateOne(
      {
        userId: req.user.userId,
        courseId: new ObjectId(courseId),
      },
      {
        $addToSet: {
          completedLessons: lessonId,
        },
        $set: {
          updatedAt: new Date(),
        },
        $setOnInsert: {
          createdAt: new Date(),
        },
      },
      { upsert: true },
    );
    res.status(200).send({
      success: true,
      message: "Lesson marked as completed successfully",
    });
  } catch (error) {
    next(error);
  }
};
module.exports = { getProgress, markLessonCompleted };
