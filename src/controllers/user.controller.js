import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {User} from "../models/user.models.js"; // this user model can call directly to db 
import { uploadOnCloudinary } from "../utils/cloudinary.js";
import { ApiResponse } from "../utils/ApiResponse.js";

export const registerUser = asyncHandler(async (req, res) => {
   // while looking for register user controller , analyse the number of steps first before implementation

   // 1. take the details of the user for registeration
   const {fullName, email, username, password} = req.body
   // 2. Implement all possible validation
   if([fullName, email, username, password].some((field) => field?.trim() === "")){
      throw new ApiError(400, "Please enter the details for all fields")
   }
   // 3. check if user is already registered or not
   const existingUser = User.findOne({
      $or: [{username}, {email}]
   })
   if(existingUser){
      throw new ApiError(409, "user already exists")
   }
   // 4. check the user has entered avatar and cover image and then upload on cloudinary
   const avatarLocalPath = req.files?.avatar[0]?.path
   const coverImageLocalPath = req.files?.coverImage[0]?.path

   if(!avatarLocalPath){
      throw new ApiError(400, "Avatar is required")
   }
   if(!coverImageLocalPath){
      throw new ApiError(400, "Cover image is required")
   }
   const avatar = await uploadOnCloudinary(avatarLocalPath)
   const coverImage = await uploadOnCloudinary(coverImageLocalPath)

   if(!avatar){
      throw new ApiError(400, "Error while uploading avatar")
   }
   // 5. register the user / save the user in the db (create entry in db, and creating the user object. Make sure to remove the password and refresh token field from the response)
   const newUser = await User.create({
      username,
      fullName, 
      avatar: avatar.url,
      coverImage: coverImage.url || "",
      email,
      password,
   })
   const createdUser = await User.findById(newUser._id).select("-password -refreshToken")

   // 6. check for the user creation
   if(!createdUser){
      throw new ApiError(500, "Something went wrong while registering the user")
   }
   // 7. return response
   return res.status(201).json(
      new ApiResponse(201, createdUser, "user has been registered")
   )
})

