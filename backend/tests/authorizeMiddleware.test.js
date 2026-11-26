require('./setup');
const { authorize } = require('../src/middleware/auth');

describe('authorize middleware', () => {
  it('should treat "Super Admin" as "Admin" and permit access to Admin-only routes', () => {
    const middleware = authorize('Admin');
    const req = { user: { role: 'Super Admin', email: 'superadmin@ceb.lk' } };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    const next = jest.fn();

    middleware(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  it('should accept lowercase "super admin" when "admin" is authorized', () => {
    const middleware = authorize('admin');
    const req = { user: { role: 'super admin', email: 'superadmin@ceb.lk' } };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    const next = jest.fn();

    middleware(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  it('should reject unauthorized roles when only Admin is allowed', () => {
    const middleware = authorize('Admin');
    const req = { user: { role: 'Clerk', email: 'clerk@ceb.lk' } };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    const next = jest.fn();

    middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      message: expect.stringMatching(/not authorized/i)
    }));
  });

  it('should allow Clerk 1, Clerk 2, Clerk 3, Clerk 4 on Clerk-family authorized routes (case-insensitive and trimmed)', () => {
    const middleware = authorize('Clerk');
    const clerkRoles = ['Clerk 1', ' clerk 2 ', 'CLERK 3', 'clerk 4', 'Clerk'];

    for (const role of clerkRoles) {
      const req = { user: { role, email: 'clerk@ceb.lk' } };
      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn()
      };
      const next = jest.fn();

      middleware(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    }
  });

  it('should support specific Clerk 1 authorization', () => {
    const middleware = authorize('Clerk 1');

    // Clerk 1 passes (case-insensitive and trimmed)
    const req1 = { user: { role: ' clerk 1 ', email: 'clerk1@ceb.lk' } };
    const res1 = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next1 = jest.fn();
    middleware(req1, res1, next1);
    expect(next1).toHaveBeenCalled();

    // Clerk 2 is rejected
    const req2 = { user: { role: 'Clerk 2', email: 'clerk2@ceb.lk' } };
    const res2 = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next2 = jest.fn();
    middleware(req2, res2, next2);
    expect(next2).not.toHaveBeenCalled();
    expect(res2.status).toHaveBeenCalledWith(403);
  });
});
