const request = require('supertest');
const app = require('../src/app');
const openapi = require('../src/docs/openapi');

test('Swagger page and JSON spec are served', async () => {
  const page = await request(app).get('/api-docs/').expect(200);
  expect(page.text).toContain('swagger-ui');
  const spec = await request(app).get('/api-docs.json').expect(200);
  expect(spec.body.openapi).toBe('3.0.3');
  await request(app).get('/').expect(302);
});

test('every real auth route is documented', () => {
  const routes = require('../src/routes/auth.routes').stack
    .filter((l) => l.route)
    .map((l) => `${Object.keys(l.route.methods)[0]} /auth${l.route.path}`);
  const documented = Object.entries(openapi.paths).flatMap(([path, m]) => Object.keys(m).map((method) => `${method} ${path}`));
  routes.forEach((r) => expect(documented).toContain(r));
});
