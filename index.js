import express from 'express'
import cors from 'cors'



const app = express();

const port = process.env.PORT;

app.get('/', (req, res) => {
    res.send("Hello World")
})

app.get("/api/v1/login", (req, res) => {
    res.send("login api ")
})

app.listen(port, () => {
    console.log("Example app listening on port 3000")
})