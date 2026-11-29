import { Notification } from "../schemas/notification.schema.js";
import ErrorHandler from "../utils/error.handler.js";

export const sendNotification = async (data) => {
  if (!data || Object.keys(data).length === 0) {
    throw new ErrorHandler("Notification Data is required", 400);
  }
  const notification = await Notification.create(data);

  if (!notification) {
    throw new ErrorHandler("Failed to create Notification", 500);
  }

  return notification;
};
