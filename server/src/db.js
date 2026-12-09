import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { config } from "./config.js";
import { Settings, User } from "./models.js";
import { startOfWeek } from "./lib/dates.js";

export async function connectDb() {
  mongoose.set("strictQuery", true);

  console.log("Connecting to MongoDB Atlas...");

  try {
    await mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 30000,
    });

    console.log("MongoDB connected successfully");

    await Promise.all(
      Object.values(mongoose.models).map((m) =>
        m
          .init()
          .catch((e) =>
            console.warn(`Index warning for ${m.modelName}: ${e.message}`),
          ),
      ),
    );
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    console.error("MongoDB error code:", error.code);
    console.error("MongoDB reason:", error.reason?.type);
    throw error;
  }
}

// Makes the first start usable: default settings plus the first admin from .env.
export async function bootstrapFirstRun() {
  if (!(await Settings.findOne({ key: "main" }))) {
    await Settings.create({
      key: "main",
      programmeStart: startOfWeek(new Date()),
    });
    console.log(
      "Created default settings (programme starts this Monday). Change it in Settings if needed.",
    );
  }
  const hasAdmin = await User.exists({ role: "admin" });
  if (!hasAdmin) {
    if (!config.admin.email || !config.admin.password) {
      console.warn(
        "No admin exists. Set ADMIN_EMAIL and ADMIN_PASSWORD in .env and restart.",
      );
      return;
    }
    await User.create({
      role: "admin",
      name: config.admin.name,
      email: config.admin.email,
      passwordHash: await bcrypt.hash(config.admin.password, 11),
    });
    console.log(`Created admin account ${config.admin.email}`);
  }
}
