
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Admin = require("../models/Admin");

const resetAdminPassword = async () => {
  try {
    if (!process.env.ADMIN_PASSWORD ||
        process.env.ADMIN_PASSWORD.length < 12) {
      throw new Error("Set a new password of at least 12 characters");
    }

    await mongoose.connect(process.env.MONGO_URI);

    const passwordHash = await bcrypt.hash(
      process.env.ADMIN_PASSWORD,
      12
    );

    const result = await Admin.updateOne(
      {
        email: process.env.ADMIN_EMAIL.trim().toLowerCase()
      },
      {
        $set: { passwordHash }
      }
    );

    if (result.matchedCount === 0) {
      throw new Error("Admin account not found");
    }

    console.log("Admin password updated successfully");
  } catch (error) {
    console.error("Password Reset Failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

resetAdminPassword();
