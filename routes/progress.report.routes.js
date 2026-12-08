import express from "express";

import {
  createProgressReport,
  submitProgressReport,
  reviewProgressReport,
  resubmitProgressReport,
} from "../controllers/progress.report.controller.js";

import { authMiddleware } from "../middlewares/auth.middleware.js";
import { verifyProjectAccess } from "../middlewares/project.access.middleware.js";

const router = express.Router();

router.post(
  "/companies/:cId/projects/:pId/progress-reports",
  authMiddleware,
  verifyProjectAccess(),
  createProgressReport,
);

router.post(
  "/companies/:cId/projects/:pId/progress-reports/:reportId/submit",
  authMiddleware,
  verifyProjectAccess(),
  submitProgressReport,
);

router.post(
  "/companies/:cId/projects/:pId/progress-reports/:reportId/review",
  authMiddleware,
  verifyProjectAccess(),
  reviewProgressReport,
);

router.post(
  "/companies/:cId/projects/:pId/progress-reports/:reportId/resubmit",
  authMiddleware,
  verifyProjectAccess(),
  resubmitProgressReport,
);

export default router;
