import responseHandler from "../../utils/responseHandler.js"
import logger from "../../utils/logger.js"
import * as ReferralsService from "./referrals.service.js"

class ReferralsController {
  async listReferrals(req, res) {
    try {
      const data = await ReferralsService.listReferrals()
      return responseHandler(res, "success", data, "Referrals retrieved.")
    } catch (error) {
      logger.error("Error listing referrals:", error)
      return responseHandler(res, "error", null, error.message || "Failed to load referrals.")
    }
  }

  async createReferralUser(req, res) {
    try {
      const data = await ReferralsService.createReferralUser(req.body || {}, req.user?.userId || null)
      return responseHandler(res, "success", data, "Referral user added.")
    } catch (error) {
      logger.error("Error creating referral user:", error)
      return responseHandler(res, "error", null, error.message || "Failed to add referral user.")
    }
  }

  async setTenantReferrers(req, res) {
    try {
      const data = await ReferralsService.setTenantReferrers(
        req.params.tenantId,
        req.body?.referralUserIds,
        req.user?.userId || null,
      )
      return responseHandler(res, "success", data, "Tenant referrals saved.")
    } catch (error) {
      logger.error("Error saving tenant referrals:", error)
      return responseHandler(res, "error", null, error.message || "Failed to save tenant referrals.")
    }
  }
}

export default new ReferralsController()
