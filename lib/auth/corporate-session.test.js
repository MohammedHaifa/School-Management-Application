import assert from "node:assert/strict";
import test from "node:test";
import {
  isCorporateAccessRevoked,
  isHiddenCorporateEmail,
  mergeCorporateIdentity,
  sessionDisplayEmail,
  sessionDisplayName,
} from "./corporate-session.js";

const person = {
  id: "acting-1",
  fullName: "Asha Rao",
  email: "asha@example.com",
  corporateAdminId: "admin-1",
  corporateId: "corp-1",
  corporateUserId: "person-1",
  corporateName: "North Group",
  tenantId: "school-1",
};

test("a hidden acting address is not the person's email", () => {
  assert.equal(isHiddenCorporateEmail("corporate-acting.a.b@edzul.invalid"), true);
  assert.equal(isHiddenCorporateEmail("asha@example.com"), false);
  assert.equal(sessionDisplayName({ fullName: "Asha Rao", email: "corporate-acting.a.b@edzul.invalid" }), "Asha Rao");
  assert.equal(sessionDisplayEmail({ email: "corporate-acting.a.b@edzul.invalid" }), "");
  assert.equal(sessionDisplayEmail(person), "asha@example.com");
});

test("permissions keep the corporate person and do not wipe a name they omit", () => {
  const merged = mergeCorporateIdentity(person, {
    corporateAdminId: "admin-1",
    corporateId: "corp-1",
    corporateUserId: "person-1",
    fullName: "Asha Rao",
    email: "asha@example.com",
    tenantId: "school-2",
  });
  assert.equal(merged.corporateName, "North Group");
  assert.equal(merged.tenantId, "school-2");
  assert.equal(merged.email, "asha@example.com");
});

test("a hidden email on the permissions payload does not replace the person", () => {
  const merged = mergeCorporateIdentity(person, {
    corporateAdminId: "admin-1",
    email: "corporate-acting.a.b@edzul.invalid",
    fullName: "",
    corporateName: "North Group",
  });
  assert.equal(merged.email, "asha@example.com");
  assert.equal(merged.fullName, "Asha Rao");
});

test("an unchanged permissions payload keeps the same user object", () => {
  assert.equal(
    mergeCorporateIdentity(person, {
      corporateAdminId: "admin-1",
      corporateId: "corp-1",
      corporateUserId: "person-1",
      corporateName: "North Group",
      fullName: "Asha Rao",
      email: "asha@example.com",
      tenantId: "school-1",
    }),
    person,
  );
  assert.equal(mergeCorporateIdentity(person, { email: "asha@example.com" }), person);
});

test("only the corporate revoked code signs the person out", () => {
  assert.equal(isCorporateAccessRevoked(401, { code: "CORPORATE_ACCESS_REVOKED" }), true);
  assert.equal(isCorporateAccessRevoked(401, { message: "Authentication required." }), false);
  assert.equal(isCorporateAccessRevoked(400, { code: "CORPORATE_ACCESS_REVOKED" }), false);
});
