import { describe, it, expect } from 'vitest';
import { validateRejectReason, REJECT_REASON_MAX } from '@/lib/adminValidation';
describe('reject reason mirrors the admin schema (3-500)', () => {
  it('accepts a normal note', () => expect(validateRejectReason('Photos are missing')).toBeNull());
  it('asks for a note when too short', () => { expect(validateRejectReason('ab')).toBe('adm.notesReq'); expect(validateRejectReason('  ab ')).toBe('adm.notesReq'); });
  it('boundaries', () => { expect(validateRejectReason('abc')).toBeNull(); expect(validateRejectReason('a'.repeat(REJECT_REASON_MAX))).toBeNull(); });
  it('refuses 501', () => expect(validateRejectReason('a'.repeat(REJECT_REASON_MAX + 1))).toBe('adm.notesMax'));
});
