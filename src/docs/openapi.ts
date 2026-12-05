export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Ghorbari Real Estate API',
    version: '1.0.0',
    description:
      'Complete REST API for the Ghorbari Flutter app (Node.js, TypeScript, Express, MongoDB, MVC). Covers Authentication, User Profiles, Property Listings (Buy/Rent/Sell + Photos), Favorites, and Notifications — with no role-based login restrictions.',
  },
  servers: [{ url: '/api/v1', description: 'API v1' }],
  tags: [
    { name: 'System', description: 'Health and service status' },
    { name: 'Auth', description: 'Registration, OTP verification, login, Google auth, tokens, password reset' },
    { name: 'Users', description: 'Profile, password change, user listings, and favorites' },
    { name: 'Properties', description: 'Browse, search, filter, create, edit, delete, and favorite properties' },
    { name: 'Media', description: 'Standalone image upload, public image viewing, and deletion' },
    { name: 'Notifications', description: 'User notifications and unread counter' },
  ],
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
        summary: 'API & MongoDB health check',
        responses: { '200': { description: 'Service is healthy' } },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new user account and send 6-digit email verification OTP',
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
        responses: { '201': { description: 'Account created and verification OTP sent' } },
      },
    },
    '/auth/verify-email': {
      post: {
        tags: ['Auth'],
        summary: 'Verify email OTP and receive JWT access & refresh tokens',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'code'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'rafat@example.com' },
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
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'rafat@example.com' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'OTP sent if eligible' } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login with email or phone + password (demo: demo@ghorbari.app / DemoPass123)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['identifier', 'password'],
                properties: {
                  identifier: { type: 'string', example: 'demo@ghorbari.app' },
                  password: { type: 'string', example: 'DemoPass123' },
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
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['idToken'],
                properties: {
                  idToken: { type: 'string', example: 'eyJhbGciOiJSUzI1NiIs...' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Signed in with Google' } },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotate refresh token for a new access + refresh token pair',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['refreshToken'],
                properties: {
                  refreshToken: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Session refreshed' } },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke refresh token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['refreshToken'],
                properties: {
                  refreshToken: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Logged out' } },
      },
    },
    '/auth/forgot-password': {
      post: {
        tags: ['Auth'],
        summary: 'Request password reset OTP via email',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'demo@ghorbari.app' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Reset code sent if account exists' } },
      },
    },
    '/auth/reset-password': {
      post: {
        tags: ['Auth'],
        summary: 'Reset password using email OTP and revoke existing sessions',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'code', 'newPassword'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  code: { type: 'string', example: '123456' },
                  newPassword: { type: 'string', example: 'NewSecret123' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Password reset' } },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get currently authenticated user',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Current user object' } },
      },
    },
    '/auth/phone/send-otp': {
      post: {
        tags: ['Auth'],
        summary: 'Send 6-digit SMS verification OTP to the user phone',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Phone OTP sent' } },
      },
    },
    '/auth/phone/verify': {
      post: {
        tags: ['Auth'],
        summary: 'Verify phone OTP code',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['code'],
                properties: {
                  code: { type: 'string', example: '123456' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Phone verified' } },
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
        summary: 'Update user profile (fullName, phone, language en/bn, profilePhoto)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  fullName: { type: 'string', example: 'Rafat Hasan' },
                  phone: { type: 'string', example: '01712345678' },
                  language: { type: 'string', enum: ['en', 'bn'], example: 'bn' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Profile updated' } },
      },
    },
    '/users/me/password': {
      patch: {
        tags: ['Users'],
        summary: 'Change current password and revoke other sessions',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['currentPassword', 'newPassword'],
                properties: {
                  currentPassword: { type: 'string', example: 'DemoPass123' },
                  newPassword: { type: 'string', example: 'NewPass456' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Password changed' } },
      },
    },
    '/users/me/properties': {
      get: {
        tags: ['Users'],
        summary: 'List properties published by the authenticated user',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
        ],
        responses: { '200': { description: 'User listings' } },
      },
    },
    '/users/me/favorites': {
      get: {
        tags: ['Users'],
        summary: 'List properties favorited by the authenticated user',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
        ],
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
          {
            name: 'type',
            in: 'query',
            schema: {
              type: 'string',
              enum: ['apartment', 'house', 'duplex', 'plot', 'land', 'commercial'],
            },
          },
          { name: 'city', in: 'query', schema: { type: 'string', example: 'Dhaka' } },
          { name: 'search', in: 'query', schema: { type: 'string', example: 'Dhanmondi' } },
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
        summary: 'Publish a new property listing (multipart/form-data with images or JSON)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['title', 'purpose', 'type', 'price', 'location', 'area'],
                properties: {
                  title: { type: 'string', example: 'Modern Uttara Apartment' },
                  purpose: { type: 'string', enum: ['sale', 'rent'], example: 'sale' },
                  type: {
                    type: 'string',
                    enum: ['Apartment', 'House', 'Duplex', 'Plot', 'Land', 'Commercial'],
                    example: 'Apartment',
                  },
                  price: { type: 'number', example: 9200000 },
                  city: { type: 'string', example: 'Dhaka' },
                  location: { type: 'string', example: 'Sector 7, Uttara, Dhaka' },
                  area: { type: 'number', example: 1550 },
                  areaUnit: { type: 'string', example: 'Sq-ft' },
                  beds: { type: 'integer', example: 3 },
                  baths: { type: 'integer', example: 3 },
                  description: { type: 'string', example: 'Spacious south-facing apartment.' },
                  features: {
                    type: 'array',
                    items: { type: 'string' },
                    example: ['Parking', 'Lift', 'Security'],
                  },
                  listedBy: { type: 'string', example: 'Owner' },
                  contactName: { type: 'string', example: 'Rafat Hasan' },
                  contactPhone: { type: 'string', example: '+8801712345678' },
                },
              },
            },
          },
        },
        responses: { '201': { description: 'Property created' } },
      },
    },
    '/properties/featured': {
      get: {
        tags: ['Properties'],
        summary: 'List featured properties for the Home screen',
        parameters: [{ name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } }],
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
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  price: { type: 'number' },
                  status: { type: 'string', enum: ['active', 'sold', 'rented', 'archived'] },
                },
              },
            },
          },
        },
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
    '/media/upload': {
      post: {
        tags: ['Media'],
        summary: 'Upload 1-8 images (JPEG/PNG/WebP) and receive permanent public URLs',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['images'],
                properties: {
                  folder: { type: 'string', enum: ['properties', 'profiles'], default: 'properties' },
                  images: {
                    type: 'array',
                    items: { type: 'string', format: 'binary' },
                  },
                },
              },
            },
          },
        },
        responses: { '201': { description: 'Returns uploaded image URLs' } },
      },
    },
    '/media/{id}': {
      get: {
        tags: ['Media'],
        summary: 'View/stream an uploaded image by ID',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Binary image stream' } },
      },
      delete: {
        tags: ['Media'],
        summary: 'Delete an image you uploaded',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Image deleted' } },
      },
    },
    '/notifications': {
      get: {
        tags: ['Notifications'],
        summary: 'Get authenticated user notifications and unreadCount',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: { '200': { description: 'Notifications list' } },
      },
    },
    '/notifications/{id}/read': {
      patch: {
        tags: ['Notifications'],
        summary: 'Mark a single notification as read',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Notification marked as read' } },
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
