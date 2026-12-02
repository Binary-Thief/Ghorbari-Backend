export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Ghorbari Real Estate API',
    version: '1.0.0',
    description:
      'Production-ready REST API for the Ghorbari Flutter app (Node.js, TypeScript, Express, MongoDB, MVC). Standard user authentication with no role-based restrictions.',
  },
  servers: [{ url: '/api/v1', description: 'API v1' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Health check',
        responses: { '200': { description: 'Service is healthy' } },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new user account and send email verification OTP',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['fullName', 'email', 'password'],
                properties: {
                  fullName: { type: 'string', example: 'Rafat Hasan' },
                  email: { type: 'string', format: 'email', example: 'rafat@example.com' },
                  phone: { type: 'string', example: '01712345678' },
                  password: { type: 'string', example: 'Secret123' },
                },
              },
            },
          },
        },
        responses: { '201': { description: 'Account created and OTP sent' } },
      },
    },
    '/auth/verify-email': {
      post: {
        tags: ['Auth'],
        summary: 'Verify email OTP and receive JWT tokens',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'code'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  code: { type: 'string', example: '123456' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Email verified and tokens issued' } },
      },
    },
    '/auth/resend-verification': {
      post: {
        tags: ['Auth'],
        summary: 'Resend email verification OTP',
        responses: { '200': { description: 'OTP sent if eligible' } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login with email or phone + password',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['identifier', 'password'],
                properties: {
                  identifier: { type: 'string', example: 'rafat@example.com' },
                  password: { type: 'string', example: 'Secret123' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Logged in with access & refresh tokens' } },
      },
    },
    '/auth/google': {
      post: {
        tags: ['Auth'],
        summary: 'Sign in or register using a Google ID token',
        responses: { '200': { description: 'Signed in with Google' } },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotate refresh token for a new token pair',
        responses: { '200': { description: 'Session refreshed' } },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke refresh token',
        responses: { '200': { description: 'Logged out' } },
      },
    },
    '/auth/forgot-password': {
      post: {
        tags: ['Auth'],
        summary: 'Request password reset OTP via email',
        responses: { '200': { description: 'Reset code sent if account exists' } },
      },
    },
    '/auth/reset-password': {
      post: {
        tags: ['Auth'],
        summary: 'Reset password using email OTP and revoke existing sessions',
        responses: { '200': { description: 'Password reset' } },
      },
    },
    '/users/me': {
      get: {
        tags: ['Users'],
        summary: 'Get authenticated user profile',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Profile data' } },
      },
      patch: {
        tags: ['Users'],
        summary: 'Update user profile (name, phone, language, profilePhoto)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Profile updated' } },
      },
    },
    '/users/me/properties': {
      get: {
        tags: ['Users'],
        summary: 'List properties published by the authenticated user',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'User listings' } },
      },
    },
    '/users/me/favorites': {
      get: {
        tags: ['Users'],
        summary: 'List properties favorited by the authenticated user',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Favorite listings' } },
      },
    },
    '/properties': {
      get: {
        tags: ['Properties'],
        summary: 'List properties with search, filters, sorting, and pagination',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
          { name: 'purpose', in: 'query', schema: { type: 'string', enum: ['sale', 'rent'] } },
          { name: 'type', in: 'query', schema: { type: 'string' } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'minPrice', in: 'query', schema: { type: 'number' } },
          { name: 'maxPrice', in: 'query', schema: { type: 'number' } },
          { name: 'minBeds', in: 'query', schema: { type: 'integer' } },
          { name: 'features', in: 'query', schema: { type: 'string', example: 'Parking,Lift' } },
          {
            name: 'sortBy',
            in: 'query',
            schema: {
              type: 'string',
              enum: ['newest', 'oldest', 'price_asc', 'price_desc', 'area_desc'],
            },
          },
        ],
        responses: { '200': { description: 'Paginated properties list' } },
      },
      post: {
        tags: ['Properties'],
        summary: 'Create a new property listing (multipart/form-data or JSON)',
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Property created' } },
      },
    },
    '/properties/featured': {
      get: {
        tags: ['Properties'],
        summary: 'List featured properties for Home screen',
        responses: { '200': { description: 'Featured properties' } },
      },
    },
    '/properties/{id}': {
      get: {
        tags: ['Properties'],
        summary: 'Get single property detail',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Property detail' } },
      },
      patch: {
        tags: ['Properties'],
        summary: 'Update your own property listing',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Property updated' } },
      },
      delete: {
        tags: ['Properties'],
        summary: 'Delete your own property listing',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Property deleted' } },
      },
    },
    '/properties/{id}/favorite': {
      post: {
        tags: ['Properties'],
        summary: 'Toggle favorite state for a property',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Favorite state toggled' } },
      },
    },
    '/notifications': {
      get: {
        tags: ['Notifications'],
        summary: 'Get authenticated user notifications and unreadCount',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Notifications list' } },
      },
    },
    '/notifications/read-all': {
      patch: {
        tags: ['Notifications'],
        summary: 'Mark all notifications as read',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'All notifications marked read' } },
      },
    },
  },
};
