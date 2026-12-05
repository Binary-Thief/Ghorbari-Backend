import request from 'supertest';
import app from '../src/app';

describe('System Health & API Docs', () => {
  it('returns health status on GET /api/v1/health', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
  });

  it('serves OpenAPI specification at GET /api-docs.json', async () => {
    const res = await request(app).get('/api-docs.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
    expect(res.body.paths['/properties']).toBeDefined();
    expect(res.body.paths['/auth/login']).toBeDefined();
  });

  it('allows same-origin Swagger requests on localhost:4000 without CORS errors', async () => {
    const res = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:4000');
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:4000');
  });
});
