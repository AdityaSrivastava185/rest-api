console.log("a basic app for rest api")

const express = require("express")

const app = express();

const port = process.env.PORT;

app.get('/', (req, res) => {
    res.send("Hello World")
})

app.get("/login", (req, res) => {
    res.send("login api ")
})

app.listen(port, () => {
    console.log("Example app listening on port 3000")
})