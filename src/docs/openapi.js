// API documentation (OpenAPI 3). Swagger UI reads this file and draws the page at /api-docs.
// When you add a new API, add it here too so it shows up with a "Try it out" button.

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const body = (schema, example) => ({ required: true, content: { 'application/json': { schema, example } } });
const str = (description, example) => ({ type: 'string', description, example });

const errorResponses = {
  400: { description: 'Bad request (for example INVALID_CODE)', content: { 'application/json': { schema: ref('Error') } } },
  401: { description: 'Not logged in or wrong credentials', content: { 'application/json': { schema: ref('Error') } } },
  403: { description: 'Not allowed (for example EMAIL_NOT_VERIFIED)', content: { 'application/json': { schema: ref('Error') } } },
  409: { description: 'Already exists (EMAIL_TAKEN or PHONE_TAKEN)', content: { 'application/json': { schema: ref('Error') } } },
  422: { description: 'Validation failed. See the errors list', content: { 'application/json': { schema: ref('Error') } } },
  429: { description: 'Too many attempts', content: { 'application/json': { schema: ref('Error') } } },
};

const op = ({ summary, description, request, ok = '200', okText = 'Success', secured = false, errors = [400, 422], data = ref('Ok') }) => ({
  tags: ['Auth'],
  summary,
  description,
  ...(secured ? { security: [{ bearerAuth: [] }] } : {}),
  ...(request ? { requestBody: request } : {}),
  responses: {
    [ok]: { description: okText, content: { 'application/json': { schema: data } } },
    ...Object.fromEntries(errors.map((c) => [c, errorResponses[c]])),
  },
});

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'Ghorbari API',
    version: '0.1.0',
    description:
      'Real estate API for Ghorbari.\n\n**How to test login-only APIs:** call **POST /auth/login** (or verify-email), copy the `accessToken` from the response, click the green **Authorize** button, paste the token, then try **GET /auth/me**.\n\nVerification codes are printed in the terminal where `npm run dev` runs.',
  },
  servers: [{ url: '/api/v1' }],
  tags: [{ name: 'Health' }, { name: 'Auth', description: 'Register, verify, login, tokens, password reset, phone verification' }],
  paths: {
    '/health': {
      get: { tags: ['Health'], summary: 'Is the server running?', responses: { 200: { description: 'Running' } } },
    },
    '/auth/register': {
      post: op({
        summary: 'Create an account',
        description: 'Sends a 6-digit code to the email. Phone accepts 01XXXXXXXXX, 8801XXXXXXXXX or +8801XXXXXXXXX. `admin` role cannot be chosen.',
        request: body(ref('RegisterRequest'), { fullName: 'Karim Hossain', email: 'karim@example.com', phone: '01912345678', password: 'Secret123', role: 'owner' }),
        ok: '201', okText: 'Account created', errors: [409, 422],
      }),
    },
    '/auth/verify-email': {
      post: op({
        summary: 'Confirm email with the code',
        description: 'Returns the user and tokens, so the user is logged in right away. Max 5 wrong tries per code.',
        request: body({ type: 'object', required: ['email', 'code'], properties: { email: str('Email used to register', 'karim@example.com'), code: str('6-digit code', '123456') } }),
        errors: [400, 422, 429], data: ref('LoginOk'),
      }),
    },
    '/auth/resend-verification': {
      post: op({
        summary: 'Send a new verification code',
        description: 'Always replies the same, so nobody can find out which emails are registered.',
        request: body({ type: 'object', required: ['email'], properties: { email: str('Email', 'karim@example.com') } }),
        errors: [422, 429],
      }),
    },
    '/auth/login': {
      post: op({
        summary: 'Log in with email or phone',
        description: 'Locks the account for 15 minutes after 5 wrong passwords. Returns `EMAIL_NOT_VERIFIED` if the email is not confirmed yet.',
        request: body({ type: 'object', required: ['identifier', 'password'], properties: { identifier: str('Email or phone number', 'karim@example.com'), password: str('Password', 'Secret123') } }),
        errors: [401, 403, 422, 429], data: ref('LoginOk'),
      }),
    },
    '/auth/refresh': {
      post: op({
        summary: 'Get a new access token',
        description: 'Refresh tokens are one-time use. Save the NEW refreshToken from the response. Using an old one revokes all sessions.',
        request: body({ type: 'object', required: ['refreshToken'], properties: { refreshToken: str('Refresh token from login', 'paste-refresh-token-here') } }),
        errors: [401, 422], data: ref('Tokens'),
      }),
    },
    '/auth/logout': {
      post: op({
        summary: 'Log out (revoke refresh token)',
        request: body({ type: 'object', required: ['refreshToken'], properties: { refreshToken: str('Refresh token', 'paste-refresh-token-here') } }),
        errors: [422],
      }),
    },
    '/auth/forgot-password': {
      post: op({
        summary: 'Send a password reset code',
        description: 'Always replies the same, whether the email exists or not.',
        request: body({ type: 'object', required: ['email'], properties: { email: str('Email', 'karim@example.com') } }),
        errors: [422, 429],
      }),
    },
    '/auth/reset-password': {
      post: op({
        summary: 'Set a new password with the code',
        description: 'Logs the user out of every device. Password: 8-72 characters with a letter and a number.',
        request: body({ type: 'object', required: ['email', 'code', 'newPassword'], properties: { email: str('Email', 'karim@example.com'), code: str('6-digit code', '123456'), newPassword: str('New password', 'Brandnew789') } }),
        errors: [400, 422, 429],
      }),
    },
    '/auth/me': {
      get: op({ summary: 'Who am I? (needs login)', secured: true, errors: [401], data: { type: 'object', properties: { success: { type: 'boolean' }, data: { type: 'object', properties: { user: ref('User') } } } } }),
    },
    '/auth/phone/send-otp': {
      post: op({ summary: 'Send an SMS code to my phone (needs login)', secured: true, errors: [400, 401, 429] }),
    },
    '/auth/phone/verify': {
      post: op({
        summary: 'Confirm my phone with the SMS code (needs login)',
        secured: true,
        request: body({ type: 'object', required: ['code'], properties: { code: str('6-digit code', '123456') } }),
        errors: [400, 401, 422, 429],
      }),
    },
  },
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      RegisterRequest: {
        type: 'object',
        required: ['fullName', 'email', 'phone', 'password'],
        properties: {
          fullName: str('Full name (2-100 characters)', 'Karim Hossain'),
          email: str('Email', 'karim@example.com'),
          phone: str('Bangladeshi mobile number', '01912345678'),
          password: str('8-72 characters, a letter and a number', 'Secret123'),
          role: { type: 'string', enum: ['buyer', 'owner', 'agent'], default: 'buyer' },
        },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' }, fullName: { type: 'string' }, email: { type: 'string' }, phone: { type: 'string' },
          role: { type: 'string', enum: ['buyer', 'owner', 'agent', 'admin'] }, status: { type: 'string' },
          isEmailVerified: { type: 'boolean' }, isPhoneVerified: { type: 'boolean' },
          lastLoginAt: { type: 'string', format: 'date-time', nullable: true },
        },
      },
      Tokens: {
        type: 'object',
        properties: { success: { type: 'boolean' }, message: { type: 'string' }, data: { type: 'object', properties: { accessToken: { type: 'string' }, refreshToken: { type: 'string' } } } },
      },
      LoginOk: {
        type: 'object',
        properties: { success: { type: 'boolean' }, message: { type: 'string' }, data: { type: 'object', properties: { user: ref('User'), accessToken: { type: 'string' }, refreshToken: { type: 'string' } } } },
      },
      Ok: { type: 'object', properties: { success: { type: 'boolean', example: true }, message: { type: 'string' }, data: { nullable: true } } },
      Error: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false }, message: { type: 'string' }, code: { type: 'string', example: 'VALIDATION_ERROR' },
          errors: { type: 'array', items: { type: 'object', properties: { field: { type: 'string' }, message: { type: 'string' } } } },
        },
      },
    },
  },
};
