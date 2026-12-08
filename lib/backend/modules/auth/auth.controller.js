import AuthService from "./auth.service.js";
import responseHandler from "../../utils/responseHandler.js";
import { prisma } from "../../lib/prisma.js";
import {
  AUTH_COOKIE_NAME,
  extractAuthToken,
  getAuthCookieOptions,
  getClearAuthCookieOptions,
} from "../../auth/auth-cookie.js";
import { resolveLoginTenantId } from "../../auth/tenant-resolution.js";

class AuthController {
  static async login(req, res) {
    try {
      const identifier = req.body?.identifier ?? req.body?.email ?? req.body?.phone;
      const { password } = req.body;
      // #11: Host/domain (or controlled non-prod UUID header) — never client spoof / first-tenant
      const { tenantId } = await resolveLoginTenantId(req.headers);
      const { token, user } = await AuthService.login(identifier, password, tenantId);

      // Persist session in httpOnly cookie (primary for browsers)
      if (typeof res.cookie === "function") {
        res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
      }

      // Still return token for API clients / in-memory use; cookie is source of truth for web
      return responseHandler(res, "success", { token, user }, "Login successful.");
    } catch (error) {
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async logout(req, res) {
    try {
      const token =
        req.authToken ||
        extractAuthToken(req) ||
        req.headers?.authorization?.split(" ")[1] ||
        null;

      if (token) {
        try {
          await prisma.tokenBlacklist.create({
            data: {
              token,
              expiredAt: new Date(),
            },
          });
        } catch {
          // Blacklist table may reject duplicates; clearing cookie still logs the user out
        }
      }

      if (typeof res.cookie === "function") {
        res.cookie(AUTH_COOKIE_NAME, "", getClearAuthCookieOptions());
      }

      return responseHandler(res, "success", null, "Logout successful.");
    } catch (error) {
      console.log(error);
      // Still clear cookie on error path when possible
      if (typeof res.cookie === "function") {
        res.cookie(AUTH_COOKIE_NAME, "", getClearAuthCookieOptions());
      }
      return responseHandler(res, "fail", null, "Error logging out.");
    }
  }
}

export default AuthController;
