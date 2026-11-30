const { body } = require("express-validator");

const validateReview = [
  body("rating")
    .notEmpty()
    .withMessage("Rating is required")
    .isInt({ min: 1, max: 5 })
    .withMessage("Rating must be between 1 and 5"),
    body("comment")
  .trim()
  .notEmpty()
  .withMessage("Comment is required")
  .isLength({ min: 3 })
  .withMessage("Comment must be at least 3 characters"),
];
const checkReviewValidation = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return res.status(400).send({
      success: false,
      errors: errors.array(),
    });
  }

  next();
};
module.exports = {
  validateReview,
  checkReviewValidation,
};