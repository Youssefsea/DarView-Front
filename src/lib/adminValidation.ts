// The reject endpoint takes a reviewer note of 3 to 500 characters
// (admin.routes.ts). The review panel checks both ends so a too-long note is
// caught before the request instead of coming back as a 422.
export const REJECT_REASON_MIN = 3;
export const REJECT_REASON_MAX = 500;
export type RejectReasonError = 'adm.notesReq' | 'adm.notesMax' | null;

export function validateRejectReason(reason: string): RejectReasonError {
  const value = reason.trim();
  if (value.length < REJECT_REASON_MIN) return 'adm.notesReq';
  if (value.length > REJECT_REASON_MAX) return 'adm.notesMax';
  return null;
}
