/**
 * Conversation history hygiene for LLM calls.
 * Keep turns short; never ship result tables into the model context.
 */

/**
 * @param {Array<{ role?: string, content?: string }>} history
 * @param {{ maxMessages?: number, maxChars?: number }} [opts]
 * @returns {Array<{ role: string, content: string }>}
 */
export function sanitizeConversationHistory(history, opts = {}) {
  const maxMessages = opts.maxMessages ?? 8;
  const maxChars = opts.maxChars ?? 400;

  if (!Array.isArray(history) || !history.length) return [];

  return history
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant'))
    .slice(-maxMessages)
    .map((m) => {
      let content = String(m.content || '').trim();
      // Drop accidental JSON dumps / huge tables pasted into content
      if (content.length > maxChars) {
        content = `${content.slice(0, maxChars)}…`;
      }
      return { role: m.role, content };
    })
    .filter((m) => m.content.length > 0);
}
