import express from "express";
import api from "./controllers/api.js";
const app = express();

app.use(express.json());  // Middleware to parse JSON bodies
app.use("/api", api);  // Use the API routes defined in controllers/api.js

app.get("/hello", async (req, res) => {
   console.log("Hello world");
   res.send("Hello world");
});

app.listen(3000, () => {
    console.log("Server is running on port 3000");
});

export default app;