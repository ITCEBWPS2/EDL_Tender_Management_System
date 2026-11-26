import { describe, it, expect } from 'vitest';
import { getRolePrefix, isClerkRole, getClerkLevel } from '../utils/rolePath';

describe('getRolePrefix utility', () => {
  it('maps admin and super admin to /admin (case-insensitive and trimmed)', () => {
    expect(getRolePrefix('admin')).toBe('/admin');
    expect(getRolePrefix('Admin')).toBe('/admin');
    expect(getRolePrefix('ADMIN')).toBe('/admin');
    expect(getRolePrefix('super admin')).toBe('/admin');
    expect(getRolePrefix('Super Admin')).toBe('/admin');
    expect(getRolePrefix('  SUPER ADMIN  ')).toBe('/admin');
  });

  it('maps procurement to /procurement (case-insensitive and trimmed)', () => {
    expect(getRolePrefix('procurement')).toBe('/procurement');
    expect(getRolePrefix('Procurement')).toBe('/procurement');
    expect(getRolePrefix(' PROCUREMENT ')).toBe('/procurement');
  });

  it('maps cecom to /cecom (case-insensitive and trimmed)', () => {
    expect(getRolePrefix('cecom')).toBe('/cecom');
    expect(getRolePrefix('CECOM')).toBe('/cecom');
    expect(getRolePrefix(' cecom ')).toBe('/cecom');
  });

  it('maps clerk to /clerk (case-insensitive and trimmed)', () => {
    expect(getRolePrefix('clerk')).toBe('/clerk');
    expect(getRolePrefix('Clerk')).toBe('/clerk');
    expect(getRolePrefix(' CLERK ')).toBe('/clerk');
    expect(getRolePrefix('Clerk 1')).toBe('/clerk');
    expect(getRolePrefix(' clerk 1 ')).toBe('/clerk');
    expect(getRolePrefix('Clerk 2')).toBe('/clerk');
    expect(getRolePrefix('Clerk 3')).toBe('/clerk');
    expect(getRolePrefix('Clerk 4')).toBe('/clerk');
    expect(getRolePrefix('commercial user')).toBe('/clerk');
  });

  it('maps user to /procurement (as user is transitioned to procurement role)', () => {
    expect(getRolePrefix('user')).toBe('/procurement');
    expect(getRolePrefix('User')).toBe('/procurement');
    expect(getRolePrefix(' USER ')).toBe('/procurement');
  });

  it('defaults to /admin for unknown roles, undefined, or empty strings', () => {
    expect(getRolePrefix(undefined)).toBe('/admin');
    expect(getRolePrefix('')).toBe('/admin');
    expect(getRolePrefix('   ')).toBe('/admin');
    expect(getRolePrefix('guest')).toBe('/admin');
    expect(getRolePrefix('unknown_role')).toBe('/admin');
  });
});

describe('isClerkRole and getClerkLevel helpers', () => {

  it('isClerkRole identifies all clerk-family roles', () => {
    expect(isClerkRole('Clerk')).toBe(true);
    expect(isClerkRole('clerk')).toBe(true);
    expect(isClerkRole('Clerk 1')).toBe(true);
    expect(isClerkRole(' clerk 2 ')).toBe(true);
    expect(isClerkRole('CLERK 3')).toBe(true);
    expect(isClerkRole('Clerk 4')).toBe(true);
    expect(isClerkRole('commercial user')).toBe(true);

    expect(isClerkRole('Admin')).toBe(false);
    expect(isClerkRole('Super Admin')).toBe(false);
    expect(isClerkRole('Procurement')).toBe(false);
    expect(isClerkRole('CECOM')).toBe(false);
    expect(isClerkRole('User')).toBe(false);
    expect(isClerkRole(undefined)).toBe(false);
    expect(isClerkRole(null)).toBe(false);
  });

  it('getClerkLevel extracts the correct level 1, 2, 3, 4 or null', () => {
    expect(getClerkLevel('Clerk 1')).toBe(1);
    expect(getClerkLevel(' clerk 1 ')).toBe(1);
    expect(getClerkLevel('CLERK 1')).toBe(1);

    expect(getClerkLevel('Clerk 2')).toBe(2);
    expect(getClerkLevel('Clerk 3')).toBe(3);
    expect(getClerkLevel('Clerk 4')).toBe(4);

    expect(getClerkLevel('Clerk')).toBe(null);
    expect(getClerkLevel('Admin')).toBe(null);
    expect(getClerkLevel(undefined)).toBe(null);
  });
});
