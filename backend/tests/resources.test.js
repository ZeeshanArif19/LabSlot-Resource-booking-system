import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import User from '../src/models/User';
import { signToken } from '../src/utils/jwt';
import { setupTestDB, clearTestDB, teardownTestDB, futureDateString } from './helpers';

let adminToken;
let studentToken;

beforeAll(async () => {
  await setupTestDB();
});

beforeEach(async () => {
  await clearTestDB();
  const admin = await User.create({
    name: 'Admin User',
    email: 'admin@labslot.test',
    passwordHash: 'Admin@123',
    role: 'ADMIN',
  });
  const student = await User.create({
    name: 'Student User',
    email: 'student@labslot.test',
    passwordHash: 'Student@123',
    role: 'STUDENT',
  });
  adminToken = signToken(admin);
  studentToken = signToken(student);
});

afterAll(async () => {
  await teardownTestDB();
});

describe('Resources API', () => {
  it('allows admin to create, update, and soft-delete resources', async () => {
    const create = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: '3D Printer A',
        category: 'Fabrication',
        description: 'Prusa MK4 printer',
        location: 'Lab 204',
        imageUrl: 'https://example.com/printer.png',
      });

    expect(create.status).toBe(201);
    const id = create.body._id;

    const patch = await request(app)
      .patch(`/api/resources/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ location: 'Lab 205' });
    expect(patch.status).toBe(200);
    expect(patch.body.location).toBe('Lab 205');

    const del = await request(app)
      .delete(`/api/resources/${id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(del.status).toBe(200);
    expect(del.body.resource.isActive).toBe(false);

    // Hidden from public listing and student detail view
    const publicList = await request(app).get('/api/resources');
    expect(publicList.body.items).toHaveLength(0);

    await request(app)
      .get(`/api/resources/${id}`)
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(404);

    // Visible to admin when includeInactive=true
    const adminList = await request(app)
      .get('/api/resources?includeInactive=true')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminList.body.items).toHaveLength(1);
  });

  it('forbids students from mutating resources', async () => {
    await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ name: 'Scope', category: 'Electronics', location: 'Room 101' })
      .expect(403);
  });

  it('filters by search and category and returns categories', async () => {
    await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Oscilloscope Pro', category: 'Electronics', location: 'Lab 1' })
      .expect(201);

    await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'GPU Workstation', category: 'Compute', location: 'Lab 2' })
      .expect(201);

    const byCat = await request(app).get('/api/resources?category=Compute');
    expect(byCat.status).toBe(200);
    expect(byCat.body.items).toHaveLength(1);
    expect(byCat.body.items[0].name).toBe('GPU Workstation');
    expect(byCat.body.categories).toEqual(['Compute', 'Electronics']);

    const bySearch = await request(app).get('/api/resources?search=oscillo');
    expect(bySearch.status).toBe(200);
    expect(bySearch.body.items).toHaveLength(1);
  });

  it('returns fixed slot availability for a date', async () => {
    const res = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Laser Cutter', category: 'Fabrication', location: 'Lab 3' });

    const date = futureDateString(5);
    const avail = await request(app).get(`/api/resources/${res.body._id}/availability?date=${date}`);
    expect(avail.status).toBe(200);
    expect(avail.body.slots).toHaveLength(8);
    expect(avail.body.slots.every((s) => s.available)).toBe(true);
  });
});
