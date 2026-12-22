import { asyncHandler } from "../utils/async.handler.js";
import ErrorHandler from "../utils/error.handler.js";
import { Company } from "../schemas/company.schema.js";
import { Membership } from "../schemas/membership.schema.js";
import { generateSlug } from "../utils/generate.slug.js";
import mongoose from "mongoose";

export const createCompany = asyncHandler(async (req, res, next) => {
  const { name } = req.body;
  const userId = req.user._id;

  const session = await mongoose.startSession();
  try {
    session.startTransaction();

    const slug = generateSlug(name);

    if (!slug) {
      throw new ErrorHandler("Unable to generate valid slug", 400);
    }

    const [company] = await Company.create([{ ownerId: userId, name, slug }], {
      session,
    });

    await Membership.create(
      [
        {
          userId,
          companyId: company._id,
          roleInCompany: "owner",
          status: "active",
        },
      ],
      { session },
    );

    await session.commitTransaction();

    return res.status(201).json({
      success: true,
      message: "Company created successfully",
      company,
    });
  } catch (e) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }
    return next(e);
  } finally {
    await session.endSession();
  }
});

export const getMyCompanies = asyncHandler(async (req, res, next) => {
  const userId = req.user._id;
  const memberships = await Membership.find({
    userId,
    status: "active",
  }).populate("companyId", "name slug status");
  return res.status(200).json({ success: true, memberships });
});

export const updateCompanyInformation = asyncHandler(async (req, res) => {
  const { companyId } = req.params;
  const { name, status } = req.body;
  const userId = req.user._id;

  const membership = await Membership.findOne({
    userId,
    companyId,
    status: "active",
  });

  if (!membership) {
    throw new ErrorHandler("You are not a member of this company", 403);
  }

  if (!["owner", "admin"].includes(membership.roleInCompany)) {
    throw new ErrorHandler(
      "You are not authorized to update company information",
      403,
    );
  }

  const updateData = {};

  if (name !== undefined) {
    if (typeof name !== "string" || !name.trim()) {
      throw new ErrorHandler("Company name cannot be empty", 400);
    }

    updateData.name = name.trim();
  }

  if (status !== undefined) {
    if (!["active", "inactive", "suspended"].includes(status)) {
      throw new ErrorHandler("Invalid company status", 400);
    }

    updateData.status = status;
  }

  if (Object.keys(updateData).length === 0) {
    throw new ErrorHandler(
      "At least one valid field is required to update",
      400,
    );
  }

  const updatedInformation = await Company.findByIdAndUpdate(
    companyId,
    { $set: updateData },
    {
      new: true,
      runValidators: true,
    },
  );

  if (!updatedInformation) {
    throw new ErrorHandler("Company doesn't exist", 404);
  }

  return res.status(200).json({
    success: true,
    message: "Company information updated successfully",
    updatedInformation,
  });
});

export const getCompanyMembers = asyncHandler(async (req, res) => {
  const { companyId } = req.params;
  const userId = req.user._id;

  const requesterMembership = await Membership.findOne({
    companyId,
    userId,
    status: "active",
  });

  if (!requesterMembership) {
    throw new ErrorHandler("You are not an active member of this company", 403);
  }

  const memberships = await Membership.find({
    companyId,
    status: "active",
  }).populate("userId", "username email");

  return res.status(200).json({
    success: true,
    members: memberships,
  });
});

export const removeCompanyMember = asyncHandler(async (req, res) => {
  const { companyId, memberId } = req.params;
  const userId = req.user._id;

  const requesterMembership = await Membership.findOne({
    companyId,
    userId,
    status: "active",
  });

  if (!requesterMembership) {
    throw new ErrorHandler("You are not an active member of this company", 403);
  }

  if (!["owner", "admin"].includes(requesterMembership.roleInCompany)) {
    throw new ErrorHandler(
      "You are not authorized to remove company members",
      403,
    );
  }

  if (userId.toString() === memberId) {
    throw new ErrorHandler("You cannot remove yourself from the company", 400);
  }

  const targetMembership = await Membership.findOne({
    companyId,
    userId: memberId,
    status: "active",
  });

  if (!targetMembership) {
    throw new ErrorHandler("Active company member not found", 404);
  }

  if (targetMembership.roleInCompany === "owner") {
    throw new ErrorHandler("Company owners cannot be removed", 403);
  }

  if (
    requesterMembership.roleInCompany === "admin" &&
    targetMembership.roleInCompany === "admin"
  ) {
    throw new ErrorHandler("Admins cannot remove other admins", 403);
  }

  const removedMembership = await Membership.findOneAndUpdate(
    {
      _id: targetMembership._id,
      status: "active",
    },
    {
      $set: { status: "removed" },
    },
    {
      new: true,
      runValidators: true,
    },
  );

  if (!removedMembership) {
    throw new ErrorHandler("Member could not be removed", 409);
  }

  return res.status(200).json({
    success: true,
    message: "Member removed successfully",
  });
});
