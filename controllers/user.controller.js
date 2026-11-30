const AppError = require("../utils/AppError");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { ObjectId } = require("mongodb");
const registerUser = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const userCollection = db.collection("users");
    const { name, email, password } = req.body;
    const exitingUser = await userCollection.findOne({ email });
    if (exitingUser) {
      throw new AppError("Email already registered", 409);
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const userData = {
      name,
      email,
      password: hashedPassword,
      role:  "student",
    };
    const result = await userCollection.insertOne(userData);
    res.status(201).send({
      success: true,
      message: "user registered successfully",
      data: {
        _id: result.insertedId,
        name,
        email,
        role: "student",
      },
    });
  } catch (error) {
    next(error);
  }
};
const loginUser = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const userCollection = db.collection("users");
    const { email, password } = req.body;
    const user = await userCollection.findOne({ email });
    if (!user) {
      throw new AppError("invalid email or password", 401);
    }
    const idPasswordValid = await bcrypt.compare(password, user.password);
    if (!idPasswordValid) {
      throw new AppError("invalied email or password", 401);
    }
    const token = jwt.sign(
      { userId: user._id.toString(), role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "1d" },
    );
    res.status(200).send({
      success: true,
      message: "login successfull",
      data: {
        token,
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};
const getUserProfile = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const userCollection = db.collection("users");
    const user = await userCollection.findOne(
      { _id: new ObjectId(req.user.userId) },
      { projection: { password: 0 } },
    );
    if (!user) {
      throw new AppError("user not found", 404);
    }
    res.status(200).send({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};
const updateUserProfile = async (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const userCollection = db.collection("users");
    const { name } = req.body;
    if (!name || !name.trim()) {
      throw new AppError("nmae is required", 400);
    }
    const result = await userCollection.updateOne(
      { _id: new ObjectId(req.user.userId) },
      { $set: { name: name.trim() } },
    );
    if (result.matchedCount === 0) {
      throw new AppError("user not found", 404);
    }
    res.status(200).send({
      success: true,
      message: "profile updated successfully",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { registerUser, loginUser, getUserProfile, updateUserProfile };
