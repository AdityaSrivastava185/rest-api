// import the mongoose
import mongoose from "mongoose";

// defining schema
const todoSchema = new mongoose.Schema({
    content: {
        type: String,
        required: true
    },
    complete: {
        type: Boolean,
        default: false
    },
    createdBy : {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    },
    subtodo: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "subTodo"
    }]

}, { timestamps: true } )

export const Todo = mongoose.model("Todo", todoSchema)