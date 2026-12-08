import responseHandler from "../../utils/responseHandler.js"
import logger from "../../utils/logger.js"
import * as BillingService from "./billing.service.js"

class BillingController {
  async listBilling(req, res) {
    try {
      const data = await BillingService.listBilling(req.query || {})
      return responseHandler(res, "success", data, "Billing overview retrieved.")
    } catch (error) {
      logger.error("Error listing billing:", error)
      return responseHandler(res, "error", null, error.message || "Failed to load billing.")
    }
  }

  async getTenantBilling(req, res) {
    try {
      const data = await BillingService.getTenantBilling(req.params.tenantId)
      return responseHandler(res, "success", data, "School billing retrieved.")
    } catch (error) {
      logger.error("Error getting tenant billing:", error)
      return responseHandler(res, "error", null, error.message || "Failed to load school billing.")
    }
  }

  async updateTenantBilling(req, res) {
    try {
      const data = await BillingService.updateTenantBilling(
        req.params.tenantId,
        req.body || {},
        req.user?.userId || null,
      )
      return responseHandler(res, "success", data, "Billing settings saved.")
    } catch (error) {
      logger.error("Error updating tenant billing:", error)
      return responseHandler(res, "error", null, error.message || "Failed to save billing.")
    }
  }

  async getOwnPlanUsage(req, res) {
    try {
      const tenantId = req.user?.tenantId
      if (!tenantId) {
        return responseHandler(res, "error", null, "School context is required.")
      }
      const data = await BillingService.getOwnPlanUsage(tenantId)
      return responseHandler(res, "success", data, "Plan and usage retrieved.")
    } catch (error) {
      logger.error("Error getting own plan usage:", error)
      return responseHandler(res, "error", null, error.message || "Failed to load plan and usage.")
    }
  }

  async recordPayment(req, res) {
    try {
      const data = await BillingService.recordPayment(
        req.params.tenantId,
        req.body || {},
        req.user?.userId || null,
      )
      return responseHandler(res, "success", data, "Payment recorded.")
    } catch (error) {
      logger.error("Error recording billing payment:", error)
      return responseHandler(res, "error", null, error.message || "Failed to record payment.")
    }
  }
}

export default new BillingController()
