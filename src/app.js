const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const env = require('./config/env');
const swaggerUi = require('swagger-ui-express');
const routes = require('./routes');
const openapi = require('./docs/openapi');
const { globalLimiter } = require('./middlewares/rateLimiter');
const { notFound, errorHandler } = require('./middlewares/errorHandler');

const app = express();

app.set('trust proxy', 1); // correct client IPs behind Render/Nginx for rate limiting
app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGINS.split(',').map((s) => s.trim()) }));
app.use(express.json({ limit: '10kb' }));
if (env.NODE_ENV !== 'test') app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// API documentation page (hidden in production)
if (env.NODE_ENV !== 'production') {
  app.get('/', (req, res) => res.redirect('/api-docs'));
  app.get('/api-docs.json', (req, res) => res.json(openapi));
  app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(openapi, { customSiteTitle: 'Ghorbari API', swaggerOptions: { persistAuthorization: true } })
  );
}

app.use(globalLimiter);
app.use('/api/v1', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
