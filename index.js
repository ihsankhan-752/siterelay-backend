import express from "express";
import { connectDB } from "./config/index.js";
import { errorMiddleware } from "./middlewares/error.middleware.js";
import routes from "./routes/index.js";
import "dotenv/config";
import { createServer } from "http";
import { Server } from "socket.io";

const app = express();
const server = createServer(app);
const io = new Server(server);

io.on("connection", (socket) => {
  socket.on("hello", (msg) => {
    console.log("Message from Client: ", msg);
  });

  console.log("Client connected:", socket.id);
});

app.use(express.json());
app.use("/api/v1", routes);

app.use(errorMiddleware);
connectDB().then(() =>
  server.listen(process.env.PORT, () => {
    console.log("Server is Up and Running on PORT: ", process.env.PORT);
  }),
);
