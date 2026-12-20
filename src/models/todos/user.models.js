// practise with building models with mongoose
// import mongoose
import mongoose from "mongoose";

// build schema
const userSchema = new mongoose.Schema({
    // data fields
    username: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
    },
    email: {
        type: String,
        unique: true,
        required: true,
        lowercase: true
    },
    password: {
        type: String,
        rquired: [true, "Password is required"], // custom message along with the data field
        unique: true,
    },
}, {timestamps: true} )

// export the schema
export const User = mongoose.model("User", userSchema)