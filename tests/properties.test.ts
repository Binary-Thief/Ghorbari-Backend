import request from 'supertest';
import app from '../src/app';
import * as emailService from '../src/services/email.service';
import { clearTestDb, startTestDb, stopTestDb } from './helpers/db';

// Minimal valid 1x1 PNG buffer (passes magic-byte signature validation)
const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

async function createAuthenticatedUser(email: string, fullName: string): Promise<string> {
  let code = '';
  const spy = jest
    .spyOn(emailService, 'sendVerificationEmail')
    .mockImplementation(async (_to, _name, c) => {
      code = c;
    });

  await request(app).post('/api/v1/auth/register').send({
    fullName,
    email,
    password: 'Password123',
  });

  const verify = await request(app).post('/api/v1/auth/verify-email').send({ email, code });
  spy.mockRestore();
  return verify.body.data.accessToken as string;
}

describe('Properties, Favorites & Notifications API', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  it('creates a property via multipart/form-data (matching Flutter SellController), filters, favorites, and enforces owner-only edit/delete', async () => {
    const ownerToken = await createAuthenticatedUser('owner@example.com', 'Owner User');
    const otherToken = await createAuthenticatedUser('other@example.com', 'Other User');

    // Create property using multipart/form-data just like Flutter SellController
    const createRes = await request(app)
      .post('/api/v1/properties')
      .set('Authorization', `Bearer ${ownerToken}`)
      .field('purpose', 'sale')
      .field('type', 'Apartment')
      .field('title', 'Sunny Dhanmondi Apartment')
      .field('price', '9500000')
      .field('isNegotiable', 'true')
      .field('city', 'Dhaka')
      .field('location', 'Road 7, Dhanmondi, Dhaka')
      .field('area', '1650')
      .field('areaUnit', 'Sq-ft')
      .field('beds', '3')
      .field('baths', '3')
      .field('balconies', '2')
      .field('floorLevel', '6th Floor')
      .field('facing', 'South')
      .field('furnishing', 'Semi-Furnished')
      .field('completionStatus', 'Ready to Move')
      .field('features', 'Parking,Lift,Security')
      .field('listedBy', 'Owner')
      .field('contactName', 'Owner User')
      .field('contactPhone', '+8801711111111')
      .attach('images', VALID_PNG_BUFFER, { filename: 'photo1.png', contentType: 'image/png' });

    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
    const propertyId = createRes.body.data.id as string;
    expect(createRes.body.data.purpose).toBe('For Sale');
    expect(createRes.body.data.images).toHaveLength(1);
    expect(createRes.body.data.features).toEqual(['Parking', 'Lift', 'Security']);

    // Verify uploaded image is publicly served from /api/v1/media/:id
    const imageUrl = createRes.body.data.images[0] as string;
    const mediaPath = new URL(imageUrl).pathname;
    const mediaRes = await request(app).get(mediaPath);
    expect(mediaRes.status).toBe(200);
    expect(mediaRes.headers['content-type']).toContain('image/png');
    expect(Buffer.compare(mediaRes.body as Buffer, VALID_PNG_BUFFER)).toBe(0);

    // Notification should be created for the owner
    const notifRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.data.unreadCount).toBe(1);

    // Public list with Flutter filter query params
    const listRes = await request(app).get('/api/v1/properties').query({
      page: 1,
      limit: 10,
      purpose: 'sale',
      type: 'apartment',
      minBeds: 3,
      features: 'Parking,Lift',
      search: 'Dhanmondi',
      sortBy: 'newest',
    });
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.meta.total).toBe(1);
    expect(listRes.body.meta.hasMore).toBe(false);

    // Other user toggles favorite
    const favOn = await request(app)
      .post(`/api/v1/properties/${propertyId}/favorite`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(favOn.status).toBe(200);
    expect(favOn.body.data.isFavorite).toBe(true);

    const myFavs = await request(app)
      .get('/api/v1/users/me/favorites')
      .set('Authorization', `Bearer ${otherToken}`);
    expect(myFavs.status).toBe(200);
    expect(myFavs.body.data).toHaveLength(1);
    expect(myFavs.body.data[0].isFavorite).toBe(true);

    // Other user cannot edit or delete someone else's property
    const forbiddenEdit = await request(app)
      .patch(`/api/v1/properties/${propertyId}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ title: 'Hijacked Title' });
    expect(forbiddenEdit.status).toBe(403);

    const forbiddenDelete = await request(app)
      .delete(`/api/v1/properties/${propertyId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(forbiddenDelete.status).toBe(403);

    // Owner updates and deletes their own property
    const ownerEdit = await request(app)
      .patch(`/api/v1/properties/${propertyId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ price: 9200000 });
    expect(ownerEdit.status).toBe(200);
    expect(ownerEdit.body.data.price).toBe(9200000);

    const ownerDelete = await request(app)
      .delete(`/api/v1/properties/${propertyId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerDelete.status).toBe(200);
  });

  it('rejects disguised non-image payloads with fake image MIME type', async () => {
    const token = await createAuthenticatedUser('sec@example.com', 'Sec User');
    const fakeScript = Buffer.from('#!/bin/sh\necho malicious');

    const res = await request(app)
      .post('/api/v1/properties')
      .set('Authorization', `Bearer ${token}`)
      .field('purpose', 'rent')
      .field('type', 'Apartment')
      .field('title', 'Test Security Listing')
      .field('price', '30000')
      .field('location', 'Uttara, Dhaka')
      .field('area', '1200')
      .attach('images', fakeScript, { filename: 'evil.png', contentType: 'image/png' });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_IMAGE_SIGNATURE');
  });
});
