import mongoose from "mongoose";
import { DB_NAME } from "../constants.js";
// import express from 'express'

// for database always wrap in try and catch block 
// database call is asyncronus so use async and await approach

const connectDB = async () => {
    try {
        const connectionInstance = await mongoose.connect(`${process.env.MONGODB_URI}/${DB_NAME}`)
        console.log(`\n Mongodb connected !! DB HOST- ${connectionInstance.connection.host}`)
    } catch (error) {
        console.log("Error while connecting to mongodb and error from src/db/index.js - ", error)
        process.exit(1)
    }
}

export default connectDB




// const app = express();

// // IFFE
// ;(async () => {
//     try {
//         await mongoose.connect(`${process.env.MONGODB_URI}/${DB_NAME}`)
//         app.on("error", ()=>{
//             console.log("ERROR - ", error);
//             throw error
//         })
//         app.listen(process.env.PORT, () => {
//             console.log(`app is listening on port - ${process.env.PORT}`)
//         })
//     } catch (error) {
//         console.log("Error - ", error)
//         throw error   
//     }
// } )()