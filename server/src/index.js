import { config, assertConfig } from "./config.js";
assertConfig();

import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import { connectDb, bootstrapFirstRun } from "./db.js";
import { requireAuth } from "./middleware/auth.js";
import { router as authRouter } from "./routes/auth.js";
import { router as adminRouter } from "./routes/admin.js";
import { router as workRouter } from "./routes/work.js";
import { startScheduler, runJobs } from "./services/jobs.js";
import { storageProvider } from "./lib/storage.js";
import { emailProvider } from "./lib/email.js";
import { ensureStudentPayments } from "./services/finance.js";

// A background library failing must never take the API down.
process.on("unhandledRejection", (e) =>
  console.error("Unhandled rejection:", e),
);
process.on("uncaughtException", (e) => console.error("Uncaught exception:", e));

const app = express();
app.set("trust proxy", 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(compression());
app.use(
  cors({
    origin: (origin, cb) =>
      !origin || config.clientUrls.includes(origin)
        ? cb(null, true)
        : cb(new Error("Origin not allowed")),
    allowedHeaders: ["Content-Type", "Authorization", "x-cron-secret"],
  }),
);
if (config.env !== "test")
  app.use(morgan(config.env === "production" ? "combined" : "dev"));
app.use(express.json({ limit: "1mb" }));

app.get("/healthz", (_req, res) =>
  res.json({
    ok: true,
    db: mongoose.connection.readyState === 1,
    storage: storageProvider,
    email: emailProvider,
  }),
);

app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60e3,
    limit: 600,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);
app.use(
  "/api/auth/login",
  rateLimit({
    windowMs: 15 * 60e3,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many attempts. Try again later." },
  }),
);
app.use(
  "/api/auth/forgot",
  rateLimit({
    windowMs: 60 * 60e3,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests. Try again later." },
  }),
);
app.use(
  "/api/auth/register",
  rateLimit({
    windowMs: 60 * 60e3,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many registration attempts. Try again later." },
  }),
);

// Called by an outside scheduler when the host sleeps (see .env.example)
app.post("/api/cron/run", async (req, res, next) => {
  try {
    if (
      !config.cronSecret ||
      req.headers["x-cron-secret"] !== config.cronSecret
    ) {
      return res.status(401).json({ error: "Unauthorised" });
    }

    const result = await runJobs();

    res.json({
      ok: true,
      skipped: result.skipped || false,
      message: result.skipped
        ? "A scheduled job is already running."
        : "Scheduled jobs completed successfully.",
      timestamp: new Date().toISOString(),
    });
  } catch (e) {
    next(e);
  }
});

app.use("/api/auth", authRouter);
app.use("/api/admin", requireAuth, adminRouter);
app.use("/api", requireAuth, workRouter);

app.use("/api", (_req, res) => res.status(404).json({ error: "Not found." }));
app.use((err, _req, res, _next) => {
  if (err.name === "MulterError")
    return res.status(400).json({
      error:
        err.code === "LIMIT_FILE_SIZE"
          ? "That photo is too large (8 MB maximum)."
          : "Upload problem. Try again.",
    });
  if (err.name === "CastError")
    return res.status(404).json({ error: "Not found." });
  if (err.code === 11000)
    return res.status(409).json({ error: "That already exists." });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    error:
      status >= 500
        ? "Something went wrong on our side. Please try again."
        : err.message,
  });
});

await connectDb();
await bootstrapFirstRun();
await ensureStudentPayments();
app.listen(config.port, "0.0.0.0", () => {
  console.log(
    `ExaMentor API on port ${config.port} | storage: ${storageProvider} | email: ${emailProvider}`,
  );

  if (storageProvider === "local") {
    console.warn(
      "Files are stored on local disk. Add Cloudinary keys in .env for production.",
    );
  }

  if (emailProvider === "console") {
    console.warn(
      "Email is not configured: emails are printed to this console. Add RESEND_API_KEY in .env.",
    );
  }
});
startScheduler();
