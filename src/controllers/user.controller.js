import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { User } from "../models/user.models.js"; // this user model can call directly to db
import { uploadOnCloudinary } from "../utils/cloudinary.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import jwt from "jsonwebtoken"

const generateAccessAndRefreshTokens = async (userId) => {
  try {
    const user = await User.findById(userId);
    const accessToken = await user.generateAccessToken();
    const refreshToken = await user.generateRefreshToken();
    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });
    return { accessToken, refreshToken };
  } catch (error) {
    throw new ApiError(500, "Error creating token from user.controller.js");
  }
};

// register user
export const registerUser = asyncHandler(async (req, res) => {
  // while looking for register user controller , analyse the number of steps first before implementation

  // 1. take the details of the user for registeration
  const { fullName, email, username, password } = req.body;
  // 2. Implement all possible validation
  if (
    [fullName, email, username, password].some((field) => field?.trim() === "")
  ) {
    throw new ApiError(400, "Please enter the details for all fields");
  }
  // 3. check if user is already registered or not
  const existingUser = await User.findOne({
    $or: [{ username }, { email }],
  });
  if (existingUser) {
    throw new ApiError(409, "user already exists");
  }
  // 4. check the user has entered avatar and cover image and then upload on cloudinary
  const avatarLocalPath = req.files?.avatar?.[0]?.path;
  const coverImageLocalPath = req.files?.coverImage?.[0]?.path;

  // // classic if else way to check wether cover image is present or not to avoid undefined value return
  // if(req.files && Array.isArray(req.files.coverImage) && req.files.coverImage.length > 0){
  //    coverImageLocalPath = req.files.coverImage[0].path
  // }

  if (!avatarLocalPath) {
    throw new ApiError(400, "Avatar is required");
  }
  if (!coverImageLocalPath) {
    throw new ApiError(400, "Cover image is required");
  }
  const avatar = await uploadOnCloudinary(avatarLocalPath);
  const coverImage = await uploadOnCloudinary(coverImageLocalPath);

  if (!avatar) {
    throw new ApiError(400, "Error while uploading avatar");
  }
  // 5. register the user / save the user in the db (create entry in db, and creating the user object. Make sure to remove the password and refresh token field from the response)
  const newUser = await User.create({
    username,
    fullName,
    avatar: avatar.url,
    coverImage: coverImage.url || "",
    email,
    password,
  });
  const createdUser = await User.findById(newUser._id).select(
    "-password -refreshToken",
  );

  // 6. check for the user creation
  if (!createdUser) {
    throw new ApiError(500, "Something went wrong while registering the user");
  }
  // 7. return response
  return res
    .status(201)
    .json(new ApiResponse(201, createdUser, "user has been registered"));
});

// login user
export const loginUser = asyncHandler(async (req, res) => {
  // 1. take the email and password from the user
  const { email, username, password } = req.body;
  // 2. check the user has entered the details for both email and password
  if (!(username || email)) {
    throw new ApiError(400, "please enter email or username");
  }
  if (!password) {
    throw new ApiError(400, "please enter the password");
  }
  // 3. find the user
  const user = await User.findOne({
    $or: [{ username }, { email }],
  });
  // 4. check the user is present
  if (!user) {
    throw new ApiError(400, "User not found");
  }
  // 5. check for the password
  const isPasswordValid = await user.isPasswordCorrect(password);
  if (!isPasswordValid) {
    throw new ApiError(401, "invalid user credentials");
  }
  // 6. access and refresh token
  const { refreshToken, accessToken } = await generateAccessAndRefreshTokens(
    user._id,
  );
  // 7. send cookies
  const loggedInUser = await User.findById(user._id).select(
    "-password -refreshToken",
  );

  const options = {
    httpOnly: true,
    secure: true,
  };

  return res
    .status(200)
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .json(
      new ApiResponse(
        200,
        {
          user: loggedInUser,
          accessToken,
          refreshToken,
        },
        "User is logged in",
      ),
    );
});

// logout user
export const logoutUser = asyncHandler(async (req, res) => {
  //1. clear the refresh token
  await User.findByIdAndUpdate(
    req.user._id,
    {
      $set: {
        refreshToken: undefined,
      },
    },
    {
      new: true,
    },
  );
  const options = {
   httpOnly: true,
   secure: true
  }
  return res.status(200).clearCookie("accessToken", options).clearCookie("refreshToken", options).json(
   new ApiResponse(200, {}, "user logged out")
  )
});

// refresh access token

export const refreshAccessToken = asyncHandler(async (req, res) => {
   try{
      const refreshTokenIncoming = req.cookies.refreshToken || req.body.refreshToken
   if(!refreshTokenIncoming){
      throw new ApiError(400, "incoming refresh token not found")
   }
   const decodedToken = await jwt.verify(
      refreshTokenIncoming, process.env.REFRESH_TOKEN_SECRET
   )
   const user = await User.findById(decodedToken?._id)
   if(!user){
      throw new ApiError(400, "user not found, invalid refresh token")
   }
   if(refreshTokenIncoming !== user?.refreshToken){
      throw new ApiError(401, "refresh token is expired or invalid")
   }
   const {accessToken, newrefreshToken} = await generateAccessAndRefreshTokens(user?._id)
   const options = {
      httpOnly: true,
      secure: true
   }
   return res.status(200)
   .cookie("accessToken", accessToken, options)
   .cookie("refreshToken", newrefreshToken, options)
   .json(
      new ApiResponse(200, {accessToken, newrefreshToken}, "Access token has been refreshed")
   )
   } catch(error){
      throw new ApiError(500, "something went wrong user.controller.js while generating refreshAccessToken ")
   }
})

