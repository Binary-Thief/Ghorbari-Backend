import { env } from '../config/env';
import { logger } from '../utils/logger';

/**
 * SMS delivery abstraction.
 * Plug in your Bangladeshi SMS gateway (SSL Wireless, BulkSMSBD, Twilio, etc.) here.
 */
export async function sendSmsOtp(phone: string, code: string): Promise<void> {
  logger.info('[SMS - DEV/GATEWAY PLACEHOLDER]', {
    to: phone,
    message: `${env.APP_NAME} verification code: ${code} (valid for ${env.OTP_TTL_MINUTES} mins)`,
  });
}
