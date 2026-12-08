/**
 * Lifecycle of a corporate against the local database.
 * Creates throwaway schools named "Proof School ..." and deletes them.
 * Does not send SMS. Does not touch a real school.
 */
import assert from "node:assert/strict";
import crypto from "crypto";
import test from "node:test";
import jwt from "jsonwebtoken";
import { prisma } from "../../lib/prisma.js";
import { AuditLogger } from "../../rbac/audit.js";
import { RoleResolver } from "../../rbac/role-resolver.js";
import AuthService from "../auth/auth.service.js";
import UserService from "../user/user.service.js";
import CorporateController from "./corporate.controller.js";
import CorporateService from "./corporate.service.js";
import {
  CorporateAccessError,
  attemptCorporateSchoolLogin,
  assertCorporateSession,
  listCorporateCampuses,
  openCorporateSchoolSession,
  switchCorporateCampus,
} from "./corporate-session.js";

const PROOF_SCHOOL = "Proof School ";
const PROOF_CORPORATE = "Proof Corporate ";

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    cookies: [],
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    cookie(name, value, options) {
      this.cookies.push({ name, value, options });
      return this;
    },
  };
}

async function rejects(fn, pattern, statusCode) {
  await assert.rejects(fn, (error) => {
    assert.match(error.message, pattern);
    if (statusCode) assert.equal(error.statusCode, statusCode);
    return true;
  });
}

async function sweepProofRows() {
  const tenants = await prisma.tenant.findMany({
    where: { schoolName: { startsWith: PROOF_SCHOOL }, domain: null },
    select: { id: true },
  });
  const tenantIds = tenants.map((row) => row.id);
  const corporates = await prisma.corporate.findMany({
    where: { name: { startsWith: PROOF_CORPORATE } },
    select: { id: true },
  });
  const corporateIds = corporates.map((row) => row.id);

  if (tenantIds.length || corporateIds.length) {
    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          { action: "corporate.proof" },
          ...(tenantIds.length ? [{ tenantId: { in: tenantIds } }] : []),
        ],
      },
    });
  } else {
    await prisma.auditLog.deleteMany({ where: { action: "corporate.proof" } });
  }

  if (corporateIds.length) {
    await prisma.corporate.deleteMany({ where: { id: { in: corporateIds } } });
  }
  await prisma.user.deleteMany({
    where: { userType: "corporate", email: { startsWith: "proof-admin-" } },
  });
  if (tenantIds.length) {
    await prisma.tenant.deleteMany({ where: { id: { in: tenantIds } } });
  }
}

async function withHost(hostType, fn) {
  const previous = process.env.NEXT_PUBLIC_HOST_TYPE;
  process.env.NEXT_PUBLIC_HOST_TYPE = hostType;
  try {
    return await fn();
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_HOST_TYPE;
    else process.env.NEXT_PUBLIC_HOST_TYPE = previous;
  }
}

test("corporate campus lifecycle", { timeout: 180_000 }, async () => {
  assert.ok(process.env.JWT_SECRET, "JWT_SECRET is required");
  await sweepProofRows();
  const tenantsAtStart = await prisma.tenant.count();
  const usersAtStart = await prisma.user.count();
  const corporatesAtStart = await prisma.corporate.count();
  const stamp = Date.now();
  const phone = `9${String(stamp).slice(-9)}`;
  const phone2 = `8${String(stamp).slice(-9)}`;
  const email = `proof-admin-${stamp}@example.invalid`;
  const email2 = `proof-admin-2-${stamp}@example.invalid`;
  const password = "Secret123";

  try {
    const schoolA = await prisma.tenant.create({
      data: {
        schoolName: `${PROOF_SCHOOL}A ${stamp}`,
        contactAddress: { city: "Proof City" },
      },
      select: { id: true },
    });
    const schoolB = await prisma.tenant.create({
      data: { schoolName: `${PROOF_SCHOOL}B ${stamp}` },
      select: { id: true },
    });
    const schoolC = await prisma.tenant.create({
      data: { schoolName: `${PROOF_SCHOOL}C ${stamp}` },
      select: { id: true },
    });

    const created = await CorporateService.create({ name: `${PROOF_CORPORATE}${stamp}` });
    assert.equal(created.campusCount, 0);
    assert.equal(created.adminCount, 0);
    const renamed = await CorporateService.update(created.id, { name: `${PROOF_CORPORATE}Renamed ${stamp}` });
    assert.equal(renamed.name, `${PROOF_CORPORATE}Renamed ${stamp}`);
    await rejects(
      () => CorporateService.update(created.id, { status: "paused" }),
      /active, inactive, or suspended/,
    );

    const linked = await CorporateService.linkCampus(created.id, schoolA.id);
    assert.equal(linked.campuses.length, 1);
    assert.equal(linked.campuses[0].city, "Proof City");
    assert.ok(linked.campuses[0].linkedAt);
    await CorporateService.linkCampus(created.id, schoolB.id);

    const other = await CorporateService.create({ name: `${PROOF_CORPORATE}Other ${stamp}` });
    await rejects(
      () => CorporateService.linkCampus(other.id, schoolA.id),
      /already belongs to a corporate/,
    );
    await rejects(
      () => CorporateService.linkCampus(created.id, crypto.randomUUID()),
      /School not found/,
    );
    assert.equal(await CorporateService.get(crypto.randomUUID()), null);

    const invited = await CorporateService.inviteAdmin(created.id, {
      fullName: "Proof Admin",
      email,
      phone: `+91 ${phone}`,
      inviteChannel: "sms",
    });
    const loginId = invited.admin.userId;
    const adminId = invited.admin.id;
    assert.equal(invited.admin.setup, "pending");
    assert.equal(invited.invite.expiresInDays, 3);
    assert.equal(invited.admin.phone, `91${phone}`);
    assert.equal(JSON.stringify(invited.corporate).includes(invited.invite.token), false);
    assert.match(invited.invite.inviteLink, /\/corporate-register\?token=/);

    await rejects(
      () =>
        CorporateService.inviteAdmin(created.id, {
          fullName: "Proof Duplicate",
          email,
          phone: `7${String(stamp).slice(-9)}`,
        }),
      /email already exists/,
    );
    await rejects(
      () =>
        CorporateService.inviteAdmin(created.id, {
          fullName: "Proof Duplicate",
          email: `proof-admin-dup-${stamp}@example.invalid`,
          phone,
        }),
      /phone number already exists/,
    );

    const schoolStaff = await prisma.user.create({
      data: {
        tenantId: schoolA.id,
        fullName: "Proof School",
        email: `proof-school-${stamp}@example.invalid`,
        phone: `91${phone}`,
        password: "not-used",
        userType: "tenant",
      },
      select: { id: true },
    });
    await assertCorporateSession({ userId: schoolStaff.id, tenantId: schoolA.id, userType: "tenant" });
    const schoolWins = await UserService.findPasswordResetUser(phone, schoolA.id, {
      id: true,
      userType: true,
    });
    assert.equal(schoolWins.id, schoolStaff.id);
    assert.equal(schoolWins.userType, "tenant");
    await prisma.user.delete({ where: { id: schoolStaff.id } });

    const pendingReset = await UserService.findPasswordResetUser(phone, schoolA.id, {
      id: true,
      userType: true,
      registrationToken: true,
    });
    assert.equal(pendingReset.id, loginId);
    assert.equal(pendingReset.userType, "corporate");
    assert.ok(pendingReset.registrationToken);
    assert.equal(
      await UserService.findPasswordResetUser(phone, schoolC.id, { id: true }),
      null,
    );

    await rejects(
      () => attemptCorporateSchoolLogin({ loginId: email, password, tenantId: schoolA.id, byEmail: true }),
      /one-time invite/,
    );

    await prisma.user.update({
      where: { id: loginId },
      data: { registrationTokenExp: new Date(Date.now() - 60_000) },
    });
    await rejects(() => CorporateService.validateInvite(invited.invite.token), /expired/);
    const resent = await CorporateService.resendInvite(created.id, adminId);
    assert.notEqual(resent.invite.token, invited.invite.token);
    await rejects(() => CorporateService.validateInvite(invited.invite.token), /Invalid or expired/);
    const valid = await CorporateService.validateInvite(resent.invite.token);
    assert.equal(valid.email, email);
    assert.equal(valid.corporateName, `${PROOF_CORPORATE}Renamed ${stamp}`);
    assert.equal(valid.password, undefined);

    const registered = await CorporateService.registerAdmin({
      token: resent.invite.token,
      password,
    });
    assert.equal(registered.email, email);
    await rejects(() => CorporateService.resendInvite(created.id, adminId), /already finished/);
    await rejects(
      () => CorporateService.registerAdmin({ token: resent.invite.token, password: "Secret123" }),
      /Invalid or expired/,
    );

    const session = await attemptCorporateSchoolLogin({
      loginId: email,
      password,
      tenantId: schoolA.id,
      byEmail: true,
    });
    const payload = jwt.verify(session.token, process.env.JWT_SECRET);
    assert.equal(payload.userType, "tenant");
    assert.equal(payload.tenantId, schoolA.id);
    assert.equal(payload.corporateUserId, loginId);
    assert.equal(payload.corporateAdminId, adminId);
    assert.equal(payload.email, email);
    assert.equal(payload.fullName, "Proof Admin");
    assert.notEqual(payload.userId, loginId);
    assert.match(session.user.email, /@/);
    assert.equal(session.user.corporateName, `${PROOF_CORPORATE}Renamed ${stamp}`);
    await assertCorporateSession(payload);
    await rejects(
      () => assertCorporateSession({ userId: payload.userId, tenantId: schoolA.id }),
      /no longer available/,
      401,
    );

    const acting = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { email: true, userType: true, tenantId: true, phone: true },
    });
    assert.equal(acting.userType, "tenant");
    assert.equal(acting.tenantId, schoolA.id);
    assert.equal(acting.phone, null);
    assert.match(acting.email, /^corporate-acting\..+@edzul\.invalid$/);
    assert.equal(await prisma.teacher.count({ where: { userId: payload.userId } }), 0);

    const visible = await UserService.getAllUsers(schoolA.id);
    assert.equal(visible.some((user) => user.id === payload.userId), false);
    await rejects(
      () => UserService.updateUser(payload.userId, { fullName: "Hacked" }),
      /managed by the corporate/,
    );
    await rejects(() => UserService.deleteUser(payload.userId), /managed by the corporate/);

    const { AudienceResolver } = await import("../communication/audience-resolver.js");
    const audience = new AudienceResolver();
    const everyone = await audience.resolve({}, schoolA.id);
    assert.equal(everyone.some((person) => person.userId === payload.userId), false);
    const schoolAdmins = await audience.resolve(
      { targetRoles: [{ roleId: payload.roleIds[0] }] },
      schoolA.id,
    );
    assert.equal(schoolAdmins.some((person) => person.userId === payload.userId), false);
    const CommunicationController = (await import("../communication/communication.controller.js")).default;
    const searchRes = mockRes();
    await CommunicationController.searchUsers(
      { query: { q: "Proof Admin" }, tenantId: schoolA.id },
      searchRes,
    );
    assert.equal(searchRes.statusCode, 200);
    assert.equal(searchRes.body.data.some((user) => user.id === payload.userId || user.email === acting.email), false);

    const { Guard } = await import("../../rbac/guards.js");
    const { corporateSessionDenial } = await import("./corporate-session.js");
    const liveImport = await Guard.action(
      {
        headers: { authorization: `Bearer ${session.token}` },
        url: "http://school.local/api/imports/students",
        nextUrl: { pathname: "/api/imports/students" },
      },
      "imports:execute",
    );
    assert.equal(liveImport, undefined);
    assert.equal(
      await corporateSessionDenial({ nextUrl: { pathname: "/api/auth/login" } }, payload, "/api/auth/login"),
      null,
    );

    const audit = await AuditLogger.log(
      {
        tenantId: schoolA.id,
        headers: {},
        user: {
          userId: payload.userId,
          email,
          tenantId: schoolA.id,
          corporateUserId: loginId,
          corporateAdminId: adminId,
        },
      },
      "corporate.proof",
      "Corporate",
      created.id,
      { note: "proof" },
    );
    assert.equal(audit.actorId, loginId);
    assert.equal(audit.details.actingUserId, payload.userId);
    assert.equal(audit.details.corporateAdminId, adminId);

    const authContext = await RoleResolver.getAuthContext({
      user: {
        userId: payload.userId,
        email: payload.email,
        fullName: payload.fullName,
        tenantId: payload.tenantId,
        userType: "tenant",
        roleIds: payload.roleIds,
        permVersion: payload.permVersion,
        corporateAdminId: payload.corporateAdminId,
        corporateId: payload.corporateId,
        corporateUserId: payload.corporateUserId,
        corporateName: `${PROOF_CORPORATE}Renamed ${stamp}`,
      },
    });
    assert.equal(authContext.user.corporateUserId, loginId);
    assert.equal(authContext.user.corporateName, `${PROOF_CORPORATE}Renamed ${stamp}`);
    assert.ok(authContext.permissions.includes("admin:super"));
    assert.equal(authContext.roles.some((role) => role.name === "School Admin"), true);

    assert.equal(
      await attemptCorporateSchoolLogin({
        loginId: email,
        password: "Wrong123",
        tenantId: schoolA.id,
        byEmail: true,
      }),
      null,
    );
    const byPhone = await attemptCorporateSchoolLogin({
      loginId: phone,
      password,
      tenantId: schoolA.id,
      byEmail: false,
    });
    assert.equal(byPhone.user.userId, payload.userId);

    await withHost("tenant", async () => {
      const signedIn = await AuthService.login(email, password, schoolA.id);
      assert.equal(signedIn.user.tenantId, schoolA.id);
      assert.notEqual(signedIn.user.userId, loginId);
      await rejects(
        () => AuthService.login(acting.email, password, schoolA.id),
        /corporate admin email or phone/,
      );
    });
    await withHost("company", async () => {
      await rejects(() => AuthService.login(email, password, schoolA.id), /Invalid email, phone, or password/);
    });

    const campuses = await listCorporateCampuses({
      corporateAdminId: adminId,
      currentTenantId: schoolA.id,
    });
    assert.equal(campuses.campuses.length, 2);
    assert.equal(campuses.campuses.find((row) => row.tenantId === schoolA.id).current, true);
    assert.equal(campuses.campuses.find((row) => row.tenantId === schoolA.id).city, "Proof City");
    assert.equal(campuses.campuses.find((row) => row.tenantId === schoolB.id).current, false);

    const switched = await switchCorporateCampus({
      corporateAdminId: adminId,
      corporateUserId: loginId,
      tenantId: schoolB.id,
    });
    const payloadB = jwt.verify(switched.token, process.env.JWT_SECRET);
    assert.equal(payloadB.tenantId, schoolB.id);
    assert.notEqual(payloadB.userId, payload.userId);
    assert.equal(payloadB.corporateUserId, loginId);
    await assertCorporateSession(payloadB);

    const switchRes = mockRes();
    await CorporateController.switchCampus(
      {
        body: { tenantId: schoolA.id },
        user: {
          corporateAdminId: adminId,
          corporateUserId: loginId,
          tenantId: schoolB.id,
        },
      },
      switchRes,
    );
    assert.equal(switchRes.statusCode, 200);
    assert.equal(switchRes.body.data.user.tenantId, schoolA.id);
    assert.equal(switchRes.cookies[0]?.name, "auth_token");
    assert.equal(switchRes.cookies[0]?.value, switchRes.body.data.token);
    await switchCorporateCampus({
      corporateAdminId: adminId,
      corporateUserId: loginId,
      tenantId: schoolB.id,
    });
    const notAdmin = mockRes();
    await CorporateController.campuses({ user: { userId: payload.userId, tenantId: schoolA.id } }, notAdmin);
    assert.equal(notAdmin.statusCode, 400);
    assert.match(notAdmin.body.message, /not a corporate admin/);

    await UserService.updatePassword(payload.userId, password, "Secret456");
    assert.equal(
      await attemptCorporateSchoolLogin({
        loginId: email,
        password,
        tenantId: schoolB.id,
        byEmail: true,
      }),
      null,
    );
    const changed = await attemptCorporateSchoolLogin({
      loginId: email,
      password: "Secret456",
      tenantId: schoolB.id,
      byEmail: true,
    });
    assert.equal(changed.user.corporateUserId, loginId);

    await prisma.user.update({ where: { id: loginId }, data: { status: "inactive" } });
    await rejects(
      () => openCorporateSchoolSession({ userId: loginId, tenantId: schoolB.id }),
      /not active/,
      401,
    );
    await rejects(() => assertCorporateSession(payloadB), /not active/, 401);
    await rejects(
      () => listCorporateCampuses({ corporateAdminId: adminId, currentTenantId: schoolB.id }),
      /not active/,
      401,
    );
    await prisma.user.update({ where: { id: loginId }, data: { status: "active" } });
    await assertCorporateSession(payloadB);

    const secondRes = mockRes();
    await CorporateController.inviteAdmin(
      {
        params: { id: created.id },
        body: {
          fullName: "Proof Admin Two",
          email: email2,
          phone: `+91 ${phone2}`,
          inviteChannel: "none",
        },
        headers: {},
        user: {},
      },
      secondRes,
    );
    assert.equal(secondRes.statusCode, 200);
    assert.equal(secondRes.body.data.invite.token, undefined);
    assert.equal(secondRes.body.data.invite.delivery.status, "skipped");
    assert.equal(secondRes.body.data.adminCount, 2);
    const token2 = new URL(secondRes.body.data.invite.inviteLink).searchParams.get("token");
    const second = await prisma.user.findFirst({
      where: { email: email2, userType: "corporate" },
      select: { id: true, phone: true },
    });
    assert.equal(second.phone, `91${phone2}`);
    await CorporateService.registerAdmin({ token: token2, password: "Secret789" });
    const secondSession = await attemptCorporateSchoolLogin({
      loginId: phone2,
      password: "Secret789",
      tenantId: schoolA.id,
      byEmail: false,
    });
    assert.equal(secondSession.user.corporateUserId, second.id);
    assert.notEqual(secondSession.user.userId, second.id);
    const afterRemove = await CorporateService.removeAdmin(
      created.id,
      secondRes.body.data.admins.find((admin) => admin.email === email2).id,
    );
    assert.equal(afterRemove.admins.some((admin) => admin.email === email2), false);
    assert.equal(await prisma.user.findUnique({ where: { id: second.id } }), null);
    assert.equal(
      await attemptCorporateSchoolLogin({
        loginId: email2,
        password: "Secret789",
        tenantId: schoolA.id,
        byEmail: true,
      }),
      null,
    );

    await CorporateService.unlinkCampus(created.id, schoolA.id);
    assert.equal(await prisma.user.findUnique({ where: { id: payload.userId } }), null);
    await rejects(() => assertCorporateSession(payload), /no longer available/, 401);
    const revokedImport = await Guard.action(
      {
        headers: { authorization: `Bearer ${session.token}` },
        url: "http://school.local/api/imports/students",
        nextUrl: { pathname: "/api/imports/students" },
      },
      "imports:execute",
    );
    assert.equal(revokedImport?.code, "CORPORATE_ACCESS_REVOKED");
    assert.equal(revokedImport?.statusCode, 401);
    assert.equal(await corporateSessionDenial({}, payload, "/api/auth/login"), null);
    assert.equal(await corporateSessionDenial({}, payload, "/api/auth/logout"), null);
    assert.equal(await corporateSessionDenial({}, payload, "/api/auth/forget-password"), null);
    assert.equal(await corporateSessionDenial({}, payload, "/api/auth/reset-password-with-otp"), null);
    await assertCorporateSession(payloadB);
    assert.equal(await UserService.findPasswordResetUser(phone, schoolA.id, { id: true }), null);
    const stillOnB = await UserService.findPasswordResetUser(phone, schoolB.id, { id: true, userType: true });
    assert.equal(stillOnB.id, loginId);
    assert.equal(stillOnB.userType, "corporate");
    await rejects(
      () =>
        switchCorporateCampus({
          corporateAdminId: adminId,
          corporateUserId: loginId,
          tenantId: schoolA.id,
        }),
      /not part of your corporate/,
    );
    const unlinkRes = mockRes();
    await CorporateController.switchCampus(
      {
        body: { tenantId: schoolA.id },
        user: { corporateAdminId: adminId, corporateUserId: loginId, tenantId: schoolB.id },
      },
      unlinkRes,
    );
    assert.equal(unlinkRes.statusCode, 400);
    assert.match(unlinkRes.body.message, /not part of your corporate/);
    const last = await prisma.corporateLastCampus.findUnique({ where: { adminId } });
    assert.equal(last.tenantId, schoolB.id);

    await CorporateService.update(created.id, { status: "suspended" });
    await rejects(() => assertCorporateSession(payloadB), /suspended/, 401);
    await rejects(
      () => openCorporateSchoolSession({ userId: loginId, tenantId: schoolB.id }),
      /suspended/,
      401,
    );
    const suspendedRes = mockRes();
    await CorporateController.campuses(
      { user: { corporateAdminId: adminId, corporateUserId: loginId, tenantId: schoolB.id } },
      suspendedRes,
    );
    assert.equal(suspendedRes.statusCode, 401);
    assert.match(suspendedRes.body.message, /suspended/);

    await CorporateService.remove(created.id);
    await CorporateService.remove(other.id);
    assert.equal(await prisma.corporate.findUnique({ where: { id: created.id } }), null);
    assert.equal(await prisma.user.findUnique({ where: { id: loginId } }), null);
    assert.equal(await prisma.user.findUnique({ where: { id: payloadB.userId } }), null);
    assert.equal(
      await prisma.corporateActingUser.count({ where: { adminId } }),
      0,
    );
    assert.equal(await prisma.corporateCampus.count({ where: { tenantId: schoolB.id } }), 0);
  } finally {
    try {
      await sweepProofRows();
      assert.equal(await prisma.tenant.count(), tenantsAtStart);
      assert.equal(await prisma.user.count(), usersAtStart);
      assert.equal(await prisma.corporate.count(), corporatesAtStart);
    } finally {
      await prisma.$disconnect();
    }
  }
});
