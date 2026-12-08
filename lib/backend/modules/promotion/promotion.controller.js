import PromotionService from "./promotion.service.js";
import responseHandler from "../../utils/responseHandler.js";
import logger from "../../utils/logger.js";

function tenantIdOf(req) {
  return req.tenantId || req.user?.tenantId;
}

function userIdOf(req) {
  return req.user?.id || req.user?.userId || null;
}

class PromotionController {
  async getPathway(req, res) {
    try {
      const pathway = await PromotionService.getPathway(tenantIdOf(req));
      return responseHandler(res, "success", { rows: pathway }, "Grade pathway retrieved.");
    } catch (error) {
      logger.error(`Error loading grade pathway: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async savePathway(req, res) {
    try {
      const pathway = await PromotionService.savePathway(
        tenantIdOf(req),
        req.body?.items || req.body?.pathway || [],
      );
      return responseHandler(res, "success", { rows: pathway }, "Grade pathway saved.");
    } catch (error) {
      logger.error(`Error saving grade pathway: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async preview(req, res) {
    try {
      const preview = await PromotionService.preview(
        tenantIdOf(req),
        req.query.sourceYearId || req.query.sourceAcademicYearId,
      );
      return responseHandler(res, "success", preview, "Promotion preview retrieved.");
    } catch (error) {
      logger.error(`Error previewing promotion: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async apply(req, res) {
    try {
      const summary = await PromotionService.apply(tenantIdOf(req), userIdOf(req), req.body || {});
      return responseHandler(res, "success", summary, "Students promoted.");
    } catch (error) {
      logger.error(`Error applying promotion: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }
}

export default new PromotionController();
