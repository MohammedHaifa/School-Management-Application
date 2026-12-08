import DiaryService from "./diary.service.js";
import responseHandler from "../../utils/responseHandler.js";
import logger from "../../utils/logger.js";

function userIdFrom(req) {
  return req.user?.id || req.user?.userId || null;
}

class DiaryController {
  async listEntries(req, res) {
    try {
      const { tenantId } = req.user;
      const rows = await DiaryService.listEntries(tenantId, req.query || {}, userIdFrom(req));
      return responseHandler(res, "success", { rows }, "Diary entries retrieved.");
    } catch (error) {
      logger.error("Error listing diary entries:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async getEntry(req, res) {
    try {
      const { tenantId } = req.user;
      const entry = await DiaryService.getEntry(req.params.id, tenantId);
      if (!entry) return responseHandler(res, "error", null, "Diary entry not found.");
      return responseHandler(res, "success", entry, "Diary entry retrieved.");
    } catch (error) {
      logger.error("Error getting diary entry:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async createEntry(req, res) {
    try {
      const { tenantId } = req.user;
      const entry = await DiaryService.createEntry(req.body, tenantId, userIdFrom(req));
      return responseHandler(res, "success", entry, "Diary entry created.");
    } catch (error) {
      logger.error("Error creating diary entry:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async updateEntry(req, res) {
    try {
      const { tenantId } = req.user;
      const entry = await DiaryService.updateEntry(
        req.params.id,
        req.body,
        tenantId,
        userIdFrom(req)
      );
      if (!entry) return responseHandler(res, "error", null, "Diary entry not found.");
      return responseHandler(res, "success", entry, "Diary entry updated.");
    } catch (error) {
      logger.error("Error updating diary entry:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async deleteEntry(req, res) {
    try {
      const { tenantId } = req.user;
      const ok = await DiaryService.deleteEntry(req.params.id, tenantId, userIdFrom(req));
      if (!ok) return responseHandler(res, "error", null, "Diary entry not found.");
      return responseHandler(res, "success", null, "Diary entry deleted.");
    } catch (error) {
      logger.error("Error deleting diary entry:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async getParentDiary(req, res) {
    try {
      const { id: userId, tenantId } = req.user;
      const result = await DiaryService.getParentDiary(userId, tenantId, req.query || {});
      return responseHandler(res, "success", result, "Children diary retrieved.");
    } catch (error) {
      logger.error("Error getting parent diary:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async parentAcknowledge(req, res) {
    try {
      const { id: userId, tenantId } = req.user;
      const result = await DiaryService.parentAcknowledge(
        userId,
        tenantId,
        req.params.id || req.params.entryId,
        req.body || {}
      );
      return responseHandler(res, "success", result, "Acknowledgment saved.");
    } catch (error) {
      logger.error("Error acknowledging diary entry:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }
}

export default new DiaryController();
