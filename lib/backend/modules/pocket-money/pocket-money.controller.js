import PocketMoneyService from "./pocket-money.service.js";
import responseHandler from "../../utils/responseHandler.js";
import logger from "../../utils/logger.js";

class PocketMoneyController {
  async listWallets(req, res) {
    try {
      const { tenantId } = req.user;
      const wallets = await PocketMoneyService.listWallets(tenantId, req.query || {});
      return responseHandler(res, "success", wallets, "Pocket money wallets retrieved.");
    } catch (error) {
      logger.error("Error listing pocket money wallets:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async getSummary(req, res) {
    try {
      const { tenantId } = req.user;
      const summary = await PocketMoneyService.getSummary(tenantId, req.query || {});
      return responseHandler(res, "success", summary, "Pocket money summary retrieved.");
    } catch (error) {
      logger.error("Error retrieving pocket money summary:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async getWallet(req, res) {
    try {
      const { tenantId } = req.user;
      const wallet = await PocketMoneyService.getWallet(tenantId, req.params.enrollmentId, req.query || {});
      return responseHandler(res, "success", wallet, "Pocket money wallet retrieved.");
    } catch (error) {
      logger.error("Error retrieving pocket money wallet:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async createDeposit(req, res) {
    try {
      const { tenantId, id: userId } = req.user;
      const wallet = await PocketMoneyService.createDeposit(req.body, tenantId, userId);
      return responseHandler(res, "success", wallet, "Deposit recorded.");
    } catch (error) {
      logger.error("Error recording pocket money deposit:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async createDisbursement(req, res) {
    try {
      const { tenantId, id: userId } = req.user;
      const wallet = await PocketMoneyService.createDisbursement(req.body, tenantId, userId);
      return responseHandler(res, "success", wallet, "Pocket money disbursed.");
    } catch (error) {
      logger.error("Error disbursing pocket money:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async voidEntry(req, res) {
    try {
      const { tenantId, id: userId } = req.user;
      const wallet = await PocketMoneyService.voidEntry(req.params.id, req.body, tenantId, userId);
      return responseHandler(res, "success", wallet, "Entry voided.");
    } catch (error) {
      logger.error("Error voiding pocket money entry:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async getMyChildren(req, res) {
    try {
      const { tenantId, id: userId } = req.user;
      const wallets = await PocketMoneyService.getMyChildren(userId, tenantId);
      return responseHandler(res, "success", wallets, "Children pocket money retrieved.");
    } catch (error) {
      logger.error("Error retrieving parent pocket money:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }
}

export default new PocketMoneyController();
