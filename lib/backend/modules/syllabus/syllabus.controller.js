import SyllabusService from "./syllabus.service.js";
import responseHandler from "../../utils/responseHandler.js";
import logger from "../../utils/logger.js";

function userIdFrom(req) {
  return req.user?.id || req.user?.userId || null;
}

class SyllabusController {
  async listPlans(req, res) {
    try {
      const { tenantId } = req.user;
      const rows = await SyllabusService.listPlans(tenantId, req.query || {});
      return responseHandler(res, "success", { rows }, "Syllabus plans retrieved.");
    } catch (error) {
      logger.error("Error listing syllabus plans:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async getPlan(req, res) {
    try {
      const { tenantId } = req.user;
      const plan = await SyllabusService.getPlanById(req.params.id, tenantId);
      if (!plan) return responseHandler(res, "error", null, "Syllabus plan not found.");
      return responseHandler(res, "success", plan, "Syllabus plan retrieved.");
    } catch (error) {
      logger.error("Error getting syllabus plan:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async createPlan(req, res) {
    try {
      const { tenantId } = req.user;
      const plan = await SyllabusService.createPlan(req.body, tenantId, userIdFrom(req));
      return responseHandler(res, "success", plan, "Syllabus plan created.");
    } catch (error) {
      logger.error("Error creating syllabus plan:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async updatePlan(req, res) {
    try {
      const { tenantId } = req.user;
      const plan = await SyllabusService.updatePlan(
        req.params.id,
        req.body,
        tenantId,
        userIdFrom(req)
      );
      if (!plan) return responseHandler(res, "error", null, "Syllabus plan not found.");
      return responseHandler(res, "success", plan, "Syllabus plan updated.");
    } catch (error) {
      logger.error("Error updating syllabus plan:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async deletePlan(req, res) {
    try {
      const { tenantId } = req.user;
      const ok = await SyllabusService.deletePlan(req.params.id, tenantId);
      if (!ok) return responseHandler(res, "error", null, "Syllabus plan not found.");
      return responseHandler(res, "success", null, "Syllabus plan deleted.");
    } catch (error) {
      logger.error("Error deleting syllabus plan:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async addUnit(req, res) {
    try {
      const { tenantId } = req.user;
      const unit = await SyllabusService.addUnit(
        req.params.planId,
        req.body,
        tenantId,
        userIdFrom(req)
      );
      return responseHandler(res, "success", unit, "Unit added.");
    } catch (error) {
      logger.error("Error adding syllabus unit:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async updateUnit(req, res) {
    try {
      const { tenantId } = req.user;
      const unit = await SyllabusService.updateUnit(
        req.params.unitId,
        req.body,
        tenantId,
        userIdFrom(req)
      );
      if (!unit) return responseHandler(res, "error", null, "Unit not found.");
      return responseHandler(res, "success", unit, "Unit updated.");
    } catch (error) {
      logger.error("Error updating syllabus unit:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async deleteUnit(req, res) {
    try {
      const { tenantId } = req.user;
      const ok = await SyllabusService.deleteUnit(req.params.unitId, tenantId);
      if (!ok) return responseHandler(res, "error", null, "Unit not found.");
      return responseHandler(res, "success", null, "Unit deleted.");
    } catch (error) {
      logger.error("Error deleting syllabus unit:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async addTopic(req, res) {
    try {
      const { tenantId } = req.user;
      const topic = await SyllabusService.addTopic(
        req.params.unitId,
        req.body,
        tenantId,
        userIdFrom(req)
      );
      return responseHandler(res, "success", topic, "Topic added.");
    } catch (error) {
      logger.error("Error adding syllabus topic:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async updateTopic(req, res) {
    try {
      const { tenantId } = req.user;
      const topic = await SyllabusService.updateTopic(
        req.params.topicId,
        req.body,
        tenantId,
        userIdFrom(req)
      );
      if (!topic) return responseHandler(res, "error", null, "Topic not found.");
      return responseHandler(res, "success", topic, "Topic updated.");
    } catch (error) {
      logger.error("Error updating syllabus topic:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async updateTopicStatus(req, res) {
    try {
      const { tenantId } = req.user;
      const uid = userIdFrom(req);
      const topicRow = await SyllabusService.getTopicWithPlan(req.params.topicId, tenantId);
      if (!topicRow) return responseHandler(res, "error", null, "Topic not found.");

      // Progress-only callers: ensure assignment (write users already passed write/progress gate)
      await SyllabusService.assertCanProgressPlan(topicRow.unit.planId, tenantId, uid);

      const topic = await SyllabusService.updateTopic(
        req.params.topicId,
        { status: req.body?.status },
        tenantId,
        uid
      );
      return responseHandler(res, "success", topic, "Topic status updated.");
    } catch (error) {
      logger.error("Error updating topic status:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async deleteTopic(req, res) {
    try {
      const { tenantId } = req.user;
      const ok = await SyllabusService.deleteTopic(req.params.topicId, tenantId);
      if (!ok) return responseHandler(res, "error", null, "Topic not found.");
      return responseHandler(res, "success", null, "Topic deleted.");
    } catch (error) {
      logger.error("Error deleting syllabus topic:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async listTitleTags(req, res) {
    try {
      const { tenantId } = req.user;
      const tags = await SyllabusService.listTitleTags(tenantId, req.query || {});
      return responseHandler(res, "success", { rows: tags }, "Title tags retrieved.");
    } catch (error) {
      logger.error("Error listing title tags:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async getParentSyllabus(req, res) {
    try {
      const { id: userId, tenantId } = req.user;
      const result = await SyllabusService.getParentSyllabus(userId, tenantId, {
        enrollmentId: req.query?.enrollmentId,
      });
      return responseHandler(res, "success", result, "Children syllabus retrieved.");
    } catch (error) {
      logger.error("Error getting parent syllabus:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }
}

export default new SyllabusController();
