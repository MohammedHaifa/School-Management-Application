/**
 * Quick SMS HTTP token-key API (http://136.243.135.116).
 * Docs: Single / bulk / unicode / nontid / DLR / credit.
 */

import { toWhatsAppAddress } from "./phone.js";
import logger from "../../../utils/logger.js";

const DEFAULT_BASE_URL = "http://136.243.135.116";

export function toQuickSmsNumber(raw) {
  const digits = toWhatsAppAddress(raw);
  if (!digits) return null;
  return digits;
}

export function looksUnicode(text) {
  return /[^\u0000-\u00ff]/.test(String(text || ""));
}

function buildQuickSmsUrl({
  baseUrl,
  authenticKey,
  senderId,
  route,
  numbers,
  message,
  templateId,
  useNontid,
}) {
  const root = String(baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const path = useNontid ? "/tokenapi-nontid.php" : "/http-tokenkeyapi.php";
  const params = new URLSearchParams({
    "authentic-key": authenticKey,
    senderid: senderId,
    route: String(route || "1"),
    number: numbers.join(","),
    message,
  });
  if (!useNontid && templateId) params.set("templateid", templateId);
  if (looksUnicode(message)) params.set("unicode", "2");
  return `${root}${path}?${params.toString()}`;
}

function parseQuickSmsResponse(rawText, httpStatus) {
  const text = String(rawText || "").trim();
  let json = null;
  if (text.startsWith("{") || text.startsWith("[")) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }

  const messageId =
    json?.msgid ||
    json?.msg_id ||
    json?.messageId ||
    json?.id ||
    json?.data?.msgid ||
    null;

  const failed =
    httpStatus >= 400 ||
    /invalid|fail|error|denied|unauthor/i.test(text) ||
    json?.status === "error" ||
    json?.error;

  if (failed) {
    return {
      ok: false,
      reason: json?.message || json?.error || text || `Quick SMS HTTP ${httpStatus}`,
      messageId: messageId ? String(messageId) : null,
      raw: text,
    };
  }

  return {
    ok: true,
    reason: null,
    messageId: messageId ? String(messageId) : text.slice(0, 80) || null,
    raw: text,
  };
}

export async function sendQuickSms({
  authenticKey,
  senderId,
  route = "1",
  phone,
  message,
  templateId = null,
  baseUrl = DEFAULT_BASE_URL,
  useNontid = false,
}) {
  const numbers = (Array.isArray(phone) ? phone : [phone])
    .map((value) => toQuickSmsNumber(value))
    .filter(Boolean);

  if (!authenticKey) throw new Error("Quick SMS authentic-key is missing.");
  if (!senderId) throw new Error("Quick SMS senderid is missing.");
  if (!numbers.length) throw new Error("Quick SMS has no valid mobile number.");
  if (!message) throw new Error("Quick SMS message is empty.");

  const url = buildQuickSmsUrl({
    baseUrl,
    authenticKey,
    senderId,
    route,
    numbers,
    message: String(message).slice(0, 1500),
    templateId,
    useNontid,
  });

  const res = await fetch(url, { method: "GET" });
  const rawText = await res.text();
  const parsed = parseQuickSmsResponse(rawText, res.status);

  logger.info?.("Quick SMS send", {
    to: numbers,
    ok: parsed.ok,
    messageId: parsed.messageId,
    status: res.status,
  });

  return parsed;
}

export async function getQuickSmsDeliveryStatus({ authenticKey, messageId, baseUrl = DEFAULT_BASE_URL }) {
  if (!authenticKey || !messageId) return { status: "unknown" };
  const root = String(baseUrl).replace(/\/+$/, "");
  const params = new URLSearchParams({
    "authentic-key": authenticKey,
    msg_id: messageId,
  });
  const res = await fetch(`${root}/http-dlr.php?${params.toString()}`);
  const text = (await res.text()).trim().toLowerCase();
  if (/deliver/.test(text)) return { status: "delivered" };
  if (/fail|undeliver|reject/.test(text)) return { status: "failed" };
  if (/sent|submit|pending/.test(text)) return { status: "sent" };
  return { status: "unknown" };
}

export { buildQuickSmsUrl, parseQuickSmsResponse, DEFAULT_BASE_URL };
