import "dotenv/config";

process.env.TZ = process.env.TZ || "Africa/Lagos";

const list = (v) =>
  (v || "")
    .split(",")
    .map((s) => s.trim().replace(/\/$/, ""))
    .filter(Boolean);

export const config = {
  env: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 4000),
  mongoUri: process.env.MONGODB_URI || "",
  jwtSecret: process.env.JWT_SECRET || "",
  clientUrls: list(process.env.CLIENT_URL || "http://localhost:5173"),
  admin: {
    name: process.env.ADMIN_NAME || "Administrator",
    email: (process.env.ADMIN_EMAIL || "").toLowerCase(),
    password: process.env.ADMIN_PASSWORD || "",
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || "",
    apiKey: process.env.CLOUDINARY_API_KEY || "",
    apiSecret: process.env.CLOUDINARY_API_SECRET || "",
    assetEnvironment:
      process.env.CLOUDINARY_ASSET_ENV ||
      (process.env.NODE_ENV === "production" ? "production" : "development"),
    folderMode: (process.env.CLOUDINARY_FOLDER_MODE || "dynamic").toLowerCase(),
  },

  email: {
    resendKey: process.env.RESEND_API_KEY || "",
    from: process.env.EMAIL_FROM || "ExaMentor <onboarding@resend.dev>",
    replyTo: process.env.EMAIL_REPLY_TO || "",
    smtp: {
      host: process.env.SMTP_HOST || "",
      port: Number(process.env.SMTP_PORT || 587),
      user: process.env.SMTP_USER || "",
      pass: process.env.SMTP_PASS || "",
    },
    adminAlert: (
      process.env.ADMIN_ALERT_EMAIL ||
      process.env.ADMIN_EMAIL ||
      ""
    ).toLowerCase(),
    business: (
      process.env.BURHAN_TUTORS_EMAIL ||
      process.env.ADMIN_EMAIL ||
      ""
    ).toLowerCase(),
  },
  cronSecret: process.env.CRON_SECRET || "",
  anthropic: {
    key: process.env.ANTHROPIC_API_KEY || "",
    model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
  },
  uploadDir: process.env.UPLOAD_DIR || "./uploads",
};

export const clientUrl = () => config.clientUrls[0] || "http://localhost:5173";

export function assertConfig() {
  const missing = [];
  if (!config.mongoUri) missing.push("MONGODB_URI");
  if (!config.jwtSecret || config.jwtSecret.length < 24)
    missing.push("JWT_SECRET (at least 24 characters)");
  if (missing.length) {
    console.error(
      `\nMissing required settings in .env: ${missing.join(", ")}\nCopy .env.example to .env and fill them in.\n`,
    );
    process.exit(1);
  }
}
