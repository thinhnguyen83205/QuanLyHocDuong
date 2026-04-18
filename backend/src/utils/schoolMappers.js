const DAY_ENUM_TO_NUM = {
  MONDAY: 1,
  TUESDAY: 2,
  WEDNESDAY: 3,
  THURSDAY: 4,
  FRIDAY: 5,
  SATURDAY: 6,
  SUNDAY: 7,
};

const NUM_TO_DAY_ENUM = Object.fromEntries(
  Object.entries(DAY_ENUM_TO_NUM).map(([k, v]) => [v, k]),
);

function genderToVi(g) {
  if (g === 'MALE') return 'Nam';
  if (g === 'FEMALE') return 'Nữ';
  return 'Khác';
}

function viToGender(v) {
  if (v === 'Nam') return 'MALE';
  if (v === 'Nữ') return 'FEMALE';
  return 'OTHER';
}

function avatarUrl(name) {
  const q = encodeURIComponent((name || 'U').replace(/\s+/g, '+'));
  return `https://ui-avatars.com/api/?name=${q}&background=random&color=fff`;
}

/** Tiết 1–9 cố định theo khung giờ nhà trường. */
const PERIOD_SLOTS = [
  { period: 1, sh: 7, sm: 0, eh: 7, em: 45 },
  { period: 2, sh: 7, sm: 50, eh: 8, em: 35 },
  { period: 3, sh: 8, sm: 45, eh: 9, em: 30 },
  { period: 4, sh: 9, sm: 35, eh: 10, em: 20 },
  { period: 5, sh: 10, sm: 25, eh: 11, em: 10 },
  { period: 6, sh: 14, sm: 0, eh: 14, em: 45 },
  { period: 7, sh: 14, sm: 50, eh: 15, em: 35 },
  { period: 8, sh: 15, sm: 45, eh: 16, em: 30 },
  { period: 9, sh: 16, sm: 35, eh: 17, em: 20 },
];

function timeDate(h, m) {
  return new Date(1970, 0, 1, h, m, 0, 0);
}

function timesForPeriod(period) {
  const slot = PERIOD_SLOTS.find((s) => s.period === period);
  if (!slot) {
    throw Object.assign(new Error('period phải từ 1 đến 9'), { status: 400 });
  }
  return {
    startTime: timeDate(slot.sh, slot.sm),
    endTime: timeDate(slot.eh, slot.em),
  };
}

function computeAverage(score15, scoreMid, scoreFinal) {
  const parts = [score15, scoreMid, scoreFinal].filter(
    (x) => x != null && !Number.isNaN(Number(x)),
  );
  if (!parts.length) return null;
  const n = parts.reduce((a, b) => a + Number(b), 0) / parts.length;
  return Math.round(n * 10) / 10;
}

module.exports = {
  DAY_ENUM_TO_NUM,
  NUM_TO_DAY_ENUM,
  genderToVi,
  viToGender,
  avatarUrl,
  PERIOD_SLOTS,
  timesForPeriod,
  computeAverage,
};
