const { body, validationResult } = require("express-validator");

const courseValidation = [
  body("title").trim().notEmpty().withMessage("course title is required"),

  body("description")
    .trim()
    .notEmpty()
    .withMessage("course description requried"),

  body("price")
    .notEmpty()
    .withMessage("course price is required")
    .isFloat({ min: 0 })
    .withMessage("course price must greater then 0 "),

  body("category").trim().notEmpty().withMessage("course catgory is requried"),
  body("lessons")
    .isArray({ min: 1 })
    .withMessage("At least one lesson is required"),

  body("lessons.*.title")
    .trim()
    .notEmpty()
    .withMessage("Lesson title is required"),

  body("lessons.*.description")
    .trim()
    .notEmpty()
    .withMessage("Lesson description is required"),

  body("lessons.*.videoUrl")
    .isURL()
    .withMessage("A valid lesson video URL is required"),
];
const updateCourseValidation = [
  body("title")
    .optional()
    .trim()
    .isLength({ min: 3 })
    .withMessage("Course title must be at least 3 characters"),

  body("description")
    .optional()
    .trim()
    .isLength({ min: 10 })
    .withMessage("Course description must be at least 10 characters"),

  body("price")
    .optional()
    .isFloat({ min: 0 })
    .withMessage("Course price must be greater than or equal to 0"),

  body("category")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Course category is required"),
  body("lessons")
    .optional()
    .isArray({ min: 1 })
    .withMessage("At least one lesson is required"),

  body("lessons.*.title")
    .if(body("lessons").exists())
    .trim()
    .notEmpty()
    .withMessage("Lesson title is required"),

  body("lessons.*.description")
    .if(body("lessons").exists())
    .trim()
    .notEmpty()
    .withMessage("Lesson description is required"),

  body("lessons.*.videoUrl")
    .if(body("lessons").exists())
    .isURL()
    .withMessage("A valid lesson video URL is required"),

  body().custom((value) => {
    if (Object.keys(value).length === 0) {
      throw new Error("At least one field is required to update course");
    }
    return true;
  }),
];
const validateRequest = async (req, res, next) => {
  const error = validationResult(req);
  if (!error.isEmpty()) {
    return res.status(400).send({
      success: false,
      error: error.array(),
    });
  }
  next();
};
module.exports = { courseValidation, validateRequest, updateCourseValidation };
