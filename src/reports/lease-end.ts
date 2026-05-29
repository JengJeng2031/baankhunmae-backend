/** วันสิ้นสุดสัญญาโดยประมาณ (เริ่ม + N เดือน ปฏิทิน UTC) */
export function leaseExpectedEndAt(startedAt: Date, leaseTermMonths: number): Date {
  const d = new Date(startedAt.getTime());
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + leaseTermMonths);
  if (d.getUTCDate() !== day) {
    d.setUTCDate(0);
  }
  return d;
}
