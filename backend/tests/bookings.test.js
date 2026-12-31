import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import User from '../src/models/User';
import Resource from '../src/models/Resource';
import Booking from '../src/models/Booking';
import { signToken } from '../src/utils/jwt';
import {
  setupTestDB,
  clearTestDB,
  teardownTestDB,
  futureDateString,
  pastDateString,
} from './helpers';

let adminToken;
let student1Token;
let student2Token;
let resourceA;
let resourceB;

beforeAll(async () => {
  await setupTestDB();
});

beforeEach(async () => {
  await clearTestDB();
  await Booking.init(); // ensure unique partial indexes exist

  const [admin, s1, s2] = await Promise.all([
    User.create({ name: 'Admin', email: 'admin@test.com', passwordHash: 'Admin@123', role: 'ADMIN' }),
    User.create({ name: 'Student 1', email: 's1@test.com', passwordHash: 'Pass@123', role: 'STUDENT' }),
    User.create({ name: 'Student 2', email: 's2@test.com', passwordHash: 'Pass@123', role: 'STUDENT' }),
  ]);

  adminToken = signToken(admin);
  student1Token = signToken(s1);
  student2Token = signToken(s2);

  [resourceA, resourceB] = await Promise.all([
    Resource.create({ name: 'Resource A', category: 'Lab', location: 'Room 1' }),
    Resource.create({ name: 'Resource B', category: 'Lab', location: 'Room 2' }),
  ]);
});

afterAll(async () => {
  await teardownTestDB();
});

describe('Bookings API & Conflict Rules', () => {
  it('prevents double-booking the same resource, date, and slot', async () => {
    const date = futureDateString(3);
    const payload = {
      resourceId: resourceA._id.toString(),
      bookingDate: date,
      timeSlot: '10:00',
      purpose: 'Circuit testing',
    };

    const first = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${student1Token}`)
      .send(payload);
    expect(first.status).toBe(201);
    expect(first.body.status).toBe('PENDING');

    const second = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${student2Token}`)
      .send(payload);
    expect(second.status).toBe(409);

    // Availability endpoint reflects the PENDING slot for the owner
    const avail = await request(app)
      .get(`/api/resources/${resourceA._id}/availability?date=${date}`)
      .set('Authorization', `Bearer ${student1Token}`);
    const slot = avail.body.slots.find((s) => s.timeSlot === '10:00');
    expect(slot.status).toBe('PENDING');
    expect(slot.available).toBe(false);
    expect(slot.isMine).toBe(true);

    // Other students and public viewers see BOOKED (not PENDING/APPROVED)
    const otherAvail = await request(app)
      .get(`/api/resources/${resourceA._id}/availability?date=${date}`)
      .set('Authorization', `Bearer ${student2Token}`);
    const otherSlot = otherAvail.body.slots.find((s) => s.timeSlot === '10:00');
    expect(otherSlot.status).toBe('BOOKED');
    expect(otherSlot.available).toBe(false);
    expect(otherSlot.isMine).toBe(false);

    // Admin still sees the exact booking status
    const adminAvail = await request(app)
      .get(`/api/resources/${resourceA._id}/availability?date=${date}`)
      .set('Authorization', `Bearer ${adminToken}`);
    const adminSlot = adminAvail.body.slots.find((s) => s.timeSlot === '10:00');
    expect(adminSlot.status).toBe('PENDING');
    expect(adminSlot.available).toBe(false);
    expect(adminSlot.isMine).toBe(false);
  });

  it('prevents concurrent race-condition double booking via unique index', async () => {
    const date = futureDateString(4);
    const payload = {
      resourceId: resourceA._id.toString(),
      bookingDate: date,
      timeSlot: '14:00',
      purpose: 'Concurrent test',
    };

    const [r1, r2] = await Promise.all([
      request(app).post('/api/bookings').set('Authorization', `Bearer ${student1Token}`).send(payload),
      request(app).post('/api/bookings').set('Authorization', `Bearer ${student2Token}`).send(payload),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);
  });

  it('prevents a student from booking two resources in the same slot', async () => {
    const date = futureDateString(5);

    await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        resourceId: resourceA._id.toString(),
        bookingDate: date,
        timeSlot: '11:00',
        purpose: 'First booking',
      })
      .expect(201);

    const conflict = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        resourceId: resourceB._id.toString(),
        bookingDate: date,
        timeSlot: '11:00',
        purpose: 'Overlapping booking',
      });
    expect(conflict.status).toBe(409);
  });

  it('rejects past dates and invalid slots', async () => {
    await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        resourceId: resourceA._id.toString(),
        bookingDate: pastDateString(2),
        timeSlot: '10:00',
        purpose: 'Past',
      })
      .expect(400);

    await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        resourceId: resourceA._id.toString(),
        bookingDate: futureDateString(2),
        timeSlot: '18:00',
        purpose: 'After hours',
      })
      .expect(400);
  });

  it('allows multiple cancellations/rejections without index collision and frees the slot', async () => {
    const date = futureDateString(6);
    const payload = {
      resourceId: resourceA._id.toString(),
      bookingDate: date,
      timeSlot: '09:00',
      purpose: 'Attempt 1',
    };

    const b1 = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${student1Token}`)
      .send(payload)
      .expect(201);

    // Other student cannot cancel student 1's booking
    await request(app)
      .patch(`/api/bookings/${b1.body._id}/cancel`)
      .set('Authorization', `Bearer ${student2Token}`)
      .expect(403);

    await request(app)
      .patch(`/api/bookings/${b1.body._id}/cancel`)
      .set('Authorization', `Bearer ${student1Token}`)
      .expect(200);

    // Re-booking same slot succeeds
    const b2 = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${student2Token}`)
      .send({ ...payload, purpose: 'Attempt 2' })
      .expect(201);

    // Second cancel/reject must also succeed without 11000 duplicate key
    const rejected = await request(app)
      .patch(`/api/bookings/${b2.body._id}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminRemarks: 'Maintenance window' });
    expect(rejected.status).toBe(200);
    expect(rejected.body.status).toBe('REJECTED');
    expect(rejected.body.adminRemarks).toBe('Maintenance window');

    // Slot is free again
    const b3 = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ ...payload, purpose: 'Attempt 3' })
      .expect(201);

    // Admin approves
    const approved = await request(app)
      .patch(`/api/bookings/${b3.body._id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminRemarks: 'Approved for lab work' });
    expect(approved.status).toBe(200);
    expect(approved.body.status).toBe('APPROVED');
    expect(approved.body.decidedBy).toBeTruthy();

    // Student cannot approve or list all bookings
    await request(app)
      .get('/api/bookings')
      .set('Authorization', `Bearer ${student1Token}`)
      .expect(403);
    await request(app)
      .patch(`/api/bookings/${b3.body._id}/approve`)
      .set('Authorization', `Bearer ${student1Token}`)
      .expect(403);
  });
});
