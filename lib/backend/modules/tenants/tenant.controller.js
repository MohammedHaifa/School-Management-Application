import TenantService from "./tenant.service.js";
import responseHandler from "../../utils/responseHandler.js";
import logger from "../../utils/logger.js";
import { tableColumns } from "../../utils/columns.js";
import { Guard } from "../../rbac/guards.js";
import { WhatsappProvider } from "../communication/providers/whatsapp.provider.js";
import {
  optionalValidPincode,
  requireValidEmail,
  requireValidEntityName,
  requireValidPhone,
} from "../../utils/format-validation.js";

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

function inviteMetadata(invite) {
  return {
    usePlatformCredentials: true,
    whatsappTemplate: "super_admin_welcome",
    inviteLink: invite.inviteLink,
    expiresInDays: invite.expiresInDays,
    schoolName: invite.schoolName,
    recipientName: invite.adminName,
    sourceModule: "tenants",
    sourceEvent: "admin_onboard",
  };
}

/**
 * Company-ops send of the school-admin setup link. Best-effort; never fails onboard.
 */
async function sendAdminInvite(channel, invite) {
  if (channel === "none") {
    return { status: "skipped", reason: "Not sent — copy the setup link" };
  }
  if (!invite.adminPhone) {
    return { status: "skipped", reason: "No admin phone" };
  }

  const recipient = { phone: invite.adminPhone, fullName: invite.adminName };
  const message = inviteMessage(invite);
  const metadata = inviteMetadata(invite);

  if (channel === "whatsapp") {
    return new WhatsappProvider().send(recipient, message, metadata);
  }

  const { sendRegistrationLinkSms } = await import(
    "../communication/registration-invite-sms.js"
  );
  return sendRegistrationLinkSms({
    phone: invite.adminPhone,
    fullName: invite.adminName,
    inviteLink: invite.inviteLink,
    expiresInDays: invite.expiresInDays,
    schoolName: invite.schoolName,
  });
}


class TenantController {
  static async getCurrentTenant(req, res) {
    try {
      await Guard.action(req, "settings:read");
      const tenantId = req.user?.tenantId || req.tenantId;
      if (!req.user?.userId || !tenantId) {
        return responseHandler(res, "fail", null, "Authenticated institute context is required.");
      }

      const tenant = await TenantService.getTenantById(tenantId);
      if (!tenant) {
        return responseHandler(res, "fail", null, "Institute not found.");
      }

      return responseHandler(
        res,
        "success",
        tenant,
        "Institute settings retrieved successfully."
      );
    } catch (error) {
      logger.error(`Error retrieving institute settings: ${error.message}`);
      return responseHandler(res, "fail", null, "Failed to retrieve institute settings.");
    }
  }

  static async updateCurrentTenant(req, res) {
    try {
      await Guard.action(req, "settings:write");
      const tenantId = req.user?.tenantId || req.tenantId;
      if (!req.user?.userId || !tenantId) {
        return responseHandler(res, "fail", null, "Authenticated institute context is required.");
      }

      // Institute users may update profile/contact details only. Subscription,
      // status, domain, and administrator ownership remain company-managed.
      const {
        schoolName,
        caption,
        logo,
        contactAddress,
        contactPhone,
        contactEmail,
        campusLat,
        campusLng,
        campusRadiusMeters,
      } = req.body || {};

      if (!schoolName?.trim() || !contactEmail?.trim()) {
        return responseHandler(res, "fail", null, "Institute name and contact email are required.");
      }
      requireValidEntityName(schoolName, "Institute name");
      requireValidEmail(contactEmail, "Contact email");
      if (contactPhone) requireValidPhone(contactPhone, "Contact phone");
      if (contactAddress?.zip) optionalValidPincode(contactAddress.zip, "Postal code");

      const updated = await TenantService.updateTenant(tenantId, {
        schoolName: schoolName.trim(),
        caption: caption?.trim() || null,
        logo: logo?.trim() || null,
        contactAddress,
        contactPhone: contactPhone?.trim() || "",
        contactEmail: contactEmail.trim(),
        campusLat,
        campusLng,
        campusRadiusMeters,
      });

      return responseHandler(
        res,
        "success",
        updated,
        "Institute settings updated successfully."
      );
    } catch (error) {
      logger.error(`Error updating institute settings: ${error.message}`);
      const message = String(error?.message || "");
      if (
        message.includes("Campus") ||
        message.includes("latitude") ||
        message.includes("longitude") ||
        message.includes("radius")
      ) {
        return responseHandler(res, "fail", null, message);
      }
      return responseHandler(res, "fail", null, "Failed to update institute settings.");
    }
  }

  static async getIdCardTemplate(req, res) {
    try {
      const tenantId = req.user?.tenantId || req.tenantId;
      if (!req.user?.userId || !tenantId) {
        return responseHandler(res, "fail", null, "Authenticated institute context is required.");
      }
      const data = await TenantService.getIdCardTemplate(tenantId);
      if (!data) {
        return responseHandler(res, "fail", null, "Institute not found.");
      }
      return responseHandler(res, "success", data, "ID card template retrieved.");
    } catch (error) {
      logger.error(`Error retrieving ID card template: ${error.message}`);
      return responseHandler(res, "fail", null, "Failed to retrieve ID card template.");
    }
  }

  static async updateIdCardTemplate(req, res) {
    try {
      await Guard.action(req, "settings:write");
      const tenantId = req.user?.tenantId || req.tenantId;
      if (!req.user?.userId || !tenantId) {
        return responseHandler(res, "fail", null, "Authenticated institute context is required.");
      }
      const data = await TenantService.updateIdCardTemplate(tenantId, req.body || {});
      return responseHandler(res, "success", data, "ID card template saved.");
    } catch (error) {
      logger.error(`Error saving ID card template: ${error.message}`);
      return responseHandler(res, "fail", null, "Failed to save ID card template.");
    }
  }

  static async getPrintLetterhead(req, res) {
    try {
      const tenantId = req.user?.tenantId || req.tenantId;
      if (!req.user?.userId || !tenantId) {
        return responseHandler(res, "fail", null, "Authenticated institute context is required.");
      }
      const data = await TenantService.getPrintLetterhead(tenantId);
      if (!data) {
        return responseHandler(res, "fail", null, "Institute not found.");
      }
      return responseHandler(res, "success", data, "Print letterhead retrieved.");
    } catch (error) {
      logger.error(`Error retrieving print letterhead: ${error.message}`);
      return responseHandler(res, "fail", null, "Failed to retrieve print letterhead.");
    }
  }

  static async updatePrintLetterhead(req, res) {
    try {
      await Guard.action(req, "settings:write");
      const tenantId = req.user?.tenantId || req.tenantId;
      if (!req.user?.userId || !tenantId) {
        return responseHandler(res, "fail", null, "Authenticated institute context is required.");
      }
      const data = await TenantService.updatePrintLetterhead(tenantId, req.body || {});
      return responseHandler(res, "success", data, "Print letterhead saved.");
    } catch (error) {
      logger.error(`Error saving print letterhead: ${error.message}`);
      return responseHandler(res, "fail", null, "Failed to save print letterhead.");
    }
  }

  static async createTenant(req, res) {
    try {
      const { tenant, invite } = await TenantService.onboardTenant(req.body, {
        headers: req.headers,
      });

      // Invite send is best-effort: tenant + admin are already persisted.
      const inviteChannel = resolveInviteChannel(req.body?.inviteChannel);
      let delivery = { status: "skipped", reason: "Not sent" };
      try {
        delivery = await sendAdminInvite(inviteChannel, invite);
      } catch (sendError) {
        logger.error(`Invite ${inviteChannel} failed for tenant ${tenant.id}: ${sendError.message}`);
        delivery = { status: "failed", reason: sendError.message };
      }

      const { token: _token, ...publicInvite } = invite;
      logger.info(`Tenant and admin user created successfully: ${tenant.id}`);
      return responseHandler(
        res,
        "success",
        {
          ...tenant,
          invite: {
            ...publicInvite,
            inviteChannel,
            delivery,
            ...(inviteChannel === "whatsapp" ? { whatsapp: delivery } : {}),
          },
        },
        "Tenant created. Share the one-time setup link with the school admin."
      );
    } catch (error) {
      logger.error(`Error creating tenant: ${error.message}`);
      return responseHandler(
        res,
        "fail",
        null,
        error.message || "Failed to create tenant."
      );
    }
  }

  static async validateAdminInviteToken(req, res) {
    try {
      const result = await TenantService.validateAdminInviteToken(req.params.token);
      return responseHandler(res, "success", result, "Token is valid.");
    } catch (error) {
      logger.error("Error validating admin invite:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  static async registerAdmin(req, res) {
    try {
      const { token, password } = req.body;
      const result = await TenantService.registerAdmin({ token, password });
      return responseHandler(res, "success", result, result.message);
    } catch (error) {
      logger.error("Error registering school admin:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  static async getAllTenants(req, res) {
    try {
      const tenants = await TenantService.getAllTenants();
      const data = { rows: tenants, columns: tableColumns.tenants };
      return responseHandler(
        res,
        "success",
        data,
        "Tenants retrieved successfully."
      );
    } catch (error) {
      logger.error(`Error retrieving tenants: ${error.message}`);
      return responseHandler(res, "fail", null, "Failed to retrieve tenants.");
    }
  }

  static async getTenantById(req, res) {
    try {
      const tenant = await TenantService.getTenantById(req.params.id);
      if (!tenant) {
        logger.warn(`Tenant not found: ${req.params.id}`);
        return responseHandler(res, "fail", null, "Tenant not found.");
      }
      return responseHandler(
        res,
        "success",
        tenant,
        "Tenant retrieved successfully."
      );
    } catch (error) {
      logger.error(`Error retrieving tenant: ${error.message}`);
      return responseHandler(res, "fail", null, "Failed to retrieve tenant.");
    }
  }

  static async updateTenant(req, res) {
    try {
      const updates = req.body;
      const updated = await TenantService.updateTenant(req.params.id, updates);
      if (!updated) {
        logger.warn(`Tenant not found for update: ${req.params.id}`);
        return responseHandler(res, "fail", null, "Tenant not found.");
      }
      return responseHandler(
        res,
        "success",
        null,
        "Tenant updated successfully."
      );
    } catch (error) {
      logger.error(`Error updating tenant: ${error.message}`);
      return responseHandler(res, "fail", null, "Failed to update tenant.");
    }
  }

  static async deleteTenant(req, res) {
    try {
      const deleted = await TenantService.deleteTenant(req.params.id);
      if (!deleted) {
        logger.warn(`Tenant not found for deletion: ${req.params.id}`);
        return responseHandler(res, "fail", null, "Tenant not found.");
      }
      return responseHandler(
        res,
        "success",
        null,
        "Tenant deleted successfully."
      );
    } catch (error) {
      logger.error(`Error deleting tenant: ${error.message}`);
      return responseHandler(res, "fail", null, "Failed to delete tenant.");
    }
  }

  /**
   * Branding for the signed-in school. Any authenticated tenant user may call
   * this — it is scoped to JWT tenantId, not settings:read.
   */
  static getSessionTenant = async (req, res) => {
    try {
      if (req.user?.userType === "company") {
        return res.status(200).json({
          status: "success",
          data: null,
          message: "Company session has no school brand.",
        });
      }

      const tenantId = req.user?.tenantId || req.tenantId;
      if (!tenantId) {
        return res.status(200).json({
          status: "success",
          data: null,
          message: "No tenant context.",
        });
      }

      const tenant = await TenantService.getTenantById(tenantId);
      if (!tenant) {
        return res.status(404).json({
          status: "fail",
          data: null,
          message: "Tenant not found.",
        });
      }

      return res.status(200).json({
        status: "success",
        data: {
          id: tenant.id,
          schoolName: tenant.schoolName,
          logo: tenant.logo ?? null,
          caption: tenant.caption ?? null,
          domain: tenant.domain ?? null,
          contactAddress: tenant.contactAddress,
          contactPhone: tenant.contactPhone,
          contactEmail: tenant.contactEmail,
          adminEmail: tenant.contactEmail,
          subscriptionPlan: tenant.subscriptionPlan,
          createdAt: tenant.createdAt,
          updatedAt: tenant.updatedAt,
        },
      });
    } catch (error) {
      logger.error("Error in getSessionTenant controller:", error);
      return res
        .status(500)
        .json({ status: "fail", message: "Internal server error" });
    }
  };

  static findPublicSchoolHost = async (req, res) => {
    try {
      const domain = req.query?.domain || req.body?.domain;
      const result = await TenantService.findPublicSchoolHost(domain);
      if (result.error) {
        return res.status(result.error.status).json({ success: false, message: result.error.message });
      }
      return res.status(200).json({ success: true, data: result.school });
    } catch (error) {
      logger.error("Error in findPublicSchoolHost controller:", error);
      return res.status(500).json({ success: false, message: "Internal server error" });
    }
  };

  static getTenantByDomain = async (req, res) => {
    try {
      const { domain } = req.body;

      const tenant = await TenantService.getTenantByDomain(domain);

      if (!tenant) {
        return res
          .status(404)
          .json({ success: false, message: "Tenant not found" });
      }

      return res.status(200).json({ success: true, data: tenant });
    } catch (error) {
      logger.error("Error in getTenantByDomain controller:", error);
      return res
        .status(500)
        .json({ success: false, message: "Internal server error" });
    }
  };

  static async getModuleCatalog(req, res) {
    try {
      const { publicCatalog } = await import("../../../modules/product-modules.js");
      return responseHandler(res, "success", { catalog: publicCatalog() }, "Module catalog retrieved.");
    } catch (error) {
      logger.error(`Error retrieving module catalog: ${error.message}`);
      return responseHandler(res, "fail", null, "Failed to retrieve module catalog.");
    }
  }

  static async getTenantModules(req, res) {
    try {
      const tenantId = req.params.id;
      const tenant = await TenantService.getTenantById(tenantId);
      if (!tenant) {
        return responseHandler(res, "fail", null, "Tenant not found.");
      }
      const { publicCatalog } = await import("../../../modules/product-modules.js");
      const { getEnabledModuleKeys, getModuleUsage } = await import("../entitlements/entitlements.service.js");
      const enabledSet = await getEnabledModuleKeys(tenantId);
      const usage = await getModuleUsage(tenantId);
      return responseHandler(
        res,
        "success",
        { catalog: publicCatalog(), enabled: [...enabledSet], usage },
        "Tenant modules retrieved.",
      );
    } catch (error) {
      logger.error(`Error retrieving tenant modules: ${error.message}`);
      return responseHandler(res, "fail", null, "Failed to retrieve tenant modules.");
    }
  }

  static async replaceTenantModules(req, res) {
    try {
      const tenantId = req.params.id;
      const tenant = await TenantService.getTenantById(tenantId);
      if (!tenant) {
        return responseHandler(res, "fail", null, "Tenant not found.");
      }
      const enabled = Array.isArray(req.body?.enabled) ? req.body.enabled : [];
      const { replaceEnabledModules } = await import("../entitlements/entitlements.service.js");
      const result = await replaceEnabledModules(tenantId, enabled, req.user?.userId ?? null);
      logger.info(
        `Tenant entitlements replaced: tenant=${tenantId} enabled=${result.enabled.join(",")} actor=${req.user?.userId}`,
      );
      return responseHandler(res, "success", result, "Tenant modules updated.");
    } catch (error) {
      if (error.code === "INVALID_MODULE_KEY") {
        return responseHandler(res, "fail", error.details ?? null, error.message);
      }
      logger.error(`Error replacing tenant modules: ${error.message}`);
      return responseHandler(res, "fail", null, "Failed to update tenant modules.");
    }
  }
}

export default TenantController;
