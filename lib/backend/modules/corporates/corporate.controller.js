import CorporateService from "./corporate.service.js";
import {
  listCorporateCampuses,
  switchCorporateCampus,
  CorporateAccessError,
} from "./corporate-session.js";
import { getMasterDashboard } from "./corporate-dashboard.js";
import responseHandler from "../../utils/responseHandler.js";
import logger from "../../utils/logger.js";
import { WhatsappProvider } from "../communication/providers/whatsapp.provider.js";
import { AUTH_COOKIE_NAME, getAuthCookieOptions } from "../../auth/auth-cookie.js";

const INVITE_CHANNELS = new Set(["sms", "whatsapp", "none"]);

function resolveInviteChannel(raw) {
  return INVITE_CHANNELS.has(raw) ? raw : "sms";
}

function inviteMessage(invite) {
  return {
    title: "Welcome to EduX",
    body: `You're in. This one-time setup link expires in ${invite.expiresInDays} days: ${invite.inviteLink}`,
  };
}

async function sendAdminInvite(channel, invite) {
  if (channel === "none") {
    return { status: "skipped", reason: "Not sent — copy the setup link" };
  }
  if (!invite.adminPhone) {
    return { status: "skipped", reason: "No admin phone" };
  }
  const recipient = { phone: invite.adminPhone, fullName: invite.adminName };
  const message = inviteMessage(invite);
  const metadata = {
    usePlatformCredentials: true,
    whatsappTemplate: "super_admin_welcome",
    inviteLink: invite.inviteLink,
    expiresInDays: invite.expiresInDays,
    schoolName: invite.corporateName,
    recipientName: invite.adminName,
    sourceModule: "corporates",
    sourceEvent: "admin_onboard",
  };
  if (channel === "whatsapp") {
    return new WhatsappProvider().send(recipient, message, metadata);
  }
  const { sendRegistrationLinkSms } = await import("../communication/registration-invite-sms.js");
  return sendRegistrationLinkSms({
    phone: invite.adminPhone,
    fullName: invite.adminName,
    inviteLink: invite.inviteLink,
    expiresInDays: invite.expiresInDays,
    schoolName: invite.corporateName,
  });
}

function publicInvite(invite, channel, delivery) {
  const { token: _token, ...rest } = invite;
  return { ...rest, inviteChannel: channel, delivery };
}

function fail(res, error, fallback) {
  if (error instanceof CorporateAccessError || error?.statusCode === 401) {
    return res.status(401).json({
      status: "fail",
      data: null,
      message: error.message,
      code: error.code || "CORPORATE_ACCESS_REVOKED",
    });
  }
  return responseHandler(res, "fail", null, error.message || fallback);
}

class CorporateController {
  static async list(req, res) {
    try {
      const rows = await CorporateService.list();
      return responseHandler(res, "success", { rows }, "Corporates retrieved.");
    } catch (error) {
      logger.error(`Error listing corporates: ${error.message}`);
      return responseHandler(res, "fail", null, "Failed to retrieve corporates.");
    }
  }

  static async get(req, res) {
    try {
      const corporate = await CorporateService.get(req.params.id);
      if (!corporate) return responseHandler(res, "fail", null, "Corporate not found.");
      return responseHandler(res, "success", corporate, "Corporate retrieved.");
    } catch (error) {
      logger.error(`Error retrieving corporate: ${error.message}`);
      return responseHandler(res, "fail", null, "Failed to retrieve the corporate.");
    }
  }

  static async create(req, res) {
    try {
      const corporate = await CorporateService.create({
        name: req.body?.name,
        createdById: req.user?.userId || null,
      });
      return responseHandler(res, "success", corporate, "Corporate created.");
    } catch (error) {
      logger.error(`Error creating corporate: ${error.message}`);
      return responseHandler(res, "fail", null, error.message || "Failed to create the corporate.");
    }
  }

  static async update(req, res) {
    try {
      const corporate = await CorporateService.update(req.params.id, {
        name: req.body?.name,
        status: req.body?.status,
        updatedById: req.user?.userId || null,
      });
      return responseHandler(res, "success", corporate, "Corporate updated.");
    } catch (error) {
      logger.error(`Error updating corporate: ${error.message}`);
      return responseHandler(res, "fail", null, error.message || "Failed to update the corporate.");
    }
  }

  static async remove(req, res) {
    try {
      await CorporateService.remove(req.params.id);
      return responseHandler(res, "success", null, "Corporate deleted.");
    } catch (error) {
      logger.error(`Error deleting corporate: ${error.message}`);
      return responseHandler(res, "fail", null, error.message || "Failed to delete the corporate.");
    }
  }

  static async linkCampus(req, res) {
    try {
      const corporate = await CorporateService.linkCampus(
        req.params.id,
        req.body?.tenantId,
        req.user?.userId || null,
      );
      return responseHandler(res, "success", corporate, "School linked.");
    } catch (error) {
      logger.error(`Error linking school: ${error.message}`);
      return responseHandler(res, "fail", null, error.message || "Failed to link the school.");
    }
  }

  static async unlinkCampus(req, res) {
    try {
      const corporate = await CorporateService.unlinkCampus(req.params.id, req.params.tenantId);
      return responseHandler(res, "success", corporate, "School unlinked.");
    } catch (error) {
      logger.error(`Error unlinking school: ${error.message}`);
      return responseHandler(res, "fail", null, error.message || "Failed to unlink the school.");
    }
  }

  static async inviteAdmin(req, res) {
    try {
      const { invite } = await CorporateService.inviteAdmin(req.params.id, req.body, {
        headers: req.headers,
        createdById: req.user?.userId || null,
      });
      const channel = resolveInviteChannel(req.body?.inviteChannel);
      let delivery = { status: "skipped", reason: "Not sent" };
      try {
        delivery = await sendAdminInvite(channel, invite);
      } catch (sendError) {
        logger.error(`Corporate invite ${channel} failed: ${sendError.message}`);
        delivery = { status: "failed", reason: sendError.message };
      }
      const corporate = await CorporateService.get(req.params.id);
      return responseHandler(
        res,
        "success",
        { ...corporate, invite: publicInvite(invite, channel, delivery) },
        "Corporate admin invited. Share the one-time setup link.",
      );
    } catch (error) {
      logger.error(`Error inviting corporate admin: ${error.message}`);
      return responseHandler(res, "fail", null, error.message || "Failed to invite the admin.");
    }
  }

  static async resendInvite(req, res) {
    try {
      const { invite } = await CorporateService.resendInvite(req.params.id, req.params.adminId, {
        headers: req.headers,
      });
      const channel = resolveInviteChannel(req.body?.inviteChannel);
      let delivery = { status: "skipped", reason: "Not sent" };
      try {
        delivery = await sendAdminInvite(channel, invite);
      } catch (sendError) {
        logger.error(`Corporate invite resend failed: ${sendError.message}`);
        delivery = { status: "failed", reason: sendError.message };
      }
      return responseHandler(
        res,
        "success",
        { invite: publicInvite(invite, channel, delivery) },
        "Setup link sent again.",
      );
    } catch (error) {
      logger.error(`Error resending corporate invite: ${error.message}`);
      return responseHandler(res, "fail", null, error.message || "Failed to resend the setup link.");
    }
  }

  static async removeAdmin(req, res) {
    try {
      const corporate = await CorporateService.removeAdmin(req.params.id, req.params.adminId);
      return responseHandler(res, "success", corporate, "Corporate admin removed.");
    } catch (error) {
      logger.error(`Error removing corporate admin: ${error.message}`);
      return responseHandler(res, "fail", null, error.message || "Failed to remove the admin.");
    }
  }

  static async validateInvite(req, res) {
    try {
      const result = await CorporateService.validateInvite(req.params.token);
      return responseHandler(res, "success", result, "Token is valid.");
    } catch (error) {
      logger.error(`Error validating corporate invite: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async register(req, res) {
    try {
      const result = await CorporateService.registerAdmin({
        token: req.body?.token,
        password: req.body?.password,
      });
      return responseHandler(res, "success", result, result.message);
    } catch (error) {
      logger.error(`Error registering corporate admin: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async campuses(req, res) {
    try {
      if (!req.user?.corporateAdminId) {
        return responseHandler(res, "fail", null, "This account is not a corporate admin.");
      }
      const data = await listCorporateCampuses({
        corporateAdminId: req.user.corporateAdminId,
        currentTenantId: req.user.tenantId,
      });
      return responseHandler(res, "success", data, "Campuses retrieved.");
    } catch (error) {
      logger.error(`Error listing corporate campuses: ${error.message}`);
      return fail(res, error, "Failed to retrieve campuses.");
    }
  }

  static async dashboard(req, res) {
    try {
      if (!req.user?.corporateAdminId) {
        return responseHandler(res, "fail", null, "This account is not a corporate admin.");
      }
      const data = await getMasterDashboard({
        corporateAdminId: req.user.corporateAdminId,
      });
      return responseHandler(res, "success", data, "Master dashboard retrieved.");
    } catch (error) {
      logger.error(`Error loading master dashboard: ${error.message}`);
      return fail(res, error, "Failed to load the master dashboard.");
    }
  }

  static async switchCampus(req, res) {
    try {
      if (!req.user?.corporateAdminId || !req.user?.corporateUserId) {
        return responseHandler(res, "fail", null, "This account is not a corporate admin.");
      }
      const { token, user } = await switchCorporateCampus({
        corporateAdminId: req.user.corporateAdminId,
        corporateUserId: req.user.corporateUserId,
        tenantId: req.body?.tenantId,
      });
      if (typeof res.cookie === "function") {
        res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
      }
      return responseHandler(res, "success", { token, user }, "Campus switched.");
    } catch (error) {
      logger.error(`Error switching campus: ${error.message}`);
      return fail(res, error, "Failed to switch campus.");
    }
  }
}

export default CorporateController;
