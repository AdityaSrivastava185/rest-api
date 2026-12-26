import {v2 as cloudinary} from 'cloudinary'
import fs from 'fs'

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret:process.env.CLOUDINARY_API_SECRET
})

const uploadOnCloudinary = async(localFilePathURL) => {
    try{
        if(!localFilePathURL){
            return null;
        }
        // upload the file on cloudinary
        const response = await cloudinary.uploader.upload(localFilePathURL, {
            resource_type: "auto"
        })
        // file has been uploaded
        console.log("File has been uploaded")
        // console.log("Response- ", response)
        fs.unlinkSync(localFilePathURL)
        return response;

    } catch(error){
        // it will remove the locally saved temporary file if the file is not uploaded on cloudinary
        fs.unlinkSync(localFilePathURL)
    }
}

export {uploadOnCloudinary}