require('./setup');
const request = require('supertest');
const mongoose = require('mongoose');
const { setupDatabase, createTestApp, generateTestToken } = require('./setup');
const Record = require('../src/models/Record');
const User = require('../src/models/User');

describe('Tender Sequence & Number Validation', () => {
  setupDatabase();
  const app = createTestApp();
  let clerk1Token;
  let testClerk1User;

  beforeAll(async () => {
    // Ensure test user and clean test data exist in DB
    await User.deleteMany({ email: 'clerk1_seq@ceb.lk' });
    await Record.deleteMany({ tender_number: /WPSII\/[TQ]\/2099\//i });
    testClerk1User = await User.create({
      username: 'test_clerk_seq',
      name: 'Test Clerk 1',
      email: 'clerk1_seq@ceb.lk',
      password: 'password123',
      role: 'Clerk 1',
      epf_number: '99881',
      must_change_password: false,
      status: 'Active'
    });
    clerk1Token = generateTestToken({
      id: testClerk1User._id.toString(),
      email: testClerk1User.email,
      role: 'Clerk 1',
      epfNumber: '99881'
    });
  });

  afterAll(async () => {
    if (mongoose.connection.readyState !== 0) {
      await User.deleteMany({ email: 'clerk1_seq@ceb.lk' });
      await Record.deleteMany({ tender_number: /WPSII\/[TQ]\/2099\//i });
    }
  });

  it('returns nextNumber: null when no tender exists for that type + year', async () => {
    const res = await request(app)
      .get('/api/tenders/next-number?type=T&year=2099')
      .set('Authorization', `Bearer ${clerk1Token}`);

    expect(res.status).toBe(200);
    expect(res.body.nextNumber).toBeNull();
  });

  it('reads highest existing sequence + 1 when tender exists (and parses 0005 as 5)', async () => {
    await Record.create({
      tender_number: 'WPSII/T/2099/0005',
      pl_code: 'A0001',
      relevant_to: 'Transmission',
      category: 'Goods',
      description: 'Test Old Padded Tender'
    });

    const res = await request(app)
      .get('/api/tenders/next-number?type=T&year=2099')
      .set('Authorization', `Bearer ${clerk1Token}`);

    expect(res.status).toBe(200);
    expect(res.body.nextNumber).toBe(6);
    expect(res.body.formatted).toBe('WPSII/T/2099/6');
  });

  it('keeps separate sequences for T and Q (Q remains null when none exists)', async () => {
    const resQ = await request(app)
      .get('/api/tenders/next-number?type=Q&year=2099')
      .set('Authorization', `Bearer ${clerk1Token}`);

    expect(resQ.status).toBe(200);
    expect(resQ.body.nextNumber).toBeNull();

    const resT = await request(app)
      .get('/api/tenders/next-number?type=T&year=2099')
      .set('Authorization', `Bearer ${clerk1Token}`);

    expect(resT.status).toBe(200);
    expect(resT.body.nextNumber).toBe(6);
  });

  it('GET /api/tenders/check-number returns exists: true|false', async () => {
    const checkExists = await request(app)
      .get('/api/tenders/check-number?tenderNumber=WPSII/T/2099/0005')
      .set('Authorization', `Bearer ${clerk1Token}`);

    expect(checkExists.status).toBe(200);
    expect(checkExists.body.exists).toBe(true);

    const checkNotExists = await request(app)
      .get('/api/tenders/check-number?tenderNumber=WPSII/T/2099/999')
      .set('Authorization', `Bearer ${clerk1Token}`);

    expect(checkNotExists.status).toBe(200);
    expect(checkNotExists.body.exists).toBe(false);
  });

  it('saves the exact tender number typed by user and rejects duplicates with HTTP 409', async () => {
    const validBody = {
      tenderNumber: 'WPSII/Q/2099/5',
      plCode: 'A0001',
      relevantTo: 'Transmission',
      category: 'Goods',
      description: 'Custom Sequence Tender'
    };

    // Save first time with sequence 5
    const createRes = await request(app)
      .post('/api/records')
      .set('Authorization', `Bearer ${clerk1Token}`)
      .send(validBody);

    expect(createRes.status).toBe(201);
    expect(createRes.body.tenderNumber).toBe('WPSII/Q/2099/5');

    // Next number suggestion for Q/2099 should now be 6
    const nextQ = await request(app)
      .get('/api/tenders/next-number?type=Q&year=2099')
      .set('Authorization', `Bearer ${clerk1Token}`);

    expect(nextQ.status).toBe(200);
    expect(nextQ.body.nextNumber).toBe(6);
    expect(nextQ.body.formatted).toBe('WPSII/Q/2099/6');

    // Duplicate save with sequence 5 should be rejected with 409
    const dupRes = await request(app)
      .post('/api/records')
      .set('Authorization', `Bearer ${clerk1Token}`)
      .send(validBody);

    expect(dupRes.status).toBe(409);
    expect(dupRes.body.message).toMatch(/Tender number already exists/i);
  });
});
