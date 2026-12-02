/**
 * Normalizes Bangladesh mobile numbers (01XXXXXXXXX, 8801XXXXXXXXX, +8801XXXXXXXXX)
 * into E.164 format (+8801XXXXXXXXX). Returns null if invalid.
 */
export function normalizeBdPhone(raw: string): string | null {
  const cleaned = String(raw).replace(/[\s\-()]/g, '');
  if (/^\+8801[3-9]\d{8}$/.test(cleaned)) return cleaned;
  if (/^8801[3-9]\d{8}$/.test(cleaned)) return `+${cleaned}`;
  if (/^01[3-9]\d{8}$/.test(cleaned)) return `+88${cleaned}`;
  return null;
}

/**
 * Accepts either a valid BD phone or a general international E.164 phone (+XXXXXXXXXXX).
 */
export function normalizePhone(raw: string): string | null {
  const bd = normalizeBdPhone(raw);
  if (bd) return bd;
  const cleaned = String(raw).replace(/[\s\-()]/g, '');
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) return cleaned;
  return null;
}
