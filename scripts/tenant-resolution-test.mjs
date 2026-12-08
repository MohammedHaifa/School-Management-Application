#!/usr/bin/env node
/**
 * Tenant resolution unit tests (issue #11) — no DB required.
 * Exact host[:port] match; no port stripping of stored domains.
 */

import path from "path";
import { fileURLToPath, pathToFileURL } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

const {
  requestHostKey,
  domainLookupCandidates,
  schoolHostInput,
  originForStoredDomain,
  hostnameFromHeaders,
  asTenantUuid,
  bindRequestTenant,
} = await import(
  pathToFileURL(path.join(root, "lib/backend/auth/tenant-resolution.js")).href
);

const {
  resolveTenantIdForUser,
  isCompanyUser,
} = await import(
  pathToFileURL(path.join(root, "lib/backend/auth/company-boundary.js")).href
);

const failures = [];
const passes = [];

function pass(msg) {
  passes.push(msg);
  console.log(`  ✓ ${msg}`);
}

function fail(msg) {
  failures.push(msg);
  console.error(`  ✗ ${msg}`);
}

function assert(cond, msg) {
  if (cond) pass(msg);
  else fail(msg);
}

const SCHOOL_A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const SCHOOL_B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

console.log("\n=== 1. Request host key (keeps port) ===");
{
  assert(requestHostKey("http://localhost:3000") === "localhost:3000", "Origin URL → host:port");
  assert(requestHostKey("https://School.Example.com/path") === "school.example.com", "https URL host (default port omitted by URL API)");
  assert(requestHostKey("localhost:3000") === "localhost:3000", "Host header keeps port");
  assert(requestHostKey("school.example.com") === "school.example.com", "plain host");
  assert(requestHostKey(null) === null, "null host");
  assert(
    hostnameFromHeaders({ origin: "http://localhost:3000", host: "ignored" }) === "localhost:3000",
    "prefers Origin host:port",
  );
  assert(
    hostnameFromHeaders({ host: "localhost:3000" }) === "localhost:3000",
    "Host header with port",
  );
}

console.log("\n=== 2. Domain lookup candidates ===");
{
  const fromOrigin = domainLookupCandidates("http://localhost:3000");
  assert(fromOrigin.includes("http://localhost:3000"), "keeps full origin");
  assert(fromOrigin.includes("localhost:3000"), "includes host:port");
  const fromHost = domainLookupCandidates("localhost:3000");
  assert(fromHost.includes("http://localhost:3000"), "host expands to http origin form");
}

console.log("\n=== 3. UUID guard ===");
{
  assert(asTenantUuid(SCHOOL_A) === SCHOOL_A, "accepts UUID");
  assert(asTenantUuid("Greenfield High") === null, "rejects school name");
}

console.log("\n=== 4. bindRequestTenant — company ===");
{
  const r = bindRequestTenant({
    user: { userType: "company", tenantId: null },
    hostTenantId: SCHOOL_A,
    headerTenantId: SCHOOL_B,
  });
  assert(r.tenantId === null && r.source === "company", "company always null");
  assert(isCompanyUser({ userType: "company" }) === true, "isCompanyUser");
}

console.log("\n=== 5. bindRequestTenant — JWT cannot be switched ===");
{
  const r = bindRequestTenant({
    user: { userType: "tenant", tenantId: SCHOOL_A },
    hostTenantId: SCHOOL_B,
    headerTenantId: SCHOOL_B,
  });
  assert(r.tenantId === SCHOOL_A && r.source === "jwt", "JWT wins over host and header");
}

console.log("\n=== 6. bindRequestTenant — unauthenticated host only ===");
{
  const r = bindRequestTenant({
    user: null,
    hostTenantId: SCHOOL_A,
    headerTenantId: SCHOOL_B,
  });
  assert(r.tenantId === SCHOOL_A && r.source === "host", "host preferred; header ignored");

  const noHost = bindRequestTenant({
    user: null,
    hostTenantId: null,
    headerTenantId: SCHOOL_A,
  });
  assert(noHost.tenantId === null && noHost.source === "none", "header alone never grants tenant");
}

console.log("\n=== 7. resolveTenantIdForUser ===");
{
  assert(
    resolveTenantIdForUser({ userType: "company", tenantId: null }, SCHOOL_A) === null,
    "company ignores header",
  );
  assert(
    resolveTenantIdForUser({ userType: "tenant", tenantId: SCHOOL_A }, SCHOOL_B) === SCHOOL_A,
    "tenant JWT only",
  );
  assert(resolveTenantIdForUser(null, SCHOOL_A) === null, "unauthenticated: no header");
}

console.log("\n=== 8. EduX school-host input ===");
{
  const short = schoolHostInput("rsl");
  assert(short.ok === false, "rejects a subdomain label");
  const full = schoolHostInput("https://RSL.eduxsol.com/login");
  assert(full.ok === true && full.host === "rsl.eduxsol.com", "pasted URL keeps the full host, lowercased");
  assert(full.ok && full.candidates.includes("https://rsl.eduxsol.com"), "candidates include the https origin form");
  const www = schoolHostInput("www.rsl.eduxsol.com");
  assert(www.ok === true && www.host === "www.rsl.eduxsol.com", "does not strip www");
  const local = schoolHostInput("localhost:3000");
  assert(local.ok === true && local.host === "localhost:3000", "keeps a local port");
  assert(originForStoredDomain("rsl.eduxsol.com") === "https://rsl.eduxsol.com", "bare host opens over https");
  assert(originForStoredDomain("http://localhost:3000") === "http://localhost:3000", "stored http origin is kept");
  assert(schoolHostInput("").ok === false, "empty domain is rejected");
}

console.log("\n=== Summary ===");
console.log(`Passed: ${passes.length}, Failed: ${failures.length}`);
if (failures.length) {
  console.error("\nFailures:");
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log("\nAll tenant resolution checks passed.\n");
process.exit(0);
