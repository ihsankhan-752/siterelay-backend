import mongoose from "mongoose";
import "dotenv/config";

import { connectDB } from "./config/index.js";
import { User } from "./schemas/user.schema.js";
import { Membership } from "./schemas/membership.schema.js";
import { Company } from "./schemas/company.schema.js";

const companyId = "6aee2b5e6179ebedb171306d";

const testUsers = [
  {
    username: "Test Admin 1",
    email: "testadmin1@siterelay.local",
    password: "TestPass123!",
    roleInCompany: "admin",
  },
  {
    username: "Test Admin 2",
    email: "testadmin2@siterelay.local",
    password: "TestPass123!",
    roleInCompany: "admin",
  },
  {
    username: "Test Member 1",
    email: "testmember1@siterelay.local",
    password: "TestPass123!",
    roleInCompany: "member",
  },
  {
    username: "Test Member 2",
    email: "testmember2@siterelay.local",
    password: "TestPass123!",
    roleInCompany: "member",
  },
  {
    username: "Test Member 3",
    email: "testmember3@siterelay.local",
    password: "TestPass123!",
    roleInCompany: "member",
  },
];

const seedCompanyMembers = async () => {
  try {
    await connectDB();

    const company = await Company.findById(companyId);

    if (!company) {
      throw new Error("Company not found.");
    }

    for (const data of testUsers) {
      let user = await User.findOne({ email: data.email });

      if (!user) {
        user = await User.create({
          username: data.username,
          email: data.email,
          password: data.password,
        });

        console.log(`Created user: ${data.email}`);
      } else {
        console.log(`User already exists: ${data.email}`);
      }

      const existingMembership = await Membership.findOne({
        companyId,
        userId: user._id,
      });

      if (!existingMembership) {
        await Membership.create({
          companyId,
          userId: user._id,
          roleInCompany: data.roleInCompany,
          status: "active",
        });

        console.log(`Added ${data.email} as ${data.roleInCompany}`);
      } else {
        console.log(`Membership already exists: ${data.email}`);
      }
    }

    console.log("Company test members seeded successfully.");
  } catch (error) {
    console.error("Seeding failed:", error);
  } finally {
    await mongoose.disconnect();
  }
};

seedCompanyMembers();
