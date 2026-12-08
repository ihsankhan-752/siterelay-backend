import express from "express";
import authRouter from "./auth.routes.js";
import companyRouter from "./company.routes.js";
import invitationRouter from "./invitation.routes.js";
import projectRouter from "./project.routes.js";
import projectMembershipRouter from "./project.membership.routes.js";
import taskRouter from "./task.routes.js";
import attachmentRouter from "./attachment.routes.js";
import commentRouter from "./comment.routes.js";
import progressReportRouter from "./progress.report.routes.js";
import notificationRouter from "./notification.routes.js";
const router = express.Router();

router.use("/auth", authRouter);
router.use("/companies", companyRouter);
router.use("/invitations", invitationRouter);
router.use("/", projectRouter);
router.use("/", projectMembershipRouter);
router.use("/", taskRouter);
router.use("/", attachmentRouter);
router.use("/", commentRouter);
router.use("/", progressReportRouter);
router.use("/notifications", notificationRouter);

export default router;
