/**
 * ZAI pipeline identity.
 *
 * MCP tool-calling is the only path. The text-to-Prisma generator,
 * ZAI_MCP fallback, and ZAI_PIPELINE_V2 v1 shell are gone.
 */
export const PIPELINE_VERSION = 3;

/**
 * @returns {3}
 */
export function getPipelineVersion() {
  return PIPELINE_VERSION;
}

/** Learn With Zai. Must match lib/zai/surfaces.ts. Do not derive from LEARN_API_URL. */
export const ZAI_ACADEMICS_ENABLED =
  process.env.NEXT_PUBLIC_ZAI_ACADEMICS_ENABLED === "true" ||
  process.env.NEXT_PUBLIC_ZAI_ACADEMICS_ENABLED === "1";

/** Show raw source rows / query meta in the ZAI UI. Off unless explicitly enabled. */
export function isZaiDebugging() {
  const value = process.env.ZAI_DEBUGGING ?? process.env.NEXT_PUBLIC_ZAI_DEBUGGING;
  return value === "true" || value === "1";
}

/** Option-picker rows must stay visible so "which one?" still works when debug is off. */
export function isZaiDisambiguationRows(data) {
  return (
    Array.isArray(data) &&
    data.length > 0 &&
    data.every((row) => row && typeof row === "object" && (row.option != null || row.name))
  );
}
