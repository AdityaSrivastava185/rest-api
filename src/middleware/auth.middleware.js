import { ApiError } from "../utils/ApiError";
import jwt from "jsonwebtoken";
import { User } from "../models/user.models.js";

export const verifyJWT = async (req, res, next) => {
  try {
    const token =
      (await req.cookie?.accessToken) ||
      req.header("Authorization")?.replace("Bearer ", "");
    if (!token) {
      throw new ApiError(401, "unauthorised request");
    }
    const tokenInfo = await jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    const user = await User.findById(tokenInfo?._id).select(
      "-password -refreshToken",
    );
    if (!user) {
      throw new ApiError(401, "Invalid access token");
    }
    req.user = user;
    next();
  } catch (error) {
    throw new ApiError(500, "something went wrong in auth.middleware.js");
  }
};
