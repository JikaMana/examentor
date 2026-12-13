import mongoose from "mongoose";

const { Schema } = mongoose;

// Every relation is stored as the string form of the related _id, so JSON from the API
// keeps the same shape the React app already uses.
const opts = {
  toJSON: {
    versionKey: false,
    transform: (_doc, ret) => {
      ret.id = String(ret._id);
      delete ret._id;
      return ret;
    },
  },
};
const S = (def, o = {}) => new Schema(def, { ...opts, ...o });

export const User = mongoose.model(
  "User",
  S(
    {
      role: {
        type: String,
        enum: ["admin", "tutor", "student", "parent"],
        required: true,
      },
      refId: String,
      name: { type: String, required: true },
      email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
      },
      passwordHash: String,
      approved: { type: Boolean, default: true },
      inviteTokenHash: String,
      inviteExpires: Date,
      resetTokenHash: String,
      resetExpires: Date,
      failedAttempts: { type: Number, default: 0 },
      lockUntil: Date,
      tokenVersion: { type: Number, default: 0 },
      active: { type: Boolean, default: true },
      lastLoginAt: Date,
    },
    { timestamps: true },
  ),
);

export const Student = mongoose.model(
  "Student",
  S(
    {
      name: { type: String, required: true },
      email: { type: String, required: true, lowercase: true, trim: true },
      phone: { type: String, default: "" },
      parentId: { type: String, required: true, index: true },
      subjects: [String],
      plan: { type: String, default: "Full JAMB Package" },
      registrationStatus: {
        type: String,
        enum: ["pending", "approved"],
        default: "approved",
      },
      active: { type: Boolean, default: true },
    },
    { timestamps: true },
  ),
);

export const Parent = mongoose.model(
  "Parent",
  S(
    {
      name: { type: String, required: true },
      phone: String,
      email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
      },
    },
    { timestamps: true },
  ),
);

export const Tutor = mongoose.model(
  "Tutor",
  S(
    {
      name: { type: String, required: true },
      email: { type: String, required: true, lowercase: true, trim: true },
      phone: { type: String, default: "" },
      bankName: { type: String, default: "" },
      accountNumber: { type: String, default: "" },
      accountName: { type: String, default: "" },
      subjects: [String],
      active: { type: Boolean, default: true },
    },
    { timestamps: true },
  ),
);

export const StudentPayment = mongoose.model(
  "StudentPayment",
  S(
    {
      studentId: { type: String, required: true, index: true },
      period: { type: String, required: true },
      amount: { type: Number, required: true, min: 0 },
      status: { type: String, enum: ["paid", "unpaid"], default: "unpaid" },
      paidAt: Date,
      updatedBy: String,
    },
    { timestamps: true },
  ),
);
StudentPayment.schema.index({ studentId: 1, period: 1 }, { unique: true });

export const SubjectClass = mongoose.model(
  "SubjectClass",
  S(
    {
      subject: { type: String, required: true },
      slot: { type: String, enum: ["class1", "class2"], required: true },
      studentIds: { type: [String], default: [] },
    },
    { timestamps: true },
  ),
);
SubjectClass.schema.index({ subject: 1, slot: 1 }, { unique: true });

export const Class = mongoose.model(
  "Class",
  S({
    week: { type: Number, required: true, index: true },
    subject: { type: String, required: true },
    slot: { type: String, enum: ["class1", "class2"], default: "class1" },
    tutorId: { type: String, required: true, index: true },
    start: { type: Date, required: true },
    durationMin: { type: Number, default: 90 },
    topic: { type: String, default: "To be set" },
    studentIds: { type: [String], index: true },
  }),
);

export const Attendance = mongoose.model(
  "Attendance",
  S(
    {
      classId: { type: String, required: true, unique: true },
      markedBy: String,
      markedAt: Date,
      marks: { type: Schema.Types.Mixed, default: {} },
    },
    { minimize: false },
  ),
);

export const Assignment = mongoose.model(
  "Assignment",
  S({
    classId: { type: String, required: true, index: true },
    week: Number,
    subject: String,
    title: { type: String, required: true },
    total: Number,
    deadline: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
  }),
);

export const Submission = mongoose.model(
  "Submission",
  S({
    assignmentId: { type: String, required: true },
    studentId: { type: String, required: true },
    photos: [String],
    submittedAt: { type: Date, default: Date.now },
    late: { type: Boolean, default: false },
    score: { type: Number, default: null },
    total: { type: Number, default: null },
    gradedBy: String,
    gradedAt: Date,
  }),
);
Submission.schema.index({ assignmentId: 1, studentId: 1 }, { unique: true });

export const TestDef = mongoose.model(
  "TestDef",
  S({
    week: { type: Number, required: true, index: true },
    subject: { type: String, required: true },
    title: { type: String, required: true },
    deadline: { type: Date, required: true },
  }),
);

export const MockDef = mongoose.model(
  "MockDef",
  S({
    week: { type: Number, required: true, index: true },
    title: { type: String, required: true },
    date: { type: Date, required: true },
    deadline: { type: Date, required: true },
  }),
);

export const TestResult = mongoose.model(
  "TestResult",
  S({
    defId: { type: String, required: true },
    studentId: { type: String, required: true, index: true },
    type: { type: String, enum: ["weekly", "mock"], required: true },
    subject: String,
    week: Number,
    questions: { type: Number, default: null },
    score: { type: Number, default: null },
    mock: { type: Schema.Types.Mixed, default: undefined },
    uploadedAt: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ["read", "corrected", "unreadable"],
      default: "read",
    },
    readBy: String,
    image: String,
  }),
);
TestResult.schema.index({ defId: 1, studentId: 1 }, { unique: true });

export const Alert = mongoose.model(
  "Alert",
  S({
    type: { type: String, default: "unreadable" },
    testId: String,
    studentId: String,
    at: { type: Date, default: Date.now },
    resolved: { type: Boolean, default: false },
  }),
);

export const EmailLog = mongoose.model(
  "EmailLog",
  S({
    kind: { type: String, required: true },
    studentId: String,
    ref: Number,
    period: String,
    to: String,
    subject: String,
    at: { type: Date, default: Date.now },
    status: { type: String, default: "sent" },
    error: String,
    attempts: { type: Number, default: 1 },
  }),
);
EmailLog.schema.index({ kind: 1, studentId: 1, ref: 1 });

export const Reminder = mongoose.model(
  "Reminder",
  S({
    key: { type: String, required: true, unique: true },
    at: { type: Date, default: Date.now },
  }),
);

export const FileDoc = mongoose.model(
  "File",
  S({
    ownerStudentId: { type: String, index: true },
    kind: String,
    provider: String,
    key: String,
    mime: String,
    size: Number,
    uploadedBy: String,
    createdAt: { type: Date, default: Date.now },
  }),
);

export const Settings = mongoose.model(
  "Settings",
  S({
    key: { type: String, default: "main", unique: true },
    programmeStart: { type: Date, required: true },
    weights: {
      attendance: { type: Number, default: 30 },
      assignments: { type: Number, default: 30 },
      cbt: { type: Number, default: 40 },
    },
    partValues: {
      "1/3": { type: Number, default: 30 },
      "1/2": { type: Number, default: 50 },
      "2/3": { type: Number, default: 75 },
    },
    assignmentDeadlineHours: { type: Number, default: 24 },
    billingStart: { type: String },
    classEnrollmentMigrated: { type: Boolean, default: false },
    subjects: {
      type: [String],
      default: [
        "English",
        "Mathematics",
        "Physics",
        "Chemistry",
        "Biology",
        "Economics",
        "Government",
        "Literature in English",
      ],
    },
    subjectSchedules: {
      type: [
        new Schema(
          {
            subject: { type: String, required: true },
            class1: { type: String, default: "" },
            class2: { type: String, default: "" },
          },
          { _id: false },
        ),
      ],
      default: [
        { subject: "Mathematics", class1: "Monday, 5:30 PM to 6:30 PM", class2: "Friday, 5:00 PM to 6:30 PM" },
        { subject: "Further Mathematics", class1: "Saturday, 9:00 AM to 10:30 AM", class2: "Tuesday, 5:30 PM to 6:30 PM" },
        { subject: "Literature in English", class1: "Saturday, 9:00 AM to 10:30 AM", class2: "Tuesday, 5:30 PM to 6:30 PM" },
        { subject: "English", class1: "Saturday, 11:30 AM to 1:00 PM", class2: "No weekday class. Two online tests a week" },
        { subject: "Biology", class1: "Saturday, 2:00 PM to 3:30 PM", class2: "Tuesday, 7:30 PM to 8:30 PM" },
        { subject: "Chemistry", class1: "Sunday, 2:00 PM to 3:30 PM", class2: "Thursday, 5:30 PM to 6:30 PM" },
        { subject: "Government", class1: "Sunday, 2:00 PM to 3:30 PM", class2: "Thursday, 5:30 PM to 6:30 PM" },
        { subject: "Physics", class1: "Sunday, 4:30 PM to 6:00 PM", class2: "Wednesday, 5:30 PM to 6:30 PM" },
        { subject: "Economics", class1: "Sunday, 4:30 PM to 6:00 PM", class2: "Wednesday, 5:30 PM to 6:30 PM" },
      ],
    },
  }),
);
