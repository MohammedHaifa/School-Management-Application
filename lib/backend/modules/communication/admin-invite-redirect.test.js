import assert from "node:assert/strict";
import test from "node:test";
import {
  adminRegistrationUrlForKey,
  corporateRegistrationOrigin,
  registrationTargetForKey,
} from "./admin-invite-redirect.js";

const token = "a1b2c3d4e5f67890abcdef1234567890";

function dbFor({ users = [], teachers = [], parents = [] } = {}) {
  return {
    user: {
      findFirst: async ({ where }) => {
        const types = where.userType?.in || [where.userType];
        return (
          users.find(
            (row) => row.registrationToken === where.registrationToken && types.includes(row.userType),
          ) || null
        );
      },
    },
    teacher: {
      findFirst: async ({ where }) =>
        teachers.find((row) => row.registrationToken === where.registrationToken) || null,
    },
    parent: {
      findFirst: async ({ where }) =>
        parents.find((row) => row.registrationToken === where.registrationToken) || null,
    },
  };
}

test("a school admin key opens the school admin registration page", async () => {
  const db = dbFor({
    users: [
      {
        registrationToken: token,
        userType: "tenant",
        tenant: { domain: "rsl.eduxsol.com" },
      },
    ],
  });
  assert.equal(
    await adminRegistrationUrlForKey(token, db),
    `https://rsl.eduxsol.com/admin-register?token=${token}`,
  );
});

test("staff and parent keys open their own registration pages", async () => {
  const staff = dbFor({
    teachers: [{ registrationToken: token, tenant: { domain: "https://rsl.eduxsol.com" } }],
  });
  const parent = dbFor({
    parents: [{ registrationToken: token, tenant: { domain: "rsl.eduxsol.com" } }],
  });
  assert.deepEqual(await registrationTargetForKey(token, staff), {
    origin: "https://rsl.eduxsol.com",
    path: "/staff-register",
    token,
  });
  assert.deepEqual(await registrationTargetForKey(token, parent), {
    origin: "https://rsl.eduxsol.com",
    path: "/parent-register",
    token,
  });
});

test("a corporate key opens corporate registration", async () => {
  const db = dbFor({
    users: [{ registrationToken: token, userType: "corporate", tenant: null }],
  });
  const env = { NEXT_PUBLIC_COMPANY_HOST: "company.eduxsol.com" };
  assert.equal(corporateRegistrationOrigin(env), "https://company.eduxsol.com");
  assert.deepEqual(await registrationTargetForKey(token, db, env), {
    origin: "https://company.eduxsol.com",
    path: "/corporate-register",
    token,
  });
  assert.equal((await registrationTargetForKey(token, db, {})).origin, null);
});

test("a hyphenated key is not a redirect", async () => {
  const db = dbFor({
    users: [{ registrationToken: "a1b2c3d4-e5f6", userType: "tenant", tenant: { domain: "rsl.eduxsol.com" } }],
  });
  assert.equal(await registrationTargetForKey("a1b2c3d4-e5f6", db), null);
});

test("a school key without a domain is not a redirect", async () => {
  const db = dbFor({
    teachers: [{ registrationToken: token, tenant: { domain: "" } }],
  });
  assert.equal(await registrationTargetForKey(token, db), null);
});
