const { generateBecLetterPdf, formatDotDate, getWeekday } = require('../src/utils/becLetterPdfGenerator');
const { generateBecLetterDocx } = require('../src/utils/becLetterDocxGenerator');
const { formatBecMember, extractStaffUnit } = require('../src/utils/becMemberFormatter');
const { renderBidParagraph } = require('../src/utils/becBidParagraph');

jest.mock('../src/models/Record', () => ({
  findById: jest.fn()
}));
jest.mock('../src/models/BecLetter', () => ({
  findOne: jest.fn(),
  findOneAndUpdate: jest.fn()
}));
jest.mock('../src/models/Committee', () => ({
  findOne: jest.fn(() => ({
    populate: jest.fn(() => ({
      lean: jest.fn().mockResolvedValue(null)
    }))
  }))
}));
jest.mock('../src/models/Staff', () => ({
  findById: jest.fn(() => ({
    lean: jest.fn().mockResolvedValue(null)
  })),
  findOne: jest.fn(() => ({
    lean: jest.fn().mockResolvedValue(null)
  })),
  find: jest.fn(() => ({
    select: jest.fn(() => ({
      lean: jest.fn().mockResolvedValue([])
    }))
  }))
}));
jest.mock('../src/utils/auditLogger', () => ({
  create: jest.fn().mockResolvedValue(null)
}));

const Record = require('../src/models/Record');
const BecLetter = require('../src/models/BecLetter');
const becCtrl = require('../src/controllers/becLetterController');

describe('BEC Appointment Letter editable tender fields & Section 4 sync (backend)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('formats BEC members as "Name - Designation (Unit)" and omits empty parts cleanly', () => {
    expect(
      formatBecMember({
        name: 'P.V.N.Shashimal',
        designation: 'Chief Engineer',
        unit: 'Homagama'
      })
    ).toBe('P.V.N.Shashimal - Chief Engineer (Homagama)');

    expect(
      formatBecMember({
        name: 'P.V.N.Shashimal',
        designation: 'Chief Engineer',
        unit: ''
      })
    ).toBe('P.V.N.Shashimal - Chief Engineer');

    expect(
      formatBecMember({
        name: 'P.V.N.Shashimal',
        designation: '',
        unit: 'Homagama'
      })
    ).toBe('P.V.N.Shashimal (Homagama)');

    expect(extractStaffUnit({ area: 'Homagama' })).toBe('Homagama');
    expect(extractStaffUnit({ unit: 'WPSII', area: 'Old' })).toBe('WPSII');
  });

  it('formats YYYY-MM-DD dates to dd.mm.yyyy and English weekday without timezone drift', () => {
    expect(formatDotDate('2026-10-27')).toBe('27.10.2026');
    expect(getWeekday('2026-10-27')).toBe('Tuesday');
    expect(formatDotDate(new Date('2026-10-28T00:00:00.000Z'))).toBe('28.10.2026');
    expect(getWeekday(new Date('2026-10-28T00:00:00.000Z'))).toBe('Wednesday');
  });

  it('re-syncs unedited BEC fields from Section 4 while preserving overridden fields', async () => {
    const mockTender = {
      _id: '507f1f77bcf86cd799439011',
      tender_number: 'WPSII/T/2026/001',
      description: 'Supply of Poles',
      tec_chairman: 'P.V.N.Shashimal',
      tec_member1: 'Eng. New Member1',
      tec_member2: 'Mr. New Member2',
      bec: {
        chairman: { staffId: 's1', name: 'P.V.N.Shashimal', designation: 'Chief Engineer', unit: 'Homagama', email: 'shashimal@edl.lk' },
        member1: { staffId: 's2', name: 'Eng. New Member1', designation: 'EE', unit: 'Colombo', email: 'm1@edl.lk' },
        member2: { staffId: 's3', name: 'Mr. New Member2', designation: 'Accountant', unit: 'HQ', email: 'm2@edl.lk' },
        member3: { staffId: '', name: '', designation: '', unit: '', email: '' }
      }
    };
    const savedLetter = {
      tender_id: '507f1f77bcf86cd799439011',
      has_bec_sync_tracking: true,
      overridden_fields: ['chairman.designation'],
      chairman_name: 'Old Name Not Overridden',
      chairman_designation: 'Acting CE (Letter Override)',
      chairman_unit: 'Old Unit',
      member1_name: 'Old Member 1',
      member1_designation: 'Old Desig',
      member1_unit: 'Old Unit'
    };

    Record.findById.mockResolvedValue(mockTender);
    BecLetter.findOne.mockResolvedValue(savedLetter);

    const req = { params: { id: '507f1f77bcf86cd799439011' }, query: {} };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await becCtrl.getBecLetter(req, res, jest.fn());

    const data = res.json.mock.calls[0][0];
    // Overridden field stays customized
    expect(data.chairmanDesignation).toBe('Acting CE (Letter Override)');
    // Unedited fields sync from Section 4
    expect(data.chairmanName).toBe('P.V.N.Shashimal');
    expect(data.chairmanUnit).toBe('Homagama');
    expect(data.member1Name).toBe('Eng. New Member1');
    expect(data.member1Unit).toBe('Colombo');
    expect(data.becOverridden).toEqual(['chairman.designation']);
  });

  it('loads legacy saved BecLetter without sync tracking by falling back to stored text', async () => {
    const mockTender = {
      _id: '507f1f77bcf86cd799439011',
      tender_number: 'WPSII/T/2026/001',
      description: 'Supply of Poles',
      tec_chairman: 'Eng. Section4',
      bec: {
        chairman: { staffId: 's1', name: 'Eng. Section4', designation: 'CE', unit: 'Homagama', email: 'c@edl.lk' }
      }
    };
    const legacySaved = {
      tender_id: '507f1f77bcf86cd799439011',
      chairman_name: 'Eng. Legacy Custom',
      chairman_designation: 'Legacy Desig'
    };

    Record.findById.mockResolvedValue(mockTender);
    BecLetter.findOne.mockResolvedValue(legacySaved);

    const req = { params: { id: '507f1f77bcf86cd799439011' }, query: {} };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await becCtrl.getBecLetter(req, res, jest.fn());
    const data = res.json.mock.calls[0][0];
    expect(data.chairmanName).toBe('Eng. Legacy Custom');
    expect(data.chairmanDesignation).toBe('Legacy Desig');
  });

  it('saves edited tender fields and BEC unit/overridden flags ONLY on BecLetter and does NOT modify the original Record', async () => {
    const mockTender = {
      _id: '507f1f77bcf86cd799439011',
      tender_number: 'ORIGINAL/001',
      description: 'Original Tender Description',
      bid_closing_date: new Date('2026-10-20T00:00:00.000Z'),
      tec_chairman: 'Eng. Chairman',
      save: jest.fn()
    };

    Record.findById.mockResolvedValue(mockTender);
    BecLetter.findOne.mockImplementation(() => {
      const p = Promise.resolve(null);
      p.lean = jest.fn().mockResolvedValue(null);
      return p;
    });
    BecLetter.findOneAndUpdate.mockResolvedValue({ _id: 'letter_1' });

    const req = {
      params: { id: '507f1f77bcf86cd799439011' },
      user: { role: 'clerk1', email: 'clerk1@edl.lk', name: 'Clerk 1' },
      body: {
        tenderNumber: '  EDITED/002  ',
        tenderDescription: 'Edited Tender Description',
        bidClosingDate: '2026-10-27',
        chairmanName: 'P.V.N.Shashimal',
        chairmanDesignation: 'Chief Engineer',
        chairmanUnit: 'Homagama',
        becOverridden: ['chairman.unit'],
        reportDueDate: '2026-11-10'
      }
    };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    const next = jest.fn();

    await becCtrl.saveBecLetter(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(mockTender.tender_number).toBe('ORIGINAL/001');
    expect(mockTender.description).toBe('Original Tender Description');
    expect(mockTender.save).not.toHaveBeenCalled();

    expect(BecLetter.findOneAndUpdate).toHaveBeenCalledWith(
      { tender_id: mockTender._id },
      {
        $set: expect.objectContaining({
          tender_number: 'EDITED/002',
          tender_description: 'Edited Tender Description',
          bid_closing_date: new Date('2026-10-27'),
          chairman_unit: 'Homagama',
          overridden_fields: ['chairman.unit'],
          has_bec_sync_tracking: true
        })
      },
      { new: true, upsert: true }
    );
    expect(res.json).toHaveBeenCalled();
  });

  it('rejects empty tenderNumber when clerk1 saves BecLetter', async () => {
    const mockTender = {
      _id: '507f1f77bcf86cd799439011',
      tender_number: 'ORIGINAL/001',
      description: 'Original',
      tec_chairman: 'Eng. Chairman'
    };
    Record.findById.mockResolvedValue(mockTender);
    BecLetter.findOne.mockImplementation(() => ({
      lean: jest.fn().mockResolvedValue(null)
    }));

    const req = {
      params: { id: '507f1f77bcf86cd799439011' },
      user: { role: 'clerk1' },
      body: {
        tenderNumber: '   ',
        chairmanName: 'Eng. Chairman'
      }
    };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };

    await becCtrl.saveBecLetter(req, res, jest.fn());
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'Tender Number is required.' });
  });

  it('generates PDF and DOCX buffers with "Name - Designation (Unit)" format', async () => {
    const letterData = {
      tenderNumber: 'EDITED/2026/099',
      tenderDescription: 'Line 1 Description\nLine 2 Description',
      subjectLine1: 'Appointment of Bid Evaluation Committee',
      subjectLine2: 'Tender for Line 1 Description\nLine 2 Description',
      letterDate: '2026-10-05',
      letterDateLong: 'October 5, 2026',
      referenceNo: 'Director(WPSII)/CE(COM)/BEC/02',
      chairmanName: 'P.V.N.Shashimal',
      chairmanDesignation: 'Chief Engineer',
      chairmanUnit: 'Homagama',
      member1Name: 'Eng. Member 1',
      member1Designation: 'EE',
      member1Unit: 'Colombo',
      member2Name: 'Mr. Member 2',
      member2Designation: 'Accountant',
      member2Unit: '',
      member3Name: '',
      member3Designation: '',
      member3Unit: '',
      bidClosingDate: '2026-10-27',
      bidClosingDateFormatted: '27.10.2026',
      closingWeekday: 'Tuesday',
      closingTime: '10.00 a.m.',
      paperNoticeDate: '2026-10-01',
      paperNoticeDateFormatted: '01.10.2026',
      reportDueDate: '2026-11-10',
      reportDueDateFormatted: '10.11.2026',
      bodyParagraphs: [
        { id: 'p1', type: 'text', text: 'Appointed {chairman} for {tenderNumber} - {tenderDescription}' },
        { id: 'pm', type: 'membersBlock', text: '' },
        { id: 'p2', type: 'text', text: 'Closes on {closingDay} {bidClosingDate}.' }
      ]
    };

    const pdfBuf = await generateBecLetterPdf(letterData);
    expect(Buffer.isBuffer(pdfBuf)).toBe(true);
    expect(pdfBuf.slice(0, 4).toString()).toBe('%PDF');

    const docxBuf = await generateBecLetterDocx(letterData);
    expect(Buffer.isBuffer(docxBuf)).toBe(true);
    expect(docxBuf.length).toBeGreaterThan(1000);
  });
});
