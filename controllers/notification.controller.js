import { Notification } from "../schemas/notification.schema.js";
import { asyncHandler } from "../utils/async.handler.js";
import { ErrorHandler } from "../utils/error.handler.js";

export const getNotifications = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
  const skip = (page - 1) * limit;

  const filter = {
    recipientId: req.user._id,
  };

  if (req.query.isRead === "true") {
    filter.isRead = true;
  } else if (req.query.isRead === "false") {
    filter.isRead = false;
  }

  const [notifications, totalNotifications, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),

    Notification.countDocuments(filter),

    Notification.countDocuments({
      recipientId: req.user._id,
      isRead: false,
    }),
  ]);

  return res.status(200).json({
    success: true,
    message: "Notifications fetched successfully",
    notifications,
    pagination: {
      currentPage: page,
      totalPages: Math.ceil(totalNotifications / limit),
      totalNotifications,
      limit,
    },
    unreadCount,
  });
});

export const getUnreadNotificationCount = asyncHandler(async (req, res) => {
  const unreadCount = await Notification.countDocuments({
    recipientId: req.user._id,
    isRead: false,
  });

  return res.status(200).json({
    success: true,
    message: "Unread notification count fetched successfully",
    unreadCount,
  });
});

export const markNotificationAsRead = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const notification = await Notification.findOneAndUpdate(
    {
      _id: id,
      recipientId: req.user._id,
    },
    {
      $set: {
        isRead: true,
        readAt: new Date(),
      },
    },
    {
      new: true,
      runValidators: true,
    },
  );

  if (!notification) {
    throw new ErrorHandler("Notification not found", 404);
  }

  return res.status(200).json({
    success: true,
    message: "Notification marked as read successfully",
    notification,
  });
});

export const markAllNotificationsAsRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany(
    {
      recipientId: req.user._id,
      isRead: false,
    },
    {
      $set: {
        isRead: true,
        readAt: new Date(),
      },
    },
  );

  return res.status(200).json({
    success: true,
    message: "All notifications marked as read successfully",
    modifiedCount: result.modifiedCount,
  });
});

export const deleteNotification = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const notification = await Notification.findOneAndDelete({
    _id: id,
    recipientId: req.user._id,
  });

  if (!notification) {
    throw new ErrorHandler("Notification not found", 404);
  }

  return res.status(200).json({
    success: true,
    message: "Notification deleted successfully",
  });
});
