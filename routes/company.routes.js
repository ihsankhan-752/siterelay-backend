import express from "express";
import {
  createCompany,
  getMyCompanies,
  updateCompanyInformation,
  getCompanyMembers,
  removeCompanyMember,
} from "../controllers/company.controller.js";
import { validateMiddleware } from "../middlewares/validate.middleware.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { companyValidatorSchema } from "../validators/company.validator.js";
const router = express.Router();

router.post(
  "/",
  authMiddleware,
  validateMiddleware(companyValidatorSchema),
  createCompany,
);

router.get("/", authMiddleware, getMyCompanies);
router.get("/:companyId/members", authMiddleware, getCompanyMembers);
router.patch("/:companyId", authMiddleware, updateCompanyInformation);
router.delete(
  "/:companyId/members/:memberId",
  authMiddleware,
  removeCompanyMember,
);
export default router;
