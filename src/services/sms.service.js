const env = require('../config/env');

// Plug a Bangladeshi SMS gateway in here later (SSL Wireless, BulkSMSBD, Twilio...).
// Only this one function has to change; nothing else in the app does.
exports.sendOtp = async (phone, code) => {
  if (env.NODE_ENV !== 'production') {
    console.log(`\n[sms:dev] To: ${phone}\n${env.APP_NAME} code: ${code}\n`);
  } else {
    console.warn('[sms] No SMS provider configured; SMS not sent');
  }
};
