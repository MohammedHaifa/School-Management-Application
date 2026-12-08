import assert from "node:assert/strict";
import test from "node:test";
import {
  adminInviteLinkParts,
  adminInviteLinkPrefix,
  adminInviteRedirectUrl,
  adminInviteSmsBody,
  adminRegistrationUrl,
  createAdminInviteToken,
  isSmsAlphabetic,
  registrationUrl,
  smsSchoolName,
} from "./admin-invite-sms.js";

const token = "a1b2c3d4e5f67890abcdef1234567890";

test("admin invite SMS uses the fixed redirect link", () => {
  const text = adminInviteSmsBody({
    schoolName: "SSEM School Kadiri",
    expiresInDays: 3,
    token,
    appOrigin: "https://app.eduxsol.com",
  });
  assert.equal(
    text,
    [
      "You're invited to complete registration for SSEM School Kadiri. This one-time link expires in 3 days: https://app.eduxsol.com/reg-redirect?id=a1b2c3d4e5f67890abcdef1234567890",
      "",
      "Regards,",
      "EDZUL-AI SOFTWARE PRIVATE LIMITED",
    ].join("\n"),
  );
  assert.equal(text.includes("/admin-register"), false);
});

test("the static link is read from the environment", () => {
  const env = {
    COMM_SMS_ADMIN_INVITE_URL: "https://app.eduxsol.com/reg-redirect?id=",
    COMM_SMS_FOOTER_NAME: "ACME SCHOOLS PVT LTD",
  };
  assert.equal(adminInviteLinkPrefix(undefined, env), "https://app.eduxsol.com/reg-redirect?id=");
  assert.equal(
    adminInviteLinkPrefix(undefined, { COMM_SMS_ADMIN_INVITE_URL: "https://app.eduxsol.com/reg-redirect?" }),
    "https://app.eduxsol.com/reg-redirect?id=",
  );
  assert.equal(
    adminInviteLinkPrefix(undefined, { COMM_SMS_ADMIN_INVITE_URL: "https://app.eduxsol.com" }),
    "https://app.eduxsol.com/reg-redirect?id=",
  );
  const text = adminInviteSmsBody({
    schoolName: "SSEM School Kadiri",
    expiresInDays: 3,
    token,
    env,
  });
  assert.equal(text.includes(`https://app.eduxsol.com/reg-redirect?id=${token}`), true);
  assert.equal(text.endsWith("Regards,\nACME SCHOOLS PVT LTD"), true);
  assert.equal(text.includes("{#"), false);
});

test("the key maps to the school's existing registration link", () => {
  assert.equal(
    adminInviteRedirectUrl(token, "https://app.eduxsol.com/reg-redirect?"),
    "https://app.eduxsol.com/reg-redirect?id=a1b2c3d4e5f67890abcdef1234567890",
  );
  assert.equal(
    adminInviteRedirectUrl(token, "https://app.eduxsol.com"),
    "https://app.eduxsol.com/reg-redirect?id=a1b2c3d4e5f67890abcdef1234567890",
  );
  assert.equal(
    adminRegistrationUrl("https://school.eduxsol.com", token),
    "https://school.eduxsol.com/admin-register?token=a1b2c3d4e5f67890abcdef1234567890",
  );
  assert.equal(adminRegistrationUrl("https://school.eduxsol.com", "has-hyphen"), null);
});

test("admin invite token is letters and numbers only", () => {
  const created = createAdminInviteToken();
  assert.equal(created.length, 32);
  assert.equal(isSmsAlphabetic(created), true);
  assert.equal(isSmsAlphabetic("a1b2c3d4-e5f6-7890-abcd-ef1234567890"), false);
});

test("school name keeps letters, numbers, and spaces", () => {
  assert.equal(smsSchoolName("SSEM School Kadiri"), "SSEM School Kadiri");
  assert.equal(smsSchoolName("St. Mary's & Co"), "St Marys Co");
  assert.equal(smsSchoolName(""), "School");
});

test("a hyphenated token is refused", () => {
  assert.throws(
    () =>
      adminInviteSmsBody({
        schoolName: "SSEM School Kadiri",
        expiresInDays: 3,
        token: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
        appOrigin: "https://app.eduxsol.com",
      }),
    /letters and numbers/,
  );
});

test("admin, staff, parent, and corporate links share this template", () => {
  assert.deepEqual(
    adminInviteLinkParts("https://school.eduxsol.com/admin-register?token=abc123"),
    { origin: "https://school.eduxsol.com", path: "/admin-register", token: "abc123" },
  );
  assert.deepEqual(
    adminInviteLinkParts("https://rsl.eduxsol.com/parent-register?token=abc123"),
    { origin: "https://rsl.eduxsol.com", path: "/parent-register", token: "abc123" },
  );
  assert.deepEqual(
    adminInviteLinkParts("https://rsl.eduxsol.com/staff-register?token=abc123"),
    { origin: "https://rsl.eduxsol.com", path: "/staff-register", token: "abc123" },
  );
  assert.deepEqual(
    adminInviteLinkParts("https://company.eduxsol.com/corporate-register?token=abc123"),
    { origin: "https://company.eduxsol.com", path: "/corporate-register", token: "abc123" },
  );
  assert.equal(adminInviteLinkParts("https://rsl.eduxsol.com/login?token=abc123"), null);
  assert.equal(
    registrationUrl("https://school.eduxsol.com", "/staff-register", token),
    `https://school.eduxsol.com/staff-register?token=${token}`,
  );
  assert.equal(registrationUrl("https://school.eduxsol.com", "/login", token), null);
});
