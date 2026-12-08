/**
 * Next.js Instrumentation Hook
 *
 * Runs once when the Next.js server starts (dev and production / serverless cold start).
 * Kicks off the configurable RBAC startup bootstrap **without blocking HTTP**.
 *
 * Design (production-grade):
 *   - Do NOT await long DB work here — local + remote Neon latency must not hang the tab.
 *   - Bootstrap: bulk permission catalog + versioned batch refresh of outdated tenants.
 *
 * Configure via env — see docs/deployments.md § Startup bootstrap and .env.example:
 *   STARTUP_BOOTSTRAP=true
 *   STARTUP_SEED_PERMISSIONS=true
 *   STARTUP_REFRESH_DEFAULT_ROLES=true
 *   STARTUP_ROLE_REFRESH_BATCH=25
 *
 * @see https://nextjs.org/docs/app/building-your-application/optimizing/instrumentation
 */
export async function register() {
  // Only run on Node.js runtime (skip edge)
  if (process.env.NEXT_RUNTIME !== 'nodejs') {
    return;
  }

  // Fire-and-forget: never block the server from accepting requests.
  void import('./lib/backend/startup/bootstrap.js')
    .then(({ runStartupBootstrap }) => runStartupBootstrap())
    .catch((error) => {
      console.error(
        '[startup] bootstrap failed to load/run:',
        error instanceof Error ? error.message : error,
      );
    });
}
