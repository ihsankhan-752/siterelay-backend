import express from "express";
import { connectDB } from "./config/index.js";
import { errorMiddleware } from "./middlewares/error.middleware.js";
import routes from "./routes/index.js";
import "dotenv/config";
import { createServer } from "http";
import { initializeSocket } from "./socket/socket.js";

const app = express();
const server = createServer(app);

initializeSocket(server);

app.use(express.json());
app.use("/api/v1", routes);

app.use(errorMiddleware);

connectDB().then(() =>
  server.listen(process.env.PORT, () => {
    console.log("Server is Up and Running on PORT:", process.env.PORT);
  }),
);
