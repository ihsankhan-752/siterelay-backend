import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User ID required"],
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: [true, "Company ID required"],
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      default: null,
    },
    type: {
      type: String,
      required: [true, "Notification type required"],
      enum: [
        "task_assigned",
        "task_comment",
        "task_status_updated",
        "progress_report_submitted",
        "progress_report_approved",
        "progress_report_revision_requested",
        "progress_report_rejected",
      ],
    },
    title: {
      type: String,
      required: [true, "Notification title Required"],
      trim: true,
      maxLength: 150,
    },
    message: {
      type: String,
      required: [true, "Notification Message Required"],
      trim: true,
      maxLength: 1000,
    },
    relatedId: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: "relatedModel",
      default: null,
    },
    relatedModel: {
      type: String,
      enum: ["Task", "ProgressReport"],
      default: null,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

notificationSchema.index({
  recipientId: 1,
  isRead: 1,
  createdAt: -1,
});

notificationSchema.index({
  companyId: 1,
  projectId: 1,
});

export const Notification = mongoose.model("Notification", notificationSchema);
