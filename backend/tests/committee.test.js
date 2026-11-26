const { setupDatabase, createTestApp, generateTestToken } = require('./setup');
const request = require('supertest');
const mongoose = require('mongoose');
const Committee = require('../src/models/Committee');
const User = require('../src/models/user');

describe('Committee Management Endpoints & Permissions', () => {
  setupDatabase();
  const app = createTestApp();

  let clerkToken;
  let adminToken;
  let testCommitteeId;

  beforeAll(async () => {
    // Insert actual User documents in DB so protect middleware finds them
    const clerkUser = await User.create({
      name: 'Test Clerk 1',
      email: `testclerk1_${Date.now()}@ceb.lk`,
      password: 'Password123!',
      epf_number: `EPF_${Date.now()}_1`,
      role: 'Clerk 1',
      status: 'Active'
    });

    const adminUser = await User.create({
      name: 'Test Admin',
      email: `testadmin_${Date.now()}@ceb.lk`,
      password: 'Password123!',
      epf_number: `EPF_${Date.now()}_2`,
      role: 'Admin',
      status: 'Active'
    });

    clerkToken = generateTestToken({
      id: clerkUser._id.toString(),
      _id: clerkUser._id.toString(),
      email: clerkUser.email,
      name: clerkUser.name,
      role: clerkUser.role
    });

    adminToken = generateTestToken({
      id: adminUser._id.toString(),
      _id: adminUser._id.toString(),
      email: adminUser.email,
      name: adminUser.name,
      role: adminUser.role
    });
  });

  afterAll(async () => {
    try {
      if (mongoose.connection.readyState !== 0) {
        await Committee.deleteMany({ committee_number: /^TEST_TEC/ });
        await User.deleteMany({ email: /^test(clerk1|admin)_/ });
      }
    } catch (e) {
      // ignore
    }
  });

  it('allows Clerk 1 to view active committees', async () => {
    const res = await request(app)
      .get('/api/committees')
      .set('Authorization', `Bearer ${clerkToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('allows Clerk 1 to create a new committee with valid unique members', async () => {
    const committeeNumber = `TEST_TEC_${Date.now()}`;
    const payload = {
      committeeNumber,
      chairman: 'Eng. Bandara',
      member1: 'Mr. Kumara',
      member2: 'Ms. Dilrukshi',
      member3: 'Mr. Saman'
    };

    const res = await request(app)
      .post('/api/committees')
      .set('Authorization', `Bearer ${clerkToken}`)
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.committeeNumber).toBe(committeeNumber);
    expect(res.body.chairman).toBe('Eng. Bandara');
    expect(res.body.member1).toBe('Eng. Bandara');
    expect(res.body.member2).toBe('Mr. Kumara');
    expect(res.body.member3).toBe('Ms. Dilrukshi');
    expect(res.body.member4).toBe('Mr. Saman');
    expect(res.body.createdByName).toBeDefined();

    testCommitteeId = res.body.id || res.body._id;
  });

  it('rejects duplicate committee number', async () => {
    const existing = await Committee.findOne({ committee_number: /^TEST_TEC/ });
    if (!existing) return;

    const res = await request(app)
      .post('/api/committees')
      .set('Authorization', `Bearer ${clerkToken}`)
      .send({
        committeeNumber: existing.committee_number,
        chairman: 'Person A',
        member1: 'Person B',
        member2: 'Person C'
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/already exists/i);
  });

  it('rejects duplicate persons across committee roles', async () => {
    const res = await request(app)
      .post('/api/committees')
      .set('Authorization', `Bearer ${clerkToken}`)
      .send({
        committeeNumber: `TEST_TEC_DUP_${Date.now()}`,
        chairman: 'Eng. Bandara',
        member1: 'Eng. Bandara', // DUPLICATE
        member2: 'Ms. Dilrukshi'
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/cannot be assigned to multiple roles/i);
  });

  it('blocks Clerk 1 from deleting a committee (403 Forbidden)', async () => {
    if (!testCommitteeId) return;

    const res = await request(app)
      .delete(`/api/committees/${testCommitteeId}`)
      .set('Authorization', `Bearer ${clerkToken}`);

    expect(res.status).toBe(403);
  });

  it('allows Admin to deactivate a committee via PATCH', async () => {
    if (!testCommitteeId) return;

    const res = await request(app)
      .patch(`/api/committees/${testCommitteeId}/deactivate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Inactive' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('Inactive');
  });

  it('excludes Inactive committee from Clerk 1 list, but includes in Admin list', async () => {
    if (!testCommitteeId) return;

    const clerkRes = await request(app)
      .get('/api/committees')
      .set('Authorization', `Bearer ${clerkToken}`);

    expect(clerkRes.status).toBe(200);
    const foundInClerk = clerkRes.body.some(c => (c.id || c._id) === testCommitteeId);
    expect(foundInClerk).toBe(false);

    const adminRes = await request(app)
      .get('/api/committees/admin')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(adminRes.status).toBe(200);
    const foundInAdmin = adminRes.body.some(c => (c.id || c._id) === testCommitteeId);
    expect(foundInAdmin).toBe(true);
  });
});
