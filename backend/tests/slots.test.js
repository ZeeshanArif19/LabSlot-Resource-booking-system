import { describe, it, expect, beforeAll, beforeEach, afterEach, afterAll, vi } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import User from '../src/models/User';
import Resource from '../src/models/Resource';
import Booking from '../src/models/Booking';
import { signToken } from '../src/utils/jwt';
import {
  CAMPUS_TIMEZONE,
  getCampusDateTimeParts,
  toDateString,
  todayString,
  isValidDateString,
  addDaysToDateString,
  isPastDate,
  isPastSlotToday,
  isSlotInPast,
} from '../src/utils/slots';
import { setupTestDB, clearTestDB, teardownTestDB } from './helpers';

const originalTZ = process.env.TZ;

describe('Campus Date & Time Utilities (Asia/Kolkata)', () => {
  afterEach(() => {
    process.env.TZ = originalTZ;
  });

  it('uses Asia/Kolkata as the campus timezone', () => {
    expect(CAMPUS_TIMEZONE).toBe('Asia/Kolkata');
  });

  it('validates YYYY-MM-DD date strings without local/UTC drift', () => {
    expect(isValidDateString('2027-01-01')).toBe(true);
    expect(isValidDateString('2028-02-29')).toBe(true); // leap year
    expect(isValidDateString('2027-02-29')).toBe(false); // non-leap year
    expect(isValidDateString('2027-13-01')).toBe(false);
    expect(isValidDateString('2027-01-32')).toBe(false);
    expect(isValidDateString('01-01-2027')).toBe(false);
    expect(isValidDateString('2027-1-1')).toBe(false);
  });

  it('shifts date-only strings safely across month and year boundaries', () => {
    expect(addDaysToDateString('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToDateString('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDaysToDateString('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDaysToDateString('2027-02-28', 1)).toBe('2027-03-01');
  });

  it('identifies past dates and future dates in Asia/Kolkata', () => {
    // 2027-01-05 10:00:00 IST == 2027-01-05T04:30:00Z
    const now = new Date('2027-01-05T04:30:00.000Z');
    expect(todayString(now)).toBe('2027-01-05');
    expect(isPastDate('2027-01-04', now)).toBe(true);
    expect(isPastDate('2027-01-05', now)).toBe(false);
    expect(isPastDate('2027-01-06', now)).toBe(false);
  });

  it('rejects today past slots and allows today future slots in Asia/Kolkata', () => {
    // Exactly 11:00:00 IST == 2027-01-05T05:30:00Z
    const atElevenIST = new Date('2027-01-05T05:30:00.000Z');
    expect(isPastSlotToday('2027-01-05', '09:00', atElevenIST)).toBe(true);
    expect(isPastSlotToday('2027-01-05', '10:00', atElevenIST)).toBe(true);
    expect(isPastSlotToday('2027-01-05', '11:00', atElevenIST)).toBe(true); // started
    expect(isPastSlotToday('2027-01-05', '12:00', atElevenIST)).toBe(false); // future
    expect(isPastSlotToday('2027-01-05', '16:00', atElevenIST)).toBe(false); // future

    // One second before 11:00 IST (10:59:59 IST) -> 11:00 slot is still future
    const beforeElevenIST = new Date('2027-01-05T05:29:59.000Z');
    expect(isPastSlotToday('2027-01-05', '10:00', beforeElevenIST)).toBe(true);
    expect(isPastSlotToday('2027-01-05', '11:00', beforeElevenIST)).toBe(false);

    // Future date slots are never marked past
    expect(isPastSlotToday('2027-01-06', '09:00', atElevenIST)).toBe(false);
    expect(isSlotInPast('2027-01-06', '09:00', atElevenIST)).toBe(false);
    expect(isSlotInPast('2027-01-04', '16:00', atElevenIST)).toBe(true);
  });

  it('produces identical Asia/Kolkata results when server TZ is UTC', () => {
    process.env.TZ = 'UTC';
    // 2027-01-05T06:00:00Z is 11:30 IST (UTC hour is 6, IST hour is 11)
    const now = new Date('2027-01-05T06:00:00.000Z');
    const parts = getCampusDateTimeParts(now);

    expect(parts.dateString).toBe('2027-01-05');
    expect(parts.hour).toBe(11);
    expect(parts.minute).toBe(30);
    // 09:00, 10:00, 11:00 have already started in IST even though UTC is only 06:00
    expect(isPastSlotToday('2027-01-05', '09:00', now)).toBe(true);
    expect(isPastSlotToday('2027-01-05', '11:00', now)).toBe(true);
    expect(isPastSlotToday('2027-01-05', '12:00', now)).toBe(false);
  });

  it('handles UTC and Asia/Kolkata midnight date boundaries correctly', () => {
    process.env.TZ = 'UTC';

    // 2026-12-31T18:29:59Z == 2026-12-31 23:59:59 IST
    const justBeforeISTMidnight = new Date('2026-12-31T18:29:59.000Z');
    expect(toDateString(justBeforeISTMidnight)).toBe('2026-12-31');
    expect(getCampusDateTimeParts(justBeforeISTMidnight).hour).toBe(23);
    expect(isPastDate('2026-12-31', justBeforeISTMidnight)).toBe(false);
    expect(isPastSlotToday('2026-12-31', '16:00', justBeforeISTMidnight)).toBe(true);

    // 2026-12-31T18:30:00Z == 2027-01-01 00:00:00 IST (date rolls over in IST while still Dec 31 in UTC)
    const exactISTMidnight = new Date('2026-12-31T18:30:00.000Z');
    expect(toDateString(exactISTMidnight)).toBe('2027-01-01');
    expect(getCampusDateTimeParts(exactISTMidnight).hour).toBe(0);
    expect(isPastDate('2026-12-31', exactISTMidnight)).toBe(true);
    expect(isPastDate('2027-01-01', exactISTMidnight)).toBe(false);
    expect(isPastSlotToday('2027-01-01', '09:00', exactISTMidnight)).toBe(false);

    // 2027-01-01T00:00:00Z == 2027-01-01 05:30:00 IST
    const utcMidnight = new Date('2027-01-01T00:00:00.000Z');
    expect(toDateString(utcMidnight)).toBe('2027-01-01');
    expect(getCampusDateTimeParts(utcMidnight).hour).toBe(5);
    expect(isPastSlotToday('2027-01-01', '09:00', utcMidnight)).toBe(false);
  });
});

describe('Booking & Availability API with Asia/Kolkata Clock', () => {
  let studentToken;
  let resource;

  beforeAll(async () => {
    await setupTestDB();
  });

  beforeEach(async () => {
    process.env.TZ = 'UTC';
    vi.useFakeTimers({ toFake: ['Date'] });
    await clearTestDB();
    await Booking.init();

    const student = await User.create({
      name: 'Student IST',
      email: 'ist@test.com',
      passwordHash: 'Pass@123',
      role: 'STUDENT',
    });
    studentToken = signToken(student);
    resource = await Resource.create({
      name: 'IST Test Lab',
      category: 'Lab',
      location: 'Block A',
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    process.env.TZ = originalTZ;
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  it('enforces Asia/Kolkata current date and slot start times via API when server is in UTC', async () => {
    // 2027-01-10T06:15:00Z == 2027-01-10 11:45 IST
    vi.setSystemTime(new Date('2027-01-10T06:15:00.000Z'));
    const student = await User.findOne({ email: 'ist@test.com' });
    const freshToken = signToken(student);

    // Past date rejected
    await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${freshToken}`)
      .send({
        resourceId: resource._id.toString(),
        bookingDate: '2027-01-09',
        timeSlot: '16:00',
        purpose: 'Past day',
      })
      .expect(400);

    // Today's 11:00 slot already started in IST (even though UTC is 06:15)
    await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${freshToken}`)
      .send({
        resourceId: resource._id.toString(),
        bookingDate: '2027-01-10',
        timeSlot: '11:00',
        purpose: 'Already started in IST',
      })
      .expect(400);

    // Today's 12:00 slot is still in the future in IST
    await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${freshToken}`)
      .send({
        resourceId: resource._id.toString(),
        bookingDate: '2027-01-10',
        timeSlot: '12:00',
        purpose: 'Future slot today',
      })
      .expect(201);

    // Availability marks 09:00-11:00 as PAST, 12:00 as PENDING, 13:00-16:00 as AVAILABLE
    const avail = await request(app)
      .get(`/api/resources/${resource._id}/availability?date=2027-01-10`)
      .set('Authorization', `Bearer ${freshToken}`)
      .expect(200);

    const bySlot = Object.fromEntries(avail.body.slots.map((s) => [s.timeSlot, s.status]));
    expect(bySlot['09:00']).toBe('PAST');
    expect(bySlot['10:00']).toBe('PAST');
    expect(bySlot['11:00']).toBe('PAST');
    expect(bySlot['12:00']).toBe('PENDING');
    expect(bySlot['13:00']).toBe('AVAILABLE');
  });

  it('uses Asia/Kolkata date when default availability date is queried near IST midnight', async () => {
    // 2027-01-10T18:45:00Z == 2027-01-11 00:15 IST
    vi.setSystemTime(new Date('2027-01-10T18:45:00.000Z'));

    const avail = await request(app)
      .get(`/api/resources/${resource._id}/availability`)
      .expect(200);

    expect(avail.body.date).toBe('2027-01-11');
    expect(avail.body.slots.every((s) => s.status === 'AVAILABLE')).toBe(true);
  });
});
