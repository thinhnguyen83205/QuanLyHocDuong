const prisma = require('../lib/prisma');
const { AppError } = require('../errors/AppError');

const LEVEL_POINTS = {
  SCHOOL: 1,
  DISTRICT: 2,
  PROVINCE: 3,
  NATIONAL: 5,
};

function parseYear(raw) {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 2000 || n > 2099) {
    throw new AppError('year không hợp lệ', 400);
  }
  return n;
}

function resolveYear(raw) {
  if (raw == null || String(raw).trim() === '') {
    return new Date().getFullYear();
  }
  return parseYear(raw);
}

function buildRank(rows, scoreKey) {
  let rank = 0;
  let prevScore = null;
  for (let i = 0; i < rows.length; i += 1) {
    if (prevScore == null || rows[i][scoreKey] < prevScore) {
      rank = i + 1;
    }
    prevScore = rows[i][scoreKey];
    rows[i].rank = rank;
  }
}

async function getAchievementScoreMap(year) {
  const achievements = await prisma.achievement.findMany({
    where: { year, deletedAt: null },
    select: { studentId: true, level: true },
  });

  const totals = new Map();
  for (const a of achievements) {
    const points = LEVEL_POINTS[a.level] || 0;
    totals.set(a.studentId, (totals.get(a.studentId) || 0) + points);
  }
  return totals;
}

async function getAchievementRankingByYear(rawYear) {
  const year = resolveYear(rawYear);
  const totals = await getAchievementScoreMap(year);

  const rows = Array.from(totals.entries())
    .map(([studentId, totalAchievementScore]) => ({ studentId, totalAchievementScore }))
    .sort((a, b) => b.totalAchievementScore - a.totalAchievementScore || a.studentId - b.studentId);

  buildRank(rows, 'totalAchievementScore');

  return rows;
}

async function getCombinedRanking(rawYear) {
  const year = resolveYear(rawYear);
  const [yearResults, achievementMap] = await Promise.all([
    prisma.studentYearResult.findMany({
      where: { year },
      orderBy: [{ studentId: 'asc' }, { createdAt: 'desc' }],
      select: {
        studentId: true,
        avgYearScore: true,
      },
    }),
    getAchievementScoreMap(year),
  ]);

  const latestByStudent = new Map();
  for (const row of yearResults) {
    if (!latestByStudent.has(row.studentId)) {
      latestByStudent.set(row.studentId, row);
    }
  }

  const rows = Array.from(latestByStudent.values())
    .map((r) => {
      const avgScore = Number(r.avgYearScore) || 0;
      const achievementScore = achievementMap.get(r.studentId) || 0;
      const finalScore = Math.round((avgScore * 0.7 + achievementScore * 0.3) * 100) / 100;
      return {
        studentId: r.studentId,
        finalScore,
      };
    })
    .sort((a, b) => b.finalScore - a.finalScore || a.studentId - b.studentId);

  buildRank(rows, 'finalScore');

  return rows;
}

module.exports = {
  getAchievementRankingByYear,
  getCombinedRanking,
};
