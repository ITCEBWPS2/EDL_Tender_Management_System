import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BecLetterPage } from '../pages/clerk/BecLetterPage';
import { AuthProvider } from '../context/AuthContext';
import * as apiModule from '../utils/api';

const mockStaffList = [
  {
    id: 'staff_1',
    name: 'P.V.N.Shashimal',
    designation: 'Chief Engineer',
    area: 'Homagama',
    unit: 'Homagama',
    email: 'shashimal@edl.lk'
  },
  {
    id: 'staff_2',
    name: 'Eng. N. Perera',
    designation: 'Electrical Engineer',
    area: 'Colombo',
    unit: 'Colombo',
    email: 'perera@edl.lk'
  },
  {
    id: 'staff_3',
    name: 'Ms. K. Silva',
    designation: '',
    area: '',
    unit: '',
    email: 'silva@edl.lk'
  }
];

const baseLetterResponse = {
  tenderId: 'tender_1',
  tenderNumber: 'WPSII/T/2026/001',
  tenderDescription: 'Supply of 33kV Arresters',
  unitName: 'Commercial',
  category: 'Materials',
  hasCommittee: true,
  committeeNumber: 'COM-01',
  tenderDates: {
    bidStartDate: '2026-10-01T00:00:00.000Z',
    bidOpenDate: '2026-10-27T00:00:00.000Z',
    bidClosingDate: '2026-10-27T00:00:00.000Z',
    fileSentToTecDate: null,
    paperNoticeDate: '2026-10-01T00:00:00.000Z'
  },
  letterDate: '2026-10-05T00:00:00.000Z',
  letterDateLong: 'October 5, 2026',
  referenceNo: 'Director(WPSII)/CE(COM)/BEC/02',
  subjectLine1: 'Appointment of Bid Evaluation Committee',
  subjectLine2: 'Tender for Supply of 33kV Arresters',
  copyToText: '',
  showMembersBlock: true,
  bodyParagraphs: [
    {
      id: 'p1',
      text: 'You are here by appointed to serve as the Chairman of the BEC in respect of {tenderNumber} ({tenderDescription}).',
      bold: false,
      underline: false,
      type: 'text' as const
    },
    {
      id: 'p_members',
      text: '',
      bold: false,
      underline: false,
      type: 'membersBlock' as const
    },
    {
      id: 'p3',
      text: 'Paper notice published on {paperNoticeDate} and the bids will be closed at {closingTime} on {closingDay} {bidClosingDate}.',
      bold: false,
      underline: false,
      type: 'text' as const
    }
  ],
  chairmanName: 'P.V.N.Shashimal',
  chairmanDesignation: 'Chief Engineer',
  chairmanUnit: 'Homagama',
  chairmanEmail: 'shashimal@edl.lk',
  chairmanStaffId: 'staff_1',
  member1Name: 'Eng. A. Silva',
  member1Designation: 'EE',
  member1Unit: 'Colombo',
  member1Email: 'asilva@edl.lk',
  member1StaffId: 'staff_m1',
  member2Name: 'Mr. B. Perera',
  member2Designation: 'Accountant',
  member2Unit: 'Head Office',
  member2Email: 'bperera@edl.lk',
  member2StaffId: 'staff_m2',
  member3Name: '',
  member3Designation: '',
  member3Unit: '',
  member3Email: '',
  member3StaffId: '',
  section4Bec: {
    chairman: {
      staffId: 'staff_1',
      name: 'P.V.N.Shashimal',
      designation: 'Chief Engineer',
      unit: 'Homagama',
      email: 'shashimal@edl.lk'
    },
    member1: {
      staffId: 'staff_m1',
      name: 'Eng. A. Silva',
      designation: 'EE',
      unit: 'Colombo',
      email: 'asilva@edl.lk'
    },
    member2: {
      staffId: 'staff_m2',
      name: 'Mr. B. Perera',
      designation: 'Accountant',
      unit: 'Head Office',
      email: 'bperera@edl.lk'
    },
    member3: { staffId: '', name: '', designation: '', unit: '', email: '' }
  },
  becOverridden: [],
  paperNoticeDate: '2026-10-01T00:00:00.000Z',
  paperNoticeDateFormatted: '01.10.2026',
  closingTime: '10.00 a.m.',
  bidClosingDate: '2026-10-27T00:00:00.000Z',
  bidClosingDateFormatted: '27.10.2026',
  closingWeekday: 'Tuesday',
  reportDueDate: '2026-11-10T00:00:00.000Z',
  reportDueDateFormatted: '10.11.2026',
  signatoryName: 'Eng. K.A.K. Jayathilake',
  signatoryTitle: 'Actg. Chief Engineer (Commercial & Admin)',
  signatoryOffice: 'Distribution Division 02',
  footerRef: 'Clk1/CE(Com)',
  officeAddress: ['Office of the Director (WPSII),'],
  isSaved: false
};

function renderWithRole(role: string, initialData = baseLetterResponse) {
  sessionStorage.setItem('authToken', 'test-token');
  sessionStorage.setItem('user', JSON.stringify({ role, email: 'user@edl.lk', name: 'Test User' }));

  const apiSpy = vi.spyOn(apiModule, 'apiFetch').mockImplementation(async (url: string, options?: RequestInit) => {
    if (url === '/api/staff') {
      return {
        ok: true,
        json: async () => mockStaffList
      } as Response;
    }
    if (url.includes('/bec-letter/download')) {
      return {
        ok: true,
        blob: async () => new Blob(['file-content'], { type: 'application/pdf' })
      } as unknown as Response;
    }
    if (options?.method === 'PUT') {
      const body = JSON.parse(String(options.body || '{}'));
      return {
        ok: true,
        json: async () => ({
          message: 'Saved',
          data: {
            ...initialData,
            ...body,
            isSaved: true
          }
        })
      } as Response;
    }
    return {
      ok: true,
      json: async () => JSON.parse(JSON.stringify(initialData))
    } as Response;
  });

  render(
    <MemoryRouter initialEntries={['/clerk/clerk1/tenders/tender_1/bec-letter']}>
      <AuthProvider>
        <Routes>
          <Route path="/clerk/clerk1/tenders/:id/bec-letter" element={<BecLetterPage />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );

  return apiSpy;
}

describe('BecLetterPage editable tender fields, calendar picker & Section 4 BEC link', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
    if (!window.URL.createObjectURL) {
      window.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    }
    if (!window.URL.revokeObjectURL) {
      window.URL.revokeObjectURL = vi.fn();
    }
  });

  it('makes Tender No, Bid Closing Date, and Tender Description editable for clerk1 and updates preview, Save, PDF/Word', async () => {
    const apiSpy = renderWithRole('clerk1');

    await waitFor(() => {
      expect(screen.getByText('Tender Details')).toBeInTheDocument();
    });

    expect(screen.queryByText('read-only')).not.toBeInTheDocument();
    expect(screen.getByText('Prefilled from tender record, you can edit')).toBeInTheDocument();

    const tenderNoInput = screen.getByLabelText(/Tender No/i) as HTMLInputElement;
    const descTextarea = screen.getByLabelText(/Tender Description/i) as HTMLTextAreaElement;
    const closingDateInput = document.getElementById('bec-bid-closing-date') as HTMLInputElement;

    expect(tenderNoInput.readOnly).toBe(false);
    expect(descTextarea.readOnly).toBe(false);
    expect(closingDateInput.readOnly).toBe(false);

    // Prefilled Bid Closing Date in Notice & Timing shows "Tuesday 27.10.2026"
    expect(screen.getByTestId('bid-closing-date-display')).toHaveTextContent('Tuesday 27.10.2026');

    // Click Bid Closing Date field -> opens calendar popup and selects day 28
    fireEvent.click(closingDateInput);
    const day28Btn = await screen.findByRole('button', { name: '28' });
    fireEvent.click(day28Btn);

    expect(screen.getByTestId('bid-closing-date-display')).toHaveTextContent('Wednesday 28.10.2026');
    const daySelect = document.getElementById('bec-closing-day') as HTMLSelectElement;
    expect(daySelect.value).toBe('Wednesday');

    // Manual Day override shows non-blocking mismatch hint + "Use Wednesday" link
    fireEvent.change(daySelect, { target: { value: 'Friday' } });
    expect(screen.getByText('Day does not match the date (Wednesday)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Use Wednesday' }));
    expect(daySelect.value).toBe('Wednesday');

    // Edit Tender No and Tender Description
    fireEvent.change(tenderNoInput, { target: { value: '  WPSII/T/2026/999  ' } });
    fireEvent.blur(tenderNoInput);
    expect(tenderNoInput.value).toBe('WPSII/T/2026/999');

    fireEvent.change(descTextarea, { target: { value: 'Supply of Pole-Mounted Transformers' } });

    // Wait for 150ms live preview debounce
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 220));
    });

    const printArea = document.getElementById('bec-letter-print-area')!;
    expect(printArea).toHaveTextContent('Tender No. WPSII/T/2026/999');
    expect(printArea).toHaveTextContent('Tender for Supply of Pole-Mounted Transformers');
    expect(printArea).toHaveTextContent('on Wednesday 28.10.2026.');

    // New maroon-lined Tel / Fax / e-Mail footer (and old footer removed)
    expect(printArea).not.toHaveTextContent('PV00338637');
    expect(printArea).not.toHaveTextContent('Office of the Director (Western Province South II)');
    expect(printArea).toHaveTextContent('Tel: (+94 11) 2880600');
    expect(printArea).toHaveTextContent('Fax: (+94 11) 2880694');
    expect(printArea).toHaveTextContent('e-Mail: director.wps2@edl.lk');
    expect(printArea.querySelector('a[href^="mailto:"]')).toBeNull();

    // Save Details sends edited values in PUT body
    fireEvent.click(screen.getByRole('button', { name: /Save Details/i }));
    await waitFor(() => {
      expect(apiSpy).toHaveBeenCalledWith(
        '/api/tenders/tender_1/bec-letter',
        expect.objectContaining({
          method: 'PUT',
          body: expect.stringContaining('"tenderNumber":"WPSII/T/2026/999"')
        })
      );
    });

    const putCall = apiSpy.mock.calls.find(c => c[1]?.method === 'PUT');
    const putBody = JSON.parse(String(putCall?.[1]?.body));
    expect(putBody.tenderNumber).toBe('WPSII/T/2026/999');
    expect(putBody.tenderDescription).toBe('Supply of Pole-Mounted Transformers');
    expect(putBody.bidClosingDate).toBe('2026-10-28');

    // Download PDF and Word send POST with edited values
    fireEvent.click(screen.getByRole('button', { name: /Download PDF/i }));
    await waitFor(() => {
      expect(apiSpy).toHaveBeenCalledWith(
        '/api/tenders/tender_1/bec-letter/download?format=pdf',
        expect.objectContaining({ method: 'POST' })
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /Download Word/i }));
    await waitFor(() => {
      expect(apiSpy).toHaveBeenCalledWith(
        '/api/tenders/tender_1/bec-letter/download?format=docx',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('auto-fills BEC members from Section 4 in "Name - Designation (Unit)" format, supports editing, staff picker, and Reset to Section 4', async () => {
    const apiSpy = renderWithRole('clerk1');

    await waitFor(() => {
      expect(screen.getByText('Auto-filled from Section 4')).toBeInTheDocument();
    });

    expect(screen.getByTestId('bec-slot-formatted-chairman')).toHaveTextContent(
      'P.V.N.Shashimal - Chief Engineer (Homagama)'
    );
    expect(screen.getByTestId('bec-slot-formatted-member1')).toHaveTextContent(
      'Eng. A. Silva - EE (Colombo)'
    );
    expect(screen.getByTestId('bec-slot-formatted-member2')).toHaveTextContent(
      'Mr. B. Perera - Accountant (Head Office)'
    );

    const printArea = document.getElementById('bec-letter-print-area')!;
    expect(printArea).toHaveTextContent('P.V.N.Shashimal - Chief Engineer (Homagama)');
    expect(printArea).toHaveTextContent('Eng. A. Silva - EE (Colombo)');
    expect(printArea).toHaveTextContent('Mr. B. Perera - Accountant (Head Office)');

    // Edit Chairman Unit -> marks overridden & shows "Reset to Section 4"
    const chairmanBlock = screen.getByTestId('bec-slot-chairman');
    const chairmanInputs = chairmanBlock.querySelectorAll('input[type="text"]');
    const chairmanUnitInput = chairmanInputs[2] as HTMLInputElement;
    fireEvent.change(chairmanUnitInput, { target: { value: 'Kotte' } });

    expect(screen.getByTestId('bec-slot-formatted-chairman')).toHaveTextContent(
      'P.V.N.Shashimal - Chief Engineer (Kotte)'
    );
    const resetLink = screen.getByRole('button', { name: 'Reset to Section 4' });
    fireEvent.click(resetLink);
    expect(screen.getByTestId('bec-slot-formatted-chairman')).toHaveTextContent(
      'P.V.N.Shashimal - Chief Engineer (Homagama)'
    );

    // Pick another staff member for Member 1 using "Select from staff"
    const pickerBtn = screen.getByRole('button', { name: 'Select from staff for Member 1' });
    fireEvent.click(pickerBtn);
    const staffOption = await screen.findByText('Eng. N. Perera - Electrical Engineer (Colombo)');
    fireEvent.click(staffOption);

    expect(screen.getByTestId('bec-slot-formatted-member1')).toHaveTextContent(
      'Eng. N. Perera - Electrical Engineer (Colombo)'
    );

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 220));
    });
    expect(printArea).toHaveTextContent('Eng. N. Perera - Electrical Engineer (Colombo)');

    fireEvent.click(screen.getByRole('button', { name: /Save Details/i }));
    await waitFor(() => {
      expect(apiSpy).toHaveBeenCalledWith(
        '/api/tenders/tender_1/bec-letter',
        expect.objectContaining({
          method: 'PUT',
          body: expect.stringContaining('"member1Name":"Eng. N. Perera"')
        })
      );
    });
  });

  it('shows soft hint without blocking save when designation/unit is missing on a member', async () => {
    const apiSpy = renderWithRole('clerk1', {
      ...baseLetterResponse,
      member2Name: 'Ms. K. Silva',
      member2Designation: '',
      member2Unit: ''
    });

    await waitFor(() => {
      expect(screen.getByText('Designation/unit missing in staff record, please enter it')).toBeInTheDocument();
    });

    // Save still succeeds (not blocked by missing designation/unit)
    fireEvent.click(screen.getByRole('button', { name: /Save Details/i }));
    await waitFor(() => {
      expect(apiSpy).toHaveBeenCalledWith(
        '/api/tenders/tender_1/bec-letter',
        expect.objectContaining({ method: 'PUT' })
      );
    });
  });

  it('shows dd/mm/yyyy placeholder when bidClosingDate is empty and validates required fields', async () => {
    renderWithRole('clerk1', {
      ...baseLetterResponse,
      bidClosingDate: null as unknown as string,
      bidClosingDateFormatted: '',
      closingWeekday: ''
    });

    await waitFor(() => {
      expect(screen.getByText('Tender Details')).toBeInTheDocument();
    });

    const closingDateInput = document.getElementById('bec-bid-closing-date') as HTMLInputElement;
    expect(closingDateInput.placeholder).toBe('dd/mm/yyyy');

    const tenderNoInput = screen.getByLabelText(/Tender No/i) as HTMLInputElement;
    fireEvent.change(tenderNoInput, { target: { value: '   ' } });
    fireEvent.blur(tenderNoInput);

    expect(screen.getByText('Tender No is required.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Save Details/i }));
    expect(screen.getAllByText('Tender No is required.').length).toBeGreaterThanOrEqual(1);

    fireEvent.change(tenderNoInput, { target: { value: 'WPSII/T/2026/123' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Details/i }));
    expect(screen.getByText('Bid Closing Date is required.')).toBeInTheDocument();
  });

  it('switches bid calling method between Letters emailed to vendors and Paper notice published', async () => {
    const apiSpy = renderWithRole('clerk1');

    await waitFor(() => {
      expect(screen.getByText('Bid calling method')).toBeInTheDocument();
    });

    const emailedRadio = screen.getByLabelText('Letters emailed to vendors') as HTMLInputElement;
    const paperRadio = screen.getByLabelText('Paper notice published') as HTMLInputElement;
    expect(paperRadio.checked).toBe(true);
    expect(emailedRadio.checked).toBe(false);

    // Switch to Variant A (Letters emailed to vendors)
    fireEvent.click(emailedRadio);
    expect(emailedRadio.checked).toBe(true);
    expect(screen.getByLabelText(/Letters emailed on/i)).toBeInTheDocument();

    const emailedDateInput = document.getElementById('bec-emailed-date') as HTMLInputElement;
    fireEvent.change(emailedDateInput, { target: { value: '15/10/2026' } });

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 220));
    });

    const printArea = document.getElementById('bec-letter-print-area')!;
    expect(printArea).toHaveTextContent(
      'Please note that the letters of bid calling to venders had been emailed on 15.10.2026. The bid will be closed at 10.00 am on Tuesday 27.10.2026.'
    );
    expect(printArea).not.toHaveTextContent('Paper notice published on');

    fireEvent.click(screen.getByRole('button', { name: /Save Details/i }));
    await waitFor(() => {
      expect(apiSpy).toHaveBeenCalledWith(
        '/api/tenders/tender_1/bec-letter',
        expect.objectContaining({
          method: 'PUT',
          body: expect.stringContaining('"bidCallingVariant":"emailed"')
        })
      );
    });
  });

  it('keeps tender fields read-only for non-clerk roles such as ce_com', async () => {
    renderWithRole('ce_com');

    await waitFor(() => {
      expect(screen.getByText('From Tender Record')).toBeInTheDocument();
    });

    expect(screen.getByText('read-only')).toBeInTheDocument();
    const readOnlyInputs = document.querySelectorAll('input[readonly], textarea[readonly]');
    expect(readOnlyInputs.length).toBeGreaterThanOrEqual(3);
  });
});
