import { Server } from "socket.io";
import { authenticateUser } from "../utils/authenticated.user.js";

let io;

export const initializeSocket = (server) => {
  io = new Server(server);

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;

      const user = await authenticateUser(token);

      socket.userId = user._id.toString();

      next();
    } catch (error) {
      next(new Error(error.message || "Authentication failed"));
    }
  });

  io.on("connection", (socket) => {
    const room = `user:${socket.userId}`;

    socket.join(room);

    console.log("Authenticated client connected:", socket.id);
    console.log("User joined room:", room);

    socket.on("disconnect", (reason) => {
      console.log("Client disconnected:", socket.id, reason);
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error("Socket.IO has not been initialized");
  }

  return io;
};
