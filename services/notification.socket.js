import { getIO } from "../socket/socket.js";

export const emitNotification = (notification) => {
  if (!notification) {
    throw new Error("Notification is required");
  }

  const io = getIO();

  const recipientRoom = `user:${notification.recipientId}`;

  io.to(recipientRoom).emit("notification", notification);
};
