import assert from "node:assert/strict";
import test from "node:test";
import { finalizeSmsBody, smsFooterName, smsOutboundBody } from "./sms-footer.js";
import { fillSmsTemplate, SMS_TEMPLATES, smsTemplateId } from "./sms-templates.js";

const token = "a1b2c3d4e5f67890abcdef1234567890";
const footer = ["", "Regards,", "EDZUL-AI SOFTWARE PRIVATE LIMITED"];

test("an unknown template id is not sent", () => {
  assert.equal(smsTemplateId("missing"), null);
  assert.equal(smsTemplateId(""), null);
});

test("platform SMS templates are named in code", () => {
  assert.equal(typeof SMS_TEMPLATES.adminInvite.shape, "string");
  assert.equal(typeof SMS_TEMPLATES.passwordReset.shape, "string");
  assert.equal(SMS_TEMPLATES.adminInvite.shape.includes("{#urg#}"), false);
  assert.equal(SMS_TEMPLATES.adminInvite.shape.includes("https://app.eduxsol.com/reg-redirect?id={#alp#}"), true);
});

test("admin invite fills the school, the days, and the key", () => {
  const text = fillSmsTemplate("adminInvite", [
    ["alp", "SSEM School Kadiri"],
    ["num", "3"],
    ["alp", token],
  ]);
  assert.equal(
    text,
    [
      `You're invited to complete registration for SSEM School Kadiri. This one-time link expires in 3 days: https://app.eduxsol.com/reg-redirect?id=${token}`,
      ...footer,
    ].join("\n"),
  );
});

test("password reset carries the same footer", () => {
  const text = fillSmsTemplate("passwordReset", [["num", "123456"]]);
  assert.equal(
    text,
    ["Your OTP for resetting your password is 123456. It is valid for 10 minutes.", ...footer].join("\n"),
  );
});

test("the footer name comes from the environment and falls back when blank", () => {
  assert.equal(smsFooterName(undefined, {}), "EDZUL-AI SOFTWARE PRIVATE LIMITED");
  assert.equal(
    smsFooterName(undefined, { COMM_SMS_FOOTER_NAME: "   " }),
    "EDZUL-AI SOFTWARE PRIVATE LIMITED",
  );
  assert.equal(
    smsFooterName(undefined, { COMM_SMS_FOOTER_NAME: "ACME SCHOOLS PVT LTD" }),
    "ACME SCHOOLS PVT LTD",
  );
  const text = fillSmsTemplate("passwordReset", [["num", "123456"]], {
    env: { COMM_SMS_FOOTER_NAME: "ACME SCHOOLS PVT LTD" },
  });
  assert.equal(text.endsWith("Regards,\nACME SCHOOLS PVT LTD"), true);
  assert.equal(finalizeSmsBody(text, { env: { COMM_SMS_FOOTER_NAME: "ACME SCHOOLS PVT LTD" } }), text);
});

test("every outbound SMS gets the footer once", () => {
  const notice = smsOutboundBody({
    title: "Fee reminder",
    body: "Fee payment for Aditi is overdue.",
  });
  assert.equal(
    notice,
    ["Fee reminder", "Fee payment for Aditi is overdue.", ...footer].join("\n"),
  );
  assert.equal(finalizeSmsBody(notice), notice);
});

test("a long Twilio body keeps the footer inside 1500 characters", () => {
  const text = finalizeSmsBody("A".repeat(1800), { limit: 1500 });
  assert.equal(text.length <= 1500, true);
  assert.equal(text.endsWith("Regards,\nEDZUL-AI SOFTWARE PRIVATE LIMITED"), true);
});
