import SubjectsService from "./subjects.service.js";
import responseHandler from "../../utils/responseHandler.js";
import logger from "../../utils/logger.js";

class SubjectsController {
  static async createSubject(req, res) {
    try {
      const subject = await SubjectsService.createSubject(
        req.body,
        req.tenantId
      );
      logger.info(`Subject created: ${JSON.stringify(subject)}`);
      return responseHandler(
        res,
        "success",
        subject,
        "Subject created successfully."
      );
    } catch (error) {
      logger.error(`Error creating subject: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async getSubjects(req, res) {
    try {
      let subjects = await SubjectsService.getSubjects(req.tenantId, req.query?.courseId);

      // Teachers: only subjects they teach or that appear in their sections
      try {
        const { ScopeResolver } = await import("../../rbac/scope-resolver.js");
        const allowed = await ScopeResolver.getAllowedSubjects(req);
        subjects = ScopeResolver.filterByAllowedIds(subjects, allowed, "id");
      } catch {
        // scope optional
      }

      const result = subjects.map((s) => ({
        ...s,
        courseName: s.course?.courseName || null,
        course: undefined,
      }));
      return responseHandler(
        res,
        "success",
        result,
        "Subjects retrieved successfully."
      );
    } catch (error) {
      logger.error(`Error retrieving subjects: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async getSubjectById(req, res) {
    try {
      const { id } = req.params;
      const subject = await SubjectsService.getSubjectById(id, req.tenantId);
      const result = {
        ...subject,
        courseName: subject.course?.courseName || null,
        course: undefined,
      };
      return responseHandler(
        res,
        "success",
        result,
        "Subject retrieved successfully."
      );
    } catch (error) {
      logger.error(`Error retrieving subject: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async getSubjectsByCourse(req, res) {
    try {
      const courseId = req.params?.courseId || req.query?.courseId;
      let subjects = await SubjectsService.getSubjectsByCourse(
        courseId,
        req.tenantId
      );

      try {
        const { ScopeResolver } = await import("../../rbac/scope-resolver.js");
        const allowed = await ScopeResolver.getAllowedSubjects(req);
        subjects = ScopeResolver.filterByAllowedIds(subjects, allowed, "id");
      } catch {
        // scope optional
      }

      const result = subjects.map((s) => ({
        ...s,
        courseName: s.course?.courseName || null,
        course: undefined,
      }));
      return responseHandler(
        res,
        "success",
        result,
        "Subjects retrieved successfully."
      );
    } catch (error) {
      logger.error(`Error retrieving subjects by course: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async updateSubject(req, res) {
    try {
      const subject = await SubjectsService.updateSubject(
        req.params.id,
        req.body,
        req.tenantId
      );
      const result = {
        ...subject,
        courseName: subject.course?.courseName || null,
        course: undefined,
      };
      logger.info(`Subject updated: ${JSON.stringify(result)}`);
      return responseHandler(
        res,
        "success",
        result,
        "Subject updated successfully."
      );
    } catch (error) {
      logger.error(`Error updating subject: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async deleteSubject(req, res) {
    try {
      await SubjectsService.deleteSubject(req.params.id, req.tenantId);
      logger.info(`Subject deleted: ID=${req.params.id}`);
      return responseHandler(
        res,
        "success",
        null,
        "Subject deleted successfully."
      );
    } catch (error) {
      logger.error(`Error deleting subject: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }
}

export default SubjectsController;
