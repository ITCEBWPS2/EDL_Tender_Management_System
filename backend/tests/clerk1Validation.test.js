require('./setup');
const { validateCreateRecord, validateUpdateRecord } = require('../src/validators/recordValidator');
const Record = require('../src/models/Record');

describe('Clerk 1 Validation & pl_code field', () => {
  const runValidation = (middleware, body, role = 'Clerk 1') => {
    const req = {
      body,
      user: { role, email: 'clerk1@ceb.lk' }
    };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    const next = jest.fn();
    middleware(req, res, next);
    return { req, res, next };
  };

  describe('Model pl_code definition', () => {
    it('should have pl_code field in Record model schema', () => {
      const record = new Record({
        tender_number: 'WPSII/T/2026/0001',
        pl_code: 'A0012'
      });
      expect(record.pl_code).toBe('A0012');
    });

    it('defaults pl_code to empty string', () => {
      const record = new Record({
        tender_number: 'WPSII/T/2026/0002'
      });
      expect(record.pl_code).toBe('');
    });
  });

  describe('Clerk 1 Tender Form Server Validation', () => {
    const validClerk1Body = {
      tenderNumber: 'WPSII/T/2026/0001',
      plCode: 'A0012',
      relevantTo: 'Transmission',
      category: 'Goods',
      description: 'Procurement of Transformers',
      bidStartDate: '2026-01-01',
      bidClosingDate: '2026-01-15',
      bidOpenDate: '2026-01-15',
      fileSentToTecDate: '2026-01-20'
    };

    it('passes validation for valid Clerk 1 data', () => {
      const { next, res } = runValidation(validateCreateRecord, validClerk1Body, 'Clerk 1');
      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('accepts Quotation format WPSII/Q/2026/0005', () => {
      const body = { ...validClerk1Body, tenderNumber: 'WPSII/Q/2026/0005' };
      const { next, res } = runValidation(validateCreateRecord, body, 'Clerk 1');
      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('rejects invalid Tender Number format for Clerk 1', () => {
      const body = { ...validClerk1Body, tenderNumber: 'INVALID-TENDER-FORMAT' };
      const { next, res } = runValidation(validateCreateRecord, body, 'Clerk 1');
      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        message: expect.stringMatching(/Tender Number must follow the format/i)
      }));
    });

    it('rejects invalid PL Code format (must be one letter + 4 digits)', () => {
      const invalidPls = ['B12', 'A123', 'A12345', '1234', 'Aabcd', 'AB1234', 'A123456'];
      for (const pl of invalidPls) {
        const body = { ...validClerk1Body, plCode: pl };
        const { next, res } = runValidation(validateCreateRecord, body, 'Clerk 1');
        expect(next).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
          message: expect.stringMatching(/PL Code/i)
        }));
      }
    });

    it('requires PL Code when category is Materials or Goods', () => {
      const body = { ...validClerk1Body, category: 'Materials', plCode: '' };
      const { next, res } = runValidation(validateCreateRecord, body, 'Clerk 1');
      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        message: expect.stringMatching(/PL Code is required for Materials tenders/i)
      }));
    });

    it('allows empty PL Code when category is Services, Works, or Consultancy', () => {
      const categories = ['Services', 'Works', 'Consultancy', 'Civil', 'Hiring Vehicle', 'Janitorial', 'Security', 'Renting Building', 'Other'];
      for (const cat of categories) {
        const body = { ...validClerk1Body, category: cat, plCode: '' };
        const { next, res } = runValidation(validateCreateRecord, body, 'Clerk 1');
        expect(next).toHaveBeenCalled();
        expect(res.status).not.toHaveBeenCalled();
      }
    });

    it('validates PL Code format on non-Materials categories only when filled', () => {
      const bodyInvalid = { ...validClerk1Body, category: 'Services', plCode: 'B12' };
      const { next: nextInv, res: resInv } = runValidation(validateCreateRecord, bodyInvalid, 'Clerk 1');
      expect(nextInv).not.toHaveBeenCalled();
      expect(resInv.status).toHaveBeenCalledWith(400);
      expect(resInv.json).toHaveBeenCalledWith(expect.objectContaining({
        message: expect.stringMatching(/PL Code must be one letter followed by 4 digits/i)
      }));

      const bodyValid = { ...validClerk1Body, category: 'Services', plCode: 'B3801' };
      const { next: nextVal, res: resVal } = runValidation(validateCreateRecord, bodyValid, 'Clerk 1');
      expect(nextVal).toHaveBeenCalled();
      expect(resVal.status).not.toHaveBeenCalled();
    });

    it('rejects when bidClosingDate is before bidStartDate', () => {
      const body = {
        ...validClerk1Body,
        bidStartDate: '2026-02-15',
        bidClosingDate: '2026-02-01'
      };
      const { next, res } = runValidation(validateCreateRecord, body, 'Clerk 1');
      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        message: expect.stringMatching(/Bid Closing Date must be on or after Bid Start Date/i)
      }));
    });

    it('rejects when bidOpenDate is before bidClosingDate', () => {
      const body = {
        ...validClerk1Body,
        bidClosingDate: '2026-02-15',
        bidOpenDate: '2026-02-10'
      };
      const { next, res } = runValidation(validateCreateRecord, body, 'Clerk 1');
      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        message: expect.stringMatching(/Tender Open Date must be on or after Bid Closing Date/i)
      }));
    });

    it('rejects when fileSentToTecDate is before bidOpenDate', () => {
      const body = {
        ...validClerk1Body,
        bidOpenDate: '2026-02-15',
        fileSentToTecDate: '2026-02-10'
      };
      const { next, res } = runValidation(validateCreateRecord, body, 'Clerk 1');
      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        message: expect.stringMatching(/File Sent to (TEC|BEC) Date must be on or after Tender Open Date/i)
      }));
    });

    it('does not break existing Admin creation with legacy tender number format and no PL code', () => {
      const adminBody = {
        tenderNumber: 'CEB/WPS2/2026/TEST-001',
        relevantTo: 'Distribution Division',
        category: 'Electrical Equipment',
        description: 'Procurement of Distribution Transformers'
      };
      const { next, res } = runValidation(validateCreateRecord, adminBody, 'Admin');
      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });
  });
});
