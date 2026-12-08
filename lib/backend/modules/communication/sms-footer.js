/**
 * DLT requires this footer on every SMS. The name is the registered entity.
 * COMM_SMS_FOOTER_NAME overrides it. An empty value uses the default.
 */
export const DEFAULT_SMS_FOOTER_NAME = "EDZUL-AI SOFTWARE PRIVATE LIMITED";

export function smsFooterName(override, env = process.env) {
  const raw = override === undefined ? env.COMM_SMS_FOOTER_NAME : override;
  const name = String(raw ?? "")
    .replace(/[\r\n]+/g, " ")
    .trim();
  if (!name) return DEFAULT_SMS_FOOTER_NAME;
  if (name.includes("{#")) {
    throw new Error("SMS footer name must be fixed text.");
  }
  return name;
}

export function smsFooterBlock(name = smsFooterName()) {
  return `Regards,\n${name}`;
}

/**
 * Append the common footer once. `limit` keeps that footer inside a carrier cap.
 */
export function finalizeSmsBody(body, options = {}) {
  const footer = smsFooterBlock(smsFooterName(options.footerName, options.env));
  const tail = `\n\n${footer}`;
  let text = String(body ?? "").trim();
  if (text.endsWith(footer)) {
    text = text.slice(0, -footer.length).trimEnd();
  }
  const limit = options.limit;
  if (limit && text.length + tail.length > limit) {
    const room = Math.max(0, limit - tail.length);
    text = text.slice(0, room).trimEnd();
  }
  if (!text) {
    return limit && footer.length > limit ? footer.slice(0, limit) : footer;
  }
  const full = `${text}${tail}`;
  return limit && full.length > limit ? full.slice(0, limit) : full;
}

/** Title plus body, then the common footer. */
export function smsOutboundBody(message, options = {}) {
  const content = message?.body || message?.message || "";
  const text = message?.title ? `${message.title}\n${content}` : String(content);
  return finalizeSmsBody(text, options);
}
