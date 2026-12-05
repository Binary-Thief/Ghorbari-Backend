import path from 'path';
import compression from 'compression';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { openApiSpec } from './docs/openapi';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import { globalLimiter } from './middlewares/rateLimiter';
import v1Routes from './routes';
import { ApiError } from './utils/ApiError';

const app = express();

app.set('trust proxy', 1);

const allowedOrigins = new Set<string>([
  ...env.corsOrigins,
  env.APP_BASE_URL.replace(/\/$/, ''),
  ...(!env.isProd ? [`http://localhost:${env.PORT}`, `http://127.0.0.1:${env.PORT}`] : []),
]);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);

app.use(
  cors({
    origin: (origin, callback) => {
      // Mobile clients (Flutter/http) and server-to-server calls send no Origin header
      if (!origin || env.corsOrigins.length === 0 || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(new ApiError(403, 'Not allowed by CORS', 'CORS_NOT_ALLOWED'));
    },
    credentials: true,
  }),
);

app.use(compression());
app.use(express.json({ limit: '50kb' }));
app.use(express.urlencoded({ extended: true, limit: '50kb' }));

if (!env.isTest) {
  app.use(morgan(env.isProd ? 'combined' : 'dev'));
}

app.use(globalLimiter);

// Serve local uploaded images safely (when Cloudinary is not configured)
app.use(
  '/uploads',
  express.static(path.resolve(process.cwd(), 'uploads'), {
    maxAge: '7d',
    etag: true,
    fallthrough: false,
  }),
);

// Root info endpoint
app.get('/', (_req, res) => {
  res.json({
    success: true,
    message: 'Ghorbari Real Estate API',
    data: {
      health: '/api/v1/health',
      docs: env.enableSwagger ? '/api-docs' : null,
      version: '1.0.0',
    },
  });
});

// Swagger API docs (self-contained CDN HTML so it works reliably on Vercel serverless & local)
const SWAGGER_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.17.14';
if (env.enableSwagger) {
  app.get('/api-docs.json', (_req, res) => res.json(openApiSpec));
  app.get(['/api-docs', '/api-docs/'], (_req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Ghorbari API Docs</title>
  <link rel="stylesheet" href="${SWAGGER_CDN}/swagger-ui.min.css" />
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="${SWAGGER_CDN}/swagger-ui-bundle.min.js"></script>
  <script src="${SWAGGER_CDN}/swagger-ui-standalone-preset.min.js"></script>
  <script>
    window.onload = function () {
      window.ui = SwaggerUIBundle({
        url: '/api-docs.json',
        dom_id: '#swagger-ui',
        presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
        layout: 'BaseLayout',
      });
    };
  </script>
</body>
</html>`);
  });
}

app.use('/api/v1', v1Routes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
