import jwt from "jsonwebtoken";
import { User } from "../schemas/user.schema.js";
import ErrorHandler from "./error.handler.js";

export const authenticateUser = async (token) => {
  if (!token) {
    throw new ErrorHandler("Authentication required", 401);
  }

  const decoded = jwt.verify(token, process.env.JWT_SECRET);

  const user = await User.findById(decoded._id);

  if (!user) {
    throw new ErrorHandler("User not found", 401);
  }

  if (user.status !== "active") {
    throw new ErrorHandler("Your account is suspended or inactive", 403);
  }

  return user;
};
