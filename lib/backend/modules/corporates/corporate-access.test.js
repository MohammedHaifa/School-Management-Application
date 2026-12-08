import assert from "node:assert/strict";
import test from "node:test";
import {
  CORPORATE_ACCESS_MESSAGE,
  CORPORATE_INACTIVE_MESSAGE,
  CORPORATE_SUSPENDED_MESSAGE,
  corporateRecheckSkipped,
  corporateSetupState,
  evaluateCorporateSession,
  isActingUserEmail,
} from "./corporate-access.js";

const acting = {
  adminId: "admin-1",
  corporateId: "corp-1",
  tenantId: "school-1",
  corporateStatus: "active",
  userStatus: "active",
  deletedAt: null,
};

test("a school user with no corporate claim is left alone", () => {
  assert.deepEqual(evaluateCorporateSession({ claimAdminId: null, acting: null }), { ok: true });
});

test("a matching active campus session is allowed", () => {
  assert.deepEqual(
    evaluateCorporateSession({
      claimAdminId: "admin-1",
      claimCorporateId: "corp-1",
      claimTenantId: "school-1",
      acting,
    }),
    { ok: true },
  );
});

test("unlink, a mismatched school, and a hidden user without a claim are refused", () => {
  assert.equal(
    evaluateCorporateSession({ claimAdminId: "admin-1", acting: null }).message,
    CORPORATE_ACCESS_MESSAGE,
  );
  assert.equal(
    evaluateCorporateSession({
      claimAdminId: "admin-1",
      claimTenantId: "school-2",
      acting,
    }).message,
    CORPORATE_ACCESS_MESSAGE,
  );
  assert.equal(
    evaluateCorporateSession({ claimAdminId: null, acting }).message,
    CORPORATE_ACCESS_MESSAGE,
  );
});

test("a suspended corporate or inactive admin is refused", () => {
  assert.equal(
    evaluateCorporateSession({
      claimAdminId: "admin-1",
      claimTenantId: "school-1",
      acting: { ...acting, corporateStatus: "suspended" },
    }).message,
    CORPORATE_SUSPENDED_MESSAGE,
  );
  assert.equal(
    evaluateCorporateSession({
      claimAdminId: "admin-1",
      claimTenantId: "school-1",
      acting: { ...acting, userStatus: "inactive" },
    }).message,
    CORPORATE_INACTIVE_MESSAGE,
  );
});

test("setup state follows the live token", () => {
  const now = new Date("2026-10-04T00:00:00.000Z");
  assert.equal(corporateSetupState(null, null, now), "complete");
  assert.equal(corporateSetupState("tok", "2026-10-05T00:00:00.000Z", now), "pending");
  assert.equal(corporateSetupState("tok", "2026-10-03T00:00:00.000Z", now), "expired");
});

test("login and public setup links skip the campus recheck", () => {
  assert.equal(corporateRecheckSkipped("/api/auth"), true);
  assert.equal(corporateRecheckSkipped("/api/auth/login"), true);
  assert.equal(corporateRecheckSkipped("/api/auth/logout"), true);
  assert.equal(corporateRecheckSkipped("/api/auth/forget-password"), true);
  assert.equal(corporateRecheckSkipped("/api/auth/reset-password-with-otp"), true);
  assert.equal(corporateRecheckSkipped("/api/auth/login/"), true);
  assert.equal(corporateRecheckSkipped("/api/auth/permissions"), false);
  assert.equal(corporateRecheckSkipped("/api/auth/tenant"), false);
  assert.equal(corporateRecheckSkipped("/api/auth/corporate/campuses"), false);
  assert.equal(corporateRecheckSkipped("/api/auth/corporate/dashboard"), false);
  assert.equal(corporateRecheckSkipped("/api/corporates/register"), true);
  assert.equal(corporateRecheckSkipped("/api/corporates/invite/abc"), true);
  assert.equal(corporateRecheckSkipped("/api/corporates"), false);
  assert.equal(corporateRecheckSkipped("/api/students"), false);
  assert.equal(corporateRecheckSkipped("/api/imports/students"), false);
});

test("hidden campus emails stay recognizable after the acting row is gone", () => {
  assert.equal(isActingUserEmail("corporate-acting.admin.school@edzul.invalid"), true);
  assert.equal(isActingUserEmail("person@edzul.invalid"), false);
  assert.equal(isActingUserEmail("corporate-acting.admin.school@example.com"), false);
  assert.equal(isActingUserEmail(null), false);
});
