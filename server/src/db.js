import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { config } from "./config.js";
import { Class, Settings, Student, SubjectClass, User } from "./models.js";
import { startOfWeek } from "./lib/dates.js";
import { currentBillingPeriod } from "./lib/billing.js";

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
  const settings = await Settings.findOne({ key: "main" });
  if (!settings.billingStart) {
    settings.billingStart = currentBillingPeriod();
    await settings.save();
  }
  const slots = (settings.subjectSchedules || []).flatMap(({ subject }) =>
    ["class1", "class2"].map((slot) => ({
      updateOne: {
        filter: { subject, slot },
        update: { $setOnInsert: { studentIds: [] } },
        upsert: true,
      },
    })),
  );
  if (slots.length) await SubjectClass.bulkWrite(slots, { ordered: false });
  await Class.updateMany(
    { slot: { $exists: false } },
    { $set: { slot: "class1" } },
  );
  if (!settings.classEnrollmentMigrated) {
    const activeStudents = await Student.find({
      active: true,
      registrationStatus: { $ne: "pending" },
    }).select("_id");
    const activeIds = new Set(activeStudents.map((student) => String(student._id)));
    const classes = await Class.find({ studentIds: { $ne: [] } }).select(
      "subject studentIds",
    );
    const bySubject = new Map();
    for (const cls of classes) {
      const ids = bySubject.get(cls.subject) || new Set();
      cls.studentIds
        .filter((id) => activeIds.has(id))
        .forEach((id) => ids.add(id));
      bySubject.set(cls.subject, ids);
    }
    for (const [subject, ids] of bySubject) {
      const enrolled = [...ids];
      if (enrolled.length > 20)
        console.warn(
          `${subject} has ${enrolled.length} existing students; two 10-seat slots cover only 20. Existing class rosters were preserved; review student class slots in Admin > Students.`,
        );
      await Promise.all(
        ["class1", "class2"].map((slot, index) =>
          SubjectClass.updateOne(
            { subject, slot },
            {
              $set: {
                studentIds: enrolled.slice(index * 10, (index + 1) * 10),
              },
            },
            { upsert: true },
          ),
        ),
      );
    }
    settings.classEnrollmentMigrated = true;
    await settings.save();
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
