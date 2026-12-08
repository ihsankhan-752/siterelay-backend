import { asyncHandler } from "../utils/async.handler.js";
import { ProgressReport } from "../schemas/progress.report.schema.js";
import { ProgressReportRevision } from "../schemas/progress.report.revision.schema.js";
import ErrorHandler from "../utils/error.handler.js";
import mongoose from "mongoose";
import { sendNotification } from "../services/notification.services.js";
import { Membership } from "../schemas/membership.schema.js";
import { emitNotification } from "../services/notification.socket.js";

export const createProgressReport = asyncHandler(async (req, res) => {
  const {
    title,
    progressPercentage,
    workCompleted,
    workInProgress,
    pendingWork,
    challenges,
    nextSteps,
  } = req.body;

  const report = await ProgressReport.create({
    companyId: req.company._id,
    projectId: req.project._id,
    createdBy: req.user._id,
    title,
    progressPercentage,
    workCompleted,
    workInProgress,
    pendingWork,
    challenges,
    nextSteps,
  });

  return res
    .status(201)
    .json({ success: true, message: "Report Created Successfully", report });
});

export const submitProgressReport = asyncHandler(async (req, res) => {
  const { reportId } = req.params;

  const session = await mongoose.startSession();

  let submittedReport;
  let notifications = [];

  try {
    session.startTransaction();

    submittedReport = await ProgressReport.findOneAndUpdate(
      {
        _id: reportId,
        companyId: req.company._id,
        projectId: req.project._id,
        status: "draft",
      },
      {
        $set: {
          status: "submitted",
          submittedAt: new Date(),
        },
      },
      {
        new: true,
        runValidators: true,
        session,
      },
    );

    if (!submittedReport) {
      throw new ErrorHandler("Report not found or cannot be submitted", 404);
    }

    const previousRevision = await ProgressReportRevision.findOne({
      reportId: submittedReport._id,
    })
      .sort({ version: -1 })
      .session(session);

    const nextVersion = previousRevision ? previousRevision.version + 1 : 1;

    await ProgressReportRevision.create(
      [
        {
          reportId: submittedReport._id,
          version: nextVersion,
          submittedBy: req.user._id,
          submittedAt: submittedReport.submittedAt,
          reportSnapshot: {
            title: submittedReport.title,
            progressPercentage: submittedReport.progressPercentage,
            workCompleted: submittedReport.workCompleted,
            workInProgress: submittedReport.workInProgress,
            pendingWork: submittedReport.pendingWork,
            challenges: submittedReport.challenges,
            nextSteps: submittedReport.nextSteps,
          },
        },
      ],
      { session },
    );

    const admins = await Membership.find({
      companyId: req.company._id,
      roleInCompany: "admin",
      status: "active",
      userId: { $ne: req.user._id },
    })
      .select("userId")
      .session(session);

    for (const admin of admins) {
      const notification = await sendNotification(
        {
          recipientId: admin.userId,
          companyId: req.company._id,
          projectId: req.project._id,
          type: "progress_report_submitted",
          title: "Progress Report Submitted",
          message: `A new progress report "${submittedReport.title}" has been submitted for review.`,
          relatedId: submittedReport._id,
          relatedModel: "ProgressReport",
        },
        session,
      );

      notifications.push(notification);
    }

    await session.commitTransaction();

    for (const notification of notifications) {
      emitNotification(notification);
    }
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }

    throw error;
  } finally {
    await session.endSession();
  }

  return res.status(200).json({
    success: true,
    message: "Report Submitted for review",
    submittedReport,
    notifications,
  });
});

export const reviewProgressReport = asyncHandler(async (req, res) => {
  console.log("\n========== REVIEW PROGRESS REPORT ==========");

  const { reportId } = req.params;
  const { action, reviewComment } = req.body;

  console.log("Controller called successfully");
  console.log("Report ID:", reportId);
  console.log("Action:", action);
  console.log("Reviewer ID:", req.user?._id);
  console.log("Company ID:", req.company?._id);
  console.log("Project ID:", req.project?._id);

  const session = await mongoose.startSession();

  let reviewedReport;
  let notification;

  try {
    session.startTransaction();
    console.log("Transaction started");

    const debugReport = await ProgressReport.findById(reportId).select(
      "_id companyId projectId status createdBy resubmissionCount",
    );

    console.log("========== REPORT DATABASE CHECK ==========");
    console.log("Report in database:", debugReport);
    console.log("Request Company:", req.company._id);
    console.log("Request Project:", req.project._id);
    console.log("===========================================");

    const report = await ProgressReport.findOne({
      _id: reportId,
      companyId: req.company._id,
      projectId: req.project._id,
      status: "submitted",
    }).session(session);

    console.log("Report lookup completed:", report ? "FOUND" : "NOT FOUND");

    if (!report) {
      console.log("Report was not found or already reviewed");
      throw new ErrorHandler("Report not found or already reviewed", 404);
    }

    console.log("Current report status:", report.status);
    console.log("Resubmission count:", report.resubmissionCount);

    if (
      report.resubmissionCount === 0 &&
      !["approve", "request_revision"].includes(action)
    ) {
      throw new ErrorHandler("Invalid action for first review", 400);
    }

    if (
      report.resubmissionCount === 1 &&
      !["approve", "reject"].includes(action)
    ) {
      throw new ErrorHandler(
        "Only approval or rejection is allowed after resubmission",
        400,
      );
    }

    const latestRevision = await ProgressReportRevision.findOne({
      reportId: report._id,
      reviewStatus: "pending",
    })
      .sort({ version: -1 })
      .session(session);

    console.log(
      "Latest pending revision:",
      latestRevision ? latestRevision.version : "NOT FOUND",
    );

    if (!latestRevision) {
      throw new ErrorHandler("Pending report revision not found", 404);
    }

    const statusMap = {
      approve: "approved",
      request_revision: "revision_requested",
      reject: "rejected",
    };

    const newStatus = statusMap[action];

    console.log("New report status:", newStatus);

    await ProgressReportRevision.findOneAndUpdate(
      {
        _id: latestRevision._id,
        reviewStatus: "pending",
      },
      {
        $set: {
          reviewStatus: newStatus,
          reviewedBy: req.user._id,
          reviewComment: reviewComment || null,
          reviewedAt: new Date(),
        },
      },
      {
        new: true,
        runValidators: true,
        session,
      },
    );

    console.log("Revision updated successfully");

    reviewedReport = await ProgressReport.findOneAndUpdate(
      {
        _id: report._id,
        status: "submitted",
      },
      {
        $set: {
          status: newStatus,
          reviewedBy: req.user._id,
          reviewComment: reviewComment || null,
          reviewedAt: new Date(),
        },
      },
      {
        new: true,
        runValidators: true,
        session,
      },
    );

    if (!reviewedReport) {
      throw new ErrorHandler("Unable to update report review", 409);
    }

    console.log("Report updated successfully:", reviewedReport.status);

    const notificationDetails = {
      approve: {
        type: "progress_report_approved",
        title: "Progress Report Approved",
        message: `Your progress report "${reviewedReport.title}" has been approved.`,
      },
      request_revision: {
        type: "progress_report_revision_requested",
        title: "Revision Requested",
        message: `A revision has been requested for your progress report "${reviewedReport.title}".`,
      },
      reject: {
        type: "progress_report_rejected",
        title: "Progress Report Rejected",
        message: `Your progress report "${reviewedReport.title}" has been rejected.`,
      },
    };

    const details = notificationDetails[action];

    notification = await sendNotification(
      {
        recipientId: report.createdBy,
        companyId: req.company._id,
        projectId: req.project._id,
        type: details.type,
        title: details.title,
        message: details.message,
        relatedId: reviewedReport._id,
        relatedModel: "ProgressReport",
      },
      session,
    );

    console.log("Notification saved in transaction");

    await session.commitTransaction();

    console.log("Transaction committed successfully");
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
      console.log("Transaction aborted");
    }

    console.error("Review Progress Report Error:", error);

    throw error;
  } finally {
    await session.endSession();
    console.log("MongoDB session ended");
  }

  // Socket.IO delivery happens AFTER the transaction commits.
  try {
    console.log("Attempting Socket.IO notification delivery");

    emitNotification(notification);

    console.log("Socket.IO notification emitted successfully");
  } catch (socketError) {
    console.error("Socket.IO notification delivery failed:", socketError);
    // The database transaction has already committed.
    // The notification remains saved in MongoDB.
  }

  console.log("========== REVIEW COMPLETED ==========\n");

  return res.status(200).json({
    success: true,
    message: `Report ${action === "approve" ? "approved" : action === "reject" ? "rejected" : "revision requested"} successfully`,
    report: reviewedReport,
    notification,
  });
});

export const resubmitProgressReport = asyncHandler(async (req, res) => {
  const { reportId } = req.params;

  const {
    title,
    progressPercentage,
    workCompleted,
    workInProgress,
    pendingWork,
    challenges,
    nextSteps,
  } = req.body;

  const session = await mongoose.startSession();

  let resubmittedReport;

  try {
    session.startTransaction();

    const report = await ProgressReport.findOne({
      _id: reportId,
      companyId: req.company._id,
      projectId: req.project._id,
      createdBy: req.user._id,
      status: "revision_requested",
      resubmissionCount: 0,
    }).session(session);

    if (!report) {
      throw new ErrorHandler(
        "Report not found or resubmission is not allowed",
        404,
      );
    }

    const previousRevision = await ProgressReportRevision.findOne({
      reportId: report._id,
      reviewStatus: "revision_requested",
    })
      .sort({ version: -1 })
      .session(session);

    if (!previousRevision) {
      throw new ErrorHandler("Previous revision not found", 404);
    }

    const nextVersion = previousRevision.version + 1;
    const submittedAt = new Date();

    resubmittedReport = await ProgressReport.findOneAndUpdate(
      {
        _id: report._id,
        status: "revision_requested",
        resubmissionCount: 0,
      },
      {
        $set: {
          title,
          progressPercentage,
          workCompleted,
          workInProgress,
          pendingWork,
          challenges,
          nextSteps,
          status: "submitted",
          resubmissionCount: 1,
          submittedAt,
          reviewedBy: null,
          reviewComment: null,
          reviewedAt: null,
        },
      },
      {
        new: true,
        runValidators: true,
        session,
      },
    );

    if (!resubmittedReport) {
      throw new ErrorHandler("Unable to resubmit progress report", 409);
    }

    await ProgressReportRevision.create(
      [
        {
          reportId: resubmittedReport._id,
          version: nextVersion,
          submittedBy: req.user._id,
          submittedAt,
          reportSnapshot: {
            title: resubmittedReport.title,
            progressPercentage: resubmittedReport.progressPercentage,
            workCompleted: resubmittedReport.workCompleted,
            workInProgress: resubmittedReport.workInProgress,
            pendingWork: resubmittedReport.pendingWork,
            challenges: resubmittedReport.challenges,
            nextSteps: resubmittedReport.nextSteps,
          },
        },
      ],
      { session },
    );

    await session.commitTransaction();
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }

    throw error;
  } finally {
    await session.endSession();
  }

  return res.status(200).json({
    success: true,
    message: "Progress report resubmitted successfully",
    report: resubmittedReport,
  });
});
