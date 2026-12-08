import twilio from "twilio";
import logger from "./logger.js";
import { resolveSmsProviderId, SMS_PROVIDERS } from "../modules/communication/providers/sms-config.js";
import { SmsProvider } from "../modules/communication/providers/sms.provider.js";
import { smsTemplateId } from "../modules/communication/sms-templates.js";
import { finalizeSmsBody } from "../modules/communication/sms-footer.js";

/**
 * Legacy helper used by a few services. Honors COMM_SMS_PROVIDER.
 * Twilio path is unchanged; Quick SMS goes through SmsProvider.
 */
export const sendSMS = async (phoneNumber, message, options = {}) => {
  const numbers = Array.isArray(phoneNumber) ? phoneNumber : [phoneNumber];
  const provider = resolveSmsProviderId();
  const templateId = options.templateId || smsTemplateId(options.template);

  if (provider === SMS_PROVIDERS.QUICK_SMS) {
    const sms = new SmsProvider();
    const ids = [];
    for (const phone of numbers) {
      const result = await sms.send(
        { phone },
        { body: message },
        { usePlatformCredentials: true, templateId },
      );
      if (result.status !== "sent") {
        throw new Error(result.reason || "Failed to send SMS via Quick SMS.");
      }
      ids.push(result.providerMessageId);
    }
    return ids;
  }

  try {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const fromNumber = process.env.TWILIO_PHONE_NUMBER;

    if (!accountSid || !authToken || !fromNumber) {
      throw new Error(
        "Twilio environment variables (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER) are not set.",
      );
    }

    const client = twilio(accountSid, authToken);
    const responses = await Promise.all(
      numbers.map((to) =>
        client.messages.create({
          body: finalizeSmsBody(message, { limit: 1500 }),
          from: fromNumber,
          to,
        }),
      ),
    );

    responses.forEach((response) => {
      logger.info("SMS sent successfully", {
        to: response.to,
        sid: response.sid,
        status: response.status,
      });
    });

    return responses.map((response) => response.sid);
  } catch (error) {
    logger.error(
      `Error sending SMS: ${error.status || "Unknown status"} - ${
        error.message || "Unknown error"
      }`,
    );
    throw new Error("Failed to send SMS via Twilio.");
  }
};

export default sendSMS;
