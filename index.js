require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { connectDB } = require("./config/db");
const courseRouters = require("./routes/course.routes.js");
const userRouters = require("./routes/user.routes.js");
const errorHandle = require("./middlewares/errorHandler.js");
const enrollmentRouters = require("./routes/enrollment.routes.js");
const reviewRouters = require("./routes/review.routes");
const progressRouters = require("./routes/progress.routes.js");
const app = express();
const port = process.env.PORT || 5000;

//middleware
app.use(cors());
app.use(express.json());
//routes
app.use("/api/courses", courseRouters);
app.use("/api/users", userRouters);
app.use("/api/enrollments", enrollmentRouters);
app.use("/api/reviews", reviewRouters);
app.use("/api/progress", progressRouters);

//test route
app.get("/", (req, res) => {
  res.send({ message: "Learnhub api is running!!" });
});
// app.get("/test-error", (req, res, next) => {
//   const error = new Error();
//   next(error);
// });
app.use(errorHandle);
//startover
const startOver = async () => {
  try {
    const db = await connectDB();
    app.locals.db = db;

    app.listen(port, () => {
      console.log(`Learnhub server running on port ${port}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startOver();
