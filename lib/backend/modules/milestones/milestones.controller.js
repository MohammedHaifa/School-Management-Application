import MilestonesService from "./milestones.service.js";
import responseHandler from "../../utils/responseHandler.js";
import logger from "../../utils/logger.js";

function userIdFrom(req) {
  return req.user?.id || req.user?.userId || null;
}

class MilestonesController {
  async listWeeks(req, res) {
    try {
      const { tenantId } = req.user;
      const academicYearId = req.query?.academicYearId;
      if (!academicYearId) {
        return responseHandler(res, "error", null, "academicYearId is required.");
      }
      const weeks = await MilestonesService.listWeeks(tenantId, academicYearId);
      const currentWeekNumber = await MilestonesService.currentWeekNumber(
        tenantId,
        academicYearId
      );
      return responseHandler(
        res,
        "success",
        { weeks, currentWeekNumber },
        "Weeks retrieved."
      );
    } catch (error) {
      logger.error("Error listing weeks:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async syllabusOptions(req, res) {
    try {
      const { tenantId } = req.user;
      const { academicYearId, sectionId, subjectId } = req.query || {};
      if (!academicYearId || !sectionId || !subjectId) {
        return responseHandler(
          res,
          "error",
          null,
          "academicYearId, sectionId, and subjectId are required."
        );
      }
      const data = await MilestonesService.getSyllabusOptions(tenantId, {
        academicYearId,
        sectionId,
        subjectId,
      });
      return responseHandler(res, "success", data, "Syllabus options retrieved.");
    } catch (error) {
      logger.error("Error getting syllabus options:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async listMilestones(req, res) {
    try {
      const { tenantId } = req.user;
      const rows = await MilestonesService.listMilestones(tenantId, req.query || {});
      return responseHandler(res, "success", { rows }, "Milestones retrieved.");
    } catch (error) {
      logger.error("Error listing milestones:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async getMilestone(req, res) {
    try {
      const { tenantId } = req.user;
      const row = await MilestonesService.getMilestone(req.params.id, tenantId);
      if (!row) return responseHandler(res, "error", null, "Milestone not found.");
      return responseHandler(res, "success", row, "Milestone retrieved.");
    } catch (error) {
      logger.error("Error getting milestone:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async upsertMilestone(req, res) {
    try {
      const { tenantId } = req.user;
      const row = await MilestonesService.upsertMilestone(
        req.body,
        tenantId,
        userIdFrom(req)
      );
      return responseHandler(res, "success", row, "Milestone saved.");
    } catch (error) {
      logger.error("Error saving milestone:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async updateMilestone(req, res) {
    try {
      const { tenantId } = req.user;
      const row = await MilestonesService.updateMilestone(
        req.params.id,
        req.body,
        tenantId,
        userIdFrom(req)
      );
      if (!row) return responseHandler(res, "error", null, "Milestone not found.");
      return responseHandler(res, "success", row, "Milestone updated.");
    } catch (error) {
      logger.error("Error updating milestone:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async deleteMilestone(req, res) {
    try {
      const { tenantId } = req.user;
      const ok = await MilestonesService.deleteMilestone(req.params.id, tenantId);
      if (!ok) return responseHandler(res, "error", null, "Milestone not found.");
      return responseHandler(res, "success", null, "Milestone deleted.");
    } catch (error) {
      logger.error("Error deleting milestone:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async getProgress(req, res) {
    try {
      const { tenantId } = req.user;
      const data = await MilestonesService.getProgress(tenantId, req.query || {});
      return responseHandler(res, "success", data, "Progress retrieved.");
    } catch (error) {
      logger.error("Error getting milestone progress:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async getParentThisWeek(req, res) {
    try {
      const { id: userId, tenantId } = req.user;
      const data = await MilestonesService.getParentThisWeek(
        userId,
        tenantId,
        req.query || {}
      );
      return responseHandler(res, "success", data, "This week milestones retrieved.");
    } catch (error) {
      logger.error("Error getting parent milestones:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }
}

export default new MilestonesController();
