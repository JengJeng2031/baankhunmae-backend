/** ระยะสัญญาเช่า (เดือน) — ค่าเริ่มต้นที่ UI แนะนำ */
export const LEASE_TERM_PRESET_MONTHS = [1, 2, 3, 4, 5, 6, 12, 24] as const;

export const LEASE_TERM_MIN_MONTHS = 1;
export const LEASE_TERM_MAX_MONTHS = 120;

export function assertLeaseTermMonths(raw: number): number {
  if (!Number.isInteger(raw)) {
    throw new Error('LEASE_TERM_NOT_INTEGER');
  }
  if (raw < LEASE_TERM_MIN_MONTHS || raw > LEASE_TERM_MAX_MONTHS) {
    throw new Error('LEASE_TERM_OUT_OF_RANGE');
  }
  return raw;
}

export function parseLeaseTermMonthsOptional(
  raw: number | undefined,
  defaultMonths = 12,
): number {
  if (raw === undefined) {
    return assertLeaseTermMonths(defaultMonths);
  }
  return assertLeaseTermMonths(raw);
}
