const { renderBecEmail } = require('../src/templates/becAppointment');

describe('BEC Appointment Email Template Renderer', () => {
  const fullData = {
    member_name: 'Eng. Janaka Wickramasinghe',
    role: 'Member 1',
    tender_no: 'WPSII/T/2026/045',
    tender_for: 'Supply and Delivery of 33kV Surge Arresters',
    chairman_name: 'Eng. K. A. Perera (Chief Engineer)',
    member1_name: 'Eng. Janaka Wickramasinghe',
    member2_name: 'Mr. Sunil Shantha',
    member3_name: 'Ms. Dilani Silva',
    clerk_name: 'Nimal Bandara',
    clerk_designation: 'Clerk 1 (Procurement)',
    clerk_email: 'nimal.bandara@edl.lk',
    clerk_phone: '+94 11 234 5678'
  };

  it('renders 4-member committee with all details correctly', () => {
    const res = renderBecEmail(fullData);

    expect(res.subject).toBe('BEC Appointment - Tender WPSII/T/2026/045');

    // Text checks
    expect(res.text).toContain('Dear Eng. Janaka Wickramasinghe,');
    expect(res.text).toContain('APPOINTMENT AS MEMBER 1 – BID EVALUATION COMMITTEE (BEC)');
    expect(res.text).toContain('You have been appointed as the Member 1 of the Bid Evaluation Committee');
    expect(res.text).toContain('Tender No  : WPSII/T/2026/045');
    expect(res.text).toContain('Tender for  : Supply and Delivery of 33kV Surge Arresters');
    expect(res.text).toContain('Chairman   : Eng. K. A. Perera (Chief Engineer)');
    expect(res.text).toContain('Member 1   : Eng. Janaka Wickramasinghe');
    expect(res.text).toContain('Member 2   : Mr. Sunil Shantha');
    expect(res.text).toContain('Member 3   : Ms. Dilani Silva');
    expect(res.text).toContain('Clerk 1 (Procurement)');
    expect(res.text).toContain('Email: nimal.bandara@edl.lk  |  Tel: +94 11 234 5678');
    expect(res.text).not.toContain('undefined');
    expect(res.text).not.toContain('null');

    // HTML checks
    expect(res.html).toContain('Dear Eng. Janaka Wickramasinghe,');
    expect(res.html).toContain('APPOINTMENT AS MEMBER 1 &ndash; BID EVALUATION COMMITTEE (BEC)');
    expect(res.html).toContain('Member 3');
    expect(res.html).toContain('Ms. Dilani Silva');
    expect(res.html).toContain('Email: nimal.bandara@edl.lk  |  Tel: +94 11 234 5678');
  });

  it('omits Member 3 line when there are only 3 members', () => {
    const dataWithoutM3 = {
      ...fullData,
      member3_name: ''
    };
    const res = renderBecEmail(dataWithoutM3);

    expect(res.text).not.toContain('Member 3');
    expect(res.html).not.toContain('Member 3');
    expect(res.text).toContain('Member 2   : Mr. Sunil Shantha');
  });

  it('omits phone and designation when missing without dangling separators', () => {
    const dataMinimalClerk = {
      ...fullData,
      clerk_designation: '',
      clerk_phone: ''
    };
    const res = renderBecEmail(dataMinimalClerk);

    expect(res.text).not.toContain('Tel:');
    expect(res.text).not.toContain('|');
    expect(res.text).toContain('Email: nimal.bandara@edl.lk');
    expect(res.html).not.toContain('Tel:');
    expect(res.html).toContain('Email: nimal.bandara@edl.lk');
  });

  it('escapes special characters to prevent HTML injection', () => {
    const dataSpecialChars = {
      ...fullData,
      member_name: '<script>alert("xss")</script> & "special"',
      tender_for: 'Hardware <test> & software'
    };
    const res = renderBecEmail(dataSpecialChars);

    expect(res.html).not.toContain('<script>');
    expect(res.html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &quot;special&quot;');
    expect(res.html).toContain('Hardware &lt;test&gt; &amp; software');
    expect(res.text).toContain('<script>alert("xss")</script> & "special"');
  });
});
