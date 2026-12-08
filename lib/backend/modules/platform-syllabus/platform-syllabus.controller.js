import PlatformSyllabusService from "./platform-syllabus.service.js";
import responseHandler from "../../utils/responseHandler.js";
import logger from "../../utils/logger.js";

function rejectIfNotCompany(req, res) {
  if (req.user?.userType !== "company") {
    responseHandler(res, "fail", null, "Company access only.");
    return true;
  }
  return false;
}

class PlatformSyllabusController {
  async list(req, res) {
    try {
      if (rejectIfNotCompany(req, res)) return;
      const rows = await PlatformSyllabusService.listSyllabi();
      return responseHandler(res, "success", { rows }, "Syllabi retrieved.");
    } catch (error) {
      logger.error("Error listing platform syllabi:", error);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async get(req, res) {
    try {
      if (rejectIfNotCompany(req, res)) return;
      const row = await PlatformSyllabusService.getSyllabus(req.params.id);
      if (!row) return responseHandler(res, "fail", null, "Syllabus not found.");
      return responseHandler(res, "success", row, "Syllabus retrieved.");
    } catch (error) {
      logger.error("Error getting platform syllabus:", error);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async create(req, res) {
    try {
      if (rejectIfNotCompany(req, res)) return;
      const row = await PlatformSyllabusService.createSyllabus(req.body);
      return responseHandler(res, "success", row, "Syllabus created.");
    } catch (error) {
      logger.error("Error creating platform syllabus:", error);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async update(req, res) {
    try {
      if (rejectIfNotCompany(req, res)) return;
      const row = await PlatformSyllabusService.updateSyllabus(req.params.id, req.body);
      return responseHandler(res, "success", row, "Syllabus updated.");
    } catch (error) {
      logger.error("Error updating platform syllabus:", error);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async remove(req, res) {
    try {
      if (rejectIfNotCompany(req, res)) return;
      await PlatformSyllabusService.deleteSyllabus(req.params.id);
      return responseHandler(res, "success", null, "Syllabus deleted.");
    } catch (error) {
      logger.error("Error deleting platform syllabus:", error);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async createGrade(req, res) {
    try {
      if (rejectIfNotCompany(req, res)) return;
      const row = await PlatformSyllabusService.createGrade(req.params.id, req.body);
      return responseHandler(res, "success", row, "Grade created.");
    } catch (error) {
      logger.error("Error creating platform grade:", error);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async getGrade(req, res) {
    try {
      if (rejectIfNotCompany(req, res)) return;
      const row = await PlatformSyllabusService.getGrade(req.params.gradeId || req.params.id);
      if (!row) return responseHandler(res, "fail", null, "Grade not found.");
      return responseHandler(res, "success", row, "Grade retrieved.");
    } catch (error) {
      logger.error("Error getting platform grade:", error);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async updateGrade(req, res) {
    try {
      if (rejectIfNotCompany(req, res)) return;
      const row = await PlatformSyllabusService.updateGrade(req.params.gradeId || req.params.id, req.body);
      return responseHandler(res, "success", row, "Grade updated.");
    } catch (error) {
      logger.error("Error updating platform grade:", error);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async removeGrade(req, res) {
    try {
      if (rejectIfNotCompany(req, res)) return;
      await PlatformSyllabusService.deleteGrade(req.params.gradeId || req.params.id);
      return responseHandler(res, "success", null, "Grade deleted.");
    } catch (error) {
      logger.error("Error deleting platform grade:", error);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async createSubject(req, res) {
    try {
      if (rejectIfNotCompany(req, res)) return;
      const row = await PlatformSyllabusService.createSubject(req.params.gradeId || req.params.id, req.body);
      return responseHandler(res, "success", row, "Subject created.");
    } catch (error) {
      logger.error("Error creating platform subject:", error);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async getSubject(req, res) {
    try {
      if (rejectIfNotCompany(req, res)) return;
      const row = await PlatformSyllabusService.getSubject(req.params.subjectId || req.params.id);
      if (!row) return responseHandler(res, "fail", null, "Subject not found.");
      return responseHandler(res, "success", row, "Subject retrieved.");
    } catch (error) {
      logger.error("Error getting platform subject:", error);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async updateSubject(req, res) {
    try {
      if (rejectIfNotCompany(req, res)) return;
      const row = await PlatformSyllabusService.updateSubject(req.params.subjectId || req.params.id, req.body);
      return responseHandler(res, "success", row, "Subject updated.");
    } catch (error) {
      logger.error("Error updating platform subject:", error);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async removeSubject(req, res) {
    try {
      if (rejectIfNotCompany(req, res)) return;
      await PlatformSyllabusService.deleteSubject(req.params.subjectId || req.params.id);
      return responseHandler(res, "success", null, "Subject deleted.");
    } catch (error) {
      logger.error("Error deleting platform subject:", error);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async createUnit(req, res) {
    try {
      if (rejectIfNotCompany(req, res)) return;
      const row = await PlatformSyllabusService.createUnit(req.params.subjectId || req.params.id, req.body);
      return responseHandler(res, "success", row, "Unit created.");
    } catch (error) {
      logger.error("Error creating platform unit:", error);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async updateUnit(req, res) {
    try {
      if (rejectIfNotCompany(req, res)) return;
      const row = await PlatformSyllabusService.updateUnit(req.params.unitId || req.params.id, req.body);
      return responseHandler(res, "success", row, "Unit updated.");
    } catch (error) {
      logger.error("Error updating platform unit:", error);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async removeUnit(req, res) {
    try {
      if (rejectIfNotCompany(req, res)) return;
      await PlatformSyllabusService.deleteUnit(req.params.unitId || req.params.id);
      return responseHandler(res, "success", null, "Unit deleted.");
    } catch (error) {
      logger.error("Error deleting platform unit:", error);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async createTopic(req, res) {
    try {
      if (rejectIfNotCompany(req, res)) return;
      const row = await PlatformSyllabusService.createTopic(req.params.unitId || req.params.id, req.body);
      return responseHandler(res, "success", row, "Topic created.");
    } catch (error) {
      logger.error("Error creating platform topic:", error);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async updateTopic(req, res) {
    try {
      if (rejectIfNotCompany(req, res)) return;
      const row = await PlatformSyllabusService.updateTopic(req.params.topicId || req.params.id, req.body);
      return responseHandler(res, "success", row, "Topic updated.");
    } catch (error) {
      logger.error("Error updating platform topic:", error);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  async removeTopic(req, res) {
    try {
      if (rejectIfNotCompany(req, res)) return;
      await PlatformSyllabusService.deleteTopic(req.params.topicId || req.params.id);
      return responseHandler(res, "success", null, "Topic deleted.");
    } catch (error) {
      logger.error("Error deleting platform topic:", error);
      return responseHandler(res, "fail", null, error.message);
    }
  }
}

export default PlatformSyllabusController;
