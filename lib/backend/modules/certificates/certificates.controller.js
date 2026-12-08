import CertificatesService from "./certificates.service.js";
import responseHandler from "../../utils/responseHandler.js";
import logger from "../../utils/logger.js";

class CertificatesController {
  async list(req, res) {
    try {
      const { tenantId } = req.user;
      const types = await CertificatesService.list(tenantId);
      return responseHandler(res, "success", types, "Certificate types retrieved.");
    } catch (error) {
      logger.error("Error listing certificate types:", error);
      return responseHandler(res, "fail", null, error.message || "Failed to list certificate types.");
    }
  }

  async getById(req, res) {
    try {
      const { tenantId } = req.user;
      const type = await CertificatesService.getById(req.params.id, tenantId);
      if (!type) return responseHandler(res, "fail", null, "Certificate type not found.");
      return responseHandler(res, "success", type, "Certificate type retrieved.");
    } catch (error) {
      logger.error("Error retrieving certificate type:", error);
      return responseHandler(res, "fail", null, error.message || "Failed to retrieve certificate type.");
    }
  }

  async create(req, res) {
    try {
      const { tenantId, userId } = req.user;
      const type = await CertificatesService.create(req.body || {}, tenantId, userId);
      return responseHandler(res, "success", type, "Certificate type created.");
    } catch (error) {
      logger.error("Error creating certificate type:", error);
      return responseHandler(res, "fail", null, error.message || "Failed to create certificate type.");
    }
  }

  async update(req, res) {
    try {
      const { tenantId, userId } = req.user;
      const type = await CertificatesService.update(req.params.id, req.body || {}, tenantId, userId);
      if (!type) return responseHandler(res, "fail", null, "Certificate type not found.");
      return responseHandler(res, "success", type, "Certificate type saved.");
    } catch (error) {
      logger.error("Error updating certificate type:", error);
      return responseHandler(res, "fail", null, error.message || "Failed to save certificate type.");
    }
  }

  async remove(req, res) {
    try {
      const { tenantId } = req.user;
      const deleted = await CertificatesService.remove(req.params.id, tenantId);
      if (!deleted) return responseHandler(res, "fail", null, "Certificate type not found.");
      return responseHandler(res, "success", null, "Certificate type deleted.");
    } catch (error) {
      logger.error("Error deleting certificate type:", error);
      return responseHandler(res, "fail", null, error.message || "Failed to delete certificate type.");
    }
  }
}

export default CertificatesController;
