const { normalizeSriLankanPhone, splitAndNormalizePhones } = require('../src/utils/phone');

describe('normalizeSriLankanPhone', () => {
  test.each([
    ['011 2576999', '+94112576999', 'valid'],
    ['077 0188626', '+94770188626', 'valid'],
    ['071-5965186', '+94715965186', 'valid'],
    ['033-2257428', '+94332257428', 'valid'],
    ['0112 445001', '+94112445001', 'valid'],
    ['011 2 736600', '+94112736600', 'valid'],
    ['038 2222630', '+94382222630', 'valid'],
    ['+94 11 2345678', '+94112345678', 'valid'],
    ['0094771234567', '+94771234567', 'valid'],
    ['94771234567', '+94771234567', 'valid'],
    ['771234567', '+94771234567', 'valid'],
    ['034 2253220 (Fax)', '+94342253220', 'valid'],
    ['+61 415629858', '+61415629858', 'foreign'],
    ['011-308730', '', 'invalid'],
    ['011 436151-171', '', 'invalid']
  ])('normalizes %s -> %s (%s)', (input, expectedValue, expectedStatus) => {
    const res = normalizeSriLankanPhone(input);
    expect(res.value).toBe(expectedValue);
    expect(res.status).toBe(expectedStatus);
  });

  test('splits multiple numbers and deduplicates', () => {
    const res = splitAndNormalizePhones('011 2576999 / 077 0188626, 011-2576999');
    expect(res.valid).toEqual(['+94112576999', '+94770188626']);
  });
});
