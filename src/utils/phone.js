// Bangladeshi mobile numbers: 01XXXXXXXXX, 8801XXXXXXXXX, +8801XXXXXXXXX -> +8801XXXXXXXXX
const BD_MOBILE = /^(?:\+?88)?(01[3-9]\d{8})$/;

function normalizeBdPhone(raw) {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\s-]/g, '');
  const m = cleaned.match(BD_MOBILE);
  return m ? `+88${m[1]}` : null;
}

module.exports = { normalizeBdPhone };
