import { Company } from "../schemas/company.schema.js";
import { Membership } from "../schemas/membership.schema.js";
import { ProjectMembership } from "../schemas/project.membership.schema.js";
import { Project } from "../schemas/project.schema.js";
import { User } from "../schemas/user.schema.js";
import { asyncHandler } from "../utils/async.handler.js";
import ErrorHandler from "../utils/error.handler.js";
import { sendNotification } from "../services/notification.services.js";
import { emitNotification } from "../services/notification.socket.js";

export const addMemberToProject = asyncHandler(async (req, res) => {
  const { cId, pId } = req.params;
  const { userId, role } = req.body;

  const user = req.user;

  const company = await Company.findOne({ _id: cId, status: "active" });

  if (!company) {
    throw new ErrorHandler("Company doesn't exist or is inactive", 404);
  }

  const membership = await Membership.findOne({
    userId: user._id,
    companyId: company._id,
    status: "active",
  });

  if (
    !membership ||
    (membership.roleInCompany !== "owner" &&
      membership.roleInCompany !== "admin")
  ) {
    throw new ErrorHandler(
      "No membership exist or you are not authorized",
      403,
    );
  }

  const project = await Project.findOne({ _id: pId, companyId: company._id });

  if (!project || project.status !== "planning") {
    throw new ErrorHandler("Project doesn't exist", 404);
  }

  const existingUser = await User.findById(userId);

  if (!existingUser || existingUser.status !== "active") {
    throw new ErrorHandler("No active user exist", 404);
  }

  const targetMembership = await Membership.findOne({
    userId: existingUser._id,
    companyId: company._id,
    status: "active",
  });

  if (!targetMembership) {
    throw new ErrorHandler(
      "Target user is not an active member of this company",
      403,
    );
  }

  const checkMembership = await ProjectMembership.findOne({
    projectId: project._id,
    userId: existingUser._id,
  });
  if (checkMembership) {
    throw new ErrorHandler("This user already assign to this project", 409);
  }

  const projectMembership = await ProjectMembership.create({
    userId: existingUser._id,
    companyId: company._id,
    projectId: project._id,
    addedBy: user._id,
    role: role,
  });

  const notification = await sendNotification({
    recipientId: existingUser._id,
    companyId: company._id,
    projectId: project._id,
    type: "project_member_assigned",
    title: "New Project Assignment",
    message: `You have been added to project: ${project.name}`,
    relatedId: project._id,
    relatedModel: "Project",
  });

  emitNotification(notification);

  return res.status(201).json({
    success: true,
    message: "User added to project",
    projectMembership,
    notification,
  });
});

export const getProjectMembers = asyncHandler(async (req, res) => {
  const { cId, pId } = req.params;

  const loggedInUser = req.user._id;

  const company = await Company.findOne({ _id: cId, status: "active" });

  if (!company) {
    throw new ErrorHandler("Company doesn't exist or is inactive", 404);
  }

  const membership = await Membership.findOne({
    companyId: company._id,
    status: "active",
    userId: loggedInUser,
  });

  if (!membership) {
    throw new ErrorHandler("No membership exist", 403);
  }

  const project = await Project.findOne({
    _id: pId,
    companyId: company._id,
    status: "planning",
  });

  if (!project) {
    throw new ErrorHandler("No project exist", 404);
  }

  const projectMembers = await ProjectMembership.find({
    projectId: project._id,
    status: "active",
  }).populate("userId", "username email status");

  return res.status(200).json({ success: true, members: projectMembers });
});

export const removeMemberFromProject = asyncHandler(async (req, res) => {
  const { cId, pId } = req.params;
  const { userId } = req.body;

  const loggedInUser = req.user._id;

  const company = await Company.findOne({ _id: cId, status: "active" });

  if (!company) {
    throw new ErrorHandler("Company doesn't exist or is inactive", 404);
  }

  const membership = await Membership.findOne({
    companyId: company._id,
    status: "active",
    userId: loggedInUser,
  });

  if (
    !membership ||
    (membership.roleInCompany !== "owner" &&
      membership.roleInCompany !== "admin")
  ) {
    throw new ErrorHandler(
      "No membership exist or you are not authorized",
      403,
    );
  }

  const project = await Project.findOne({
    _id: pId,
    companyId: company._id,
    status: "planning",
  });

  if (!project) {
    throw new ErrorHandler("No project exist", 404);
  }

  const requiredIdsForUpdation = {
    userId: userId,
    companyId: company._id,
    projectId: project._id,
    status: "active",
  };

  const updatedStatus = await ProjectMembership.updateOne(
    requiredIdsForUpdation,
    {
      $set: {
        status: "removed",
      },
    },
  );

  if (updatedStatus.matchedCount === 0) {
    throw new ErrorHandler("Active project membership not found", 404);
  }

  return res.status(200).json({ success: true, message: "User Removed" });
});

export const updateUserMembership = asyncHandler(async (req, res) => {
  const { cId, pId } = req.params;
  const { userId, newRole } = req.body;

  const loggedInUser = req.user._id;

  const company = await Company.findOne({ _id: cId, status: "active" });

  if (!company) {
    throw new ErrorHandler("Company doesn't exist or is inactive", 404);
  }

  const membership = await Membership.findOne({
    companyId: company._id,
    status: "active",
    userId: loggedInUser,
  });

  if (
    !membership ||
    (membership.roleInCompany !== "owner" &&
      membership.roleInCompany !== "admin")
  ) {
    throw new ErrorHandler(
      "No membership exist or you are not authorized",
      403,
    );
  }

  const project = await Project.findOne({
    _id: pId,
    companyId: company._id,
    status: "planning",
  });

  if (!project) {
    throw new ErrorHandler("No project exist", 404);
  }

  const requiredIdsForUpdation = {
    userId: userId,
    companyId: company._id,
    projectId: project._id,
    status: "active",
  };

  const updatedStatus = await ProjectMembership.updateOne(
    requiredIdsForUpdation,
    {
      $set: {
        role: newRole,
      },
    },
  );

  if (updatedStatus.matchedCount === 0) {
    throw new ErrorHandler("Active project membership not found", 404);
  }

  return res
    .status(200)
    .json({ success: true, message: `User Role Changed to ${newRole}` });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const { cId, pId } = req.params;
  const { userId, newStatus } = req.body;

  const loggedInUser = req.user._id;

  const company = await Company.findOne({ _id: cId, status: "active" });

  if (!company) {
    throw new ErrorHandler("Company doesn't exist or is inactive", 404);
  }

  const membership = await Membership.findOne({
    companyId: company._id,
    status: "active",
    userId: loggedInUser,
  });

  if (
    !membership ||
    (membership.roleInCompany !== "owner" &&
      membership.roleInCompany !== "admin")
  ) {
    throw new ErrorHandler(
      "No membership exist or you are not authorized",
      403,
    );
  }

  const project = await Project.findOne({
    _id: pId,
    companyId: company._id,
    status: "planning",
  });

  if (!project) {
    throw new ErrorHandler("No project exist", 404);
  }

  const requiredIdsForUpdation = {
    userId: userId,
    companyId: company._id,
    projectId: project._id,
    status: { $in: ["active", "suspended"] },
  };

  const updatedStatus = await ProjectMembership.updateOne(
    requiredIdsForUpdation,
    {
      $set: {
        status: newStatus,
      },
    },
  );

  if (updatedStatus.matchedCount === 0) {
    throw new ErrorHandler("Active project membership not found", 404);
  }

  return res
    .status(200)
    .json({ success: true, message: `User Status Changed to ${newStatus}` });
});
