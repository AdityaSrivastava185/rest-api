import dotenv from "dotenv"
import connectDB from "./db/index.js";
import { app } from "./app.js";

dotenv.config({
    path: './.env'
})

// since the db connection is asynchronus it returns the promise and we can utilise the .then and .catch for db instance
connectDB()
.then(() => {
    app.listen(process.env.PORT || 8000, () => {
        console.log("server is running at ", process.env.PORT)
    })
})
.catch((error) => {
    console.log("unable to run server, file - src/index.js", error)
})