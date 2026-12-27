import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { User } from "../models/user.models.js"; // this user model can call directly to db
import { uploadOnCloudinary } from "../utils/cloudinary.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import jwt from "jsonwebtoken"
import mongoose from "mongoose";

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

// change current password of the user
export const changeCurrentPassword = asyncHandler(async(req, res) => {
  const {oldPassword, newPassword, confirmPassword} = req.body;

  if(!(newPassword == confirmPassword)){
    throw new ApiError(400, "new password and confirm password not matched")
  }
  const user = await User.findById(req.user._id)
  const isPasswordCorrect = await user.isPasswordCorrect(oldPassword)

  if(!isPasswordCorrect){
    throw new ApiError(400, "Invalid old password")
  }

  user.password = newPassword
  await user.save({validateBeforeSave: false})

  return res.status(200)
  .json(new ApiResponse(200, {}, "Password has been updated"))

})

// get the current user
export const getCurrentUser = asyncHandler(async (req, res) => {
  return res.status(200)
  .json(new ApiResponse(200, req.user, "current user details fetched"))
})

// update account details
export const updateAccountDetails = asyncHandler(async(req, res) => {
  const {fullName, email} = req.body;
  if(!(fullName)){
    throw new ApiError(400, "Please enter the fullname")
  }
  if(!(email)){
    throw new ApiError(400, "Please enter the email")
  }
  const updatedUser = await User.findByIdAndUpdate(req.user?._id, {
    // using mongodb operator for updating the details of the user
    $set: {
      fullName: fullName,
      email: email,
    }
  }, {new: true}).select("-password")
  return res.status(200)
  .json(200, {updatedUser}, "user has been updated")
})

// updating the avatar or file based data
export const updateUserAvatar = asyncHandler(async(req, res) => {
  const avatarLocalPath = req.files?.path
  if(!(avatarLocalPath)){
    throw new ApiError(400, "avatar file is missing")
  }
  const avatar = await uploadOnCloudinary(avatarLocalPath)
  if(!(avatar.url)){
    throw new ApiError(400, "Error while uploading avatar")
  }
  const user = await User.findByIdAndUpdate(req.user._id, {
    $set : {
      avatar: avatar.url
    }
  }, {new: true}).select("-password")
  return res.status(200)
  .json(new ApiResponse(200, user, "avatar image has been updated"))
})

// update the cover image of the user
export const updateUserCoverImage = asyncHandler(async(req, res) => {
  const coverImageLocalPath = req.files?.path
  if(!(coverImageLocalPath)){
    throw new ApiError(400, "cover image local file path is missing")
  }
  const coverImage = await uploadOnCloudinary(coverImageLocalPath)
  if(!(coverImage)){
    throw new ApiError(400, "cover image is missing")
  }
  const user = await User.findByIdAndUpdate(req.user?._id, {
    $set: {
      coverImage: coverImage.url
    }
  }, {new: true}).select("-password")
  return res.status(200)
  .json(200, user, "cover image has been udpated")
})

// aggregation pipeline to get user channel profile
export const getUserChannelProfile = asyncHandler(async(req, res) => {
  const {username} = await req.parama
  if(!username?.trim){
    throw new ApiError(400, "username not found")
  }
  const channel = await User.aggregate([
    {
      $match : {
        username: username?.toLowerCase()
      }
    },
    {
      $lookup : {
        from: "subscriptions",
        localField: "_id",
        foreignField: "channel",
        as: "subscribers"
      }
    }, 
    {
      $lookup : {
        from: "subscriptions",
        localField: "_id",
        foreignField: "subscriber",
        as: "subscribedTo"
      }
    }, 
    {
      $addFields : {
        subscribersCount : {
          $size: "$subscribers"
        },
        channelsSubscriberToCount : {
          $size : "$subscribedTo"
        },
        isSubscribed: {
          $cond : {
            if: {$in: [req.user?._id, "$subscribers.subscriber"]},
            then: true,
            else: false
          }
        }
      }
    },
    {
      $project : {
        fullName: 1,
        username: 1,
        avatar: 1,
        coverImage: 1,
        subscribersCount: 1,
        channelsSubscriberToCount: 1,
        isSubscribed: 1,
        email: 1
      }
    }
  ])

  if(!(channel?.length)){
    throw new ApiError(404, "unable to fetch the channel of the user")
  }
  return res.status(200)
  .json(new ApiResponse(200, channel[0], "user channel fetched"))
})

 // get the watch history of the user
export const getUserWatchHistory = asyncHandler(async(req, res) => {
  const user = await User.aggregate([
    {
      $match : {
        _id: new mongoose.Types.ObjectId(req.user?._id)
      }
    },
    {
      // lookup in videos model
      $lookup: {
        from: "videos",
        localField: "watchHistory",
        foreignField: "_id",
        as: "watchHistory",
        pipeline: [
          {
            // lookup in users model
            $lookup: {
              from: "users",
              localField: "owner",
              foreignField: "_id",
              as: "owner",
              // projecting the data we want to structure
              pipeline: [
                {
                  $project: {
                    fullName: 1,
                    username: 1,
                    avatar: 1
                  }
                },
                {
                  $addFields: {
                    owner: {
                      $first: "$owner"
                    }
                  }
                }
              ]
            }
          }
        ]
      }
    }
  ])
  return res.status(200)
  .json(new ApiResponse(200, user[0]?.watchHistory, "watch history of user fetched"))
})