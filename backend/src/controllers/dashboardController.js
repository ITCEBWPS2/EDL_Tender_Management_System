const Record = require('../models/Record');

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Simple 30-second in-memory cache per period
const statsCache = new Map();
const CACHE_TTL_MS = 30 * 1000;

function getPeriodMatch(period, now) {
  const year = now.getUTCFullYear();
  if (period === 'last_year') {
    return {
      created_at: {
        $gte: new Date(Date.UTC(year - 1, 0, 1)),
        $lt: new Date(Date.UTC(year, 0, 1)),
      },
    };
  }
  if (period === 'last_6_months') {
    return {
      created_at: {
        $gte: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1)),
      },
    };
  }
  if (period === 'this_year') {
    return {
      created_at: {
        $gte: new Date(Date.UTC(year, 0, 1)),
      },
    };
  }
  return {};
}

/**
 * GET /api/dashboard/stats?period=this_year|last_year|last_6_months|all_time
 */
exports.getStats = async (req, res, next) => {
  try {
    const period = String(req.query.period || 'all_time').toLowerCase();
    const cached = statsCache.get(period);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return res.json(cached.data);
    }

    const now = new Date();
    const periodMatch = getPeriodMatch(period, now);
    const startOfThisMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const startOfLastMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    const twelveMonthsAgo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));

    const [
      totalRecords,
      thisMonthCount,
      lastMonthCount,
      statusAgg,
      categoryAgg,
      monthlyAgg,
      agingAgg,
    ] = await Promise.all([
      Record.countDocuments(periodMatch),
      Record.countDocuments({ created_at: { $gte: startOfThisMonth } }),
      Record.countDocuments({ created_at: { $gte: startOfLastMonth, $lt: startOfThisMonth } }),
      Record.aggregate([
        ...(Object.keys(periodMatch).length ? [{ $match: periodMatch }] : []),
        { $group: { _id: { $ifNull: ['$status', ''] }, count: { $sum: 1 } } },
      ]),
      Record.aggregate([
        ...(Object.keys(periodMatch).length ? [{ $match: periodMatch }] : []),
        {
          $group: {
            _id: { $ifNull: ['$category', ''] },
            count: { $sum: 1 },
          },
        },
        {
          $lookup: {
            from: 'categories',
            localField: '_id',
            foreignField: 'name',
            as: 'catDoc',
          },
        },
        {
          $project: {
            categoryId: '$_id',
            name: {
              $cond: [
                { $or: [{ $eq: ['$_id', ''] }, { $eq: ['$_id', null] }] },
                'Uncategorized',
                { $ifNull: [{ $arrayElemAt: ['$catDoc.name', 0] }, '$_id'] },
              ],
            },
            count: 1,
          },
        },
        { $sort: { count: -1, name: 1 } },
      ]),
      Record.aggregate([
        {
          $match: Object.keys(periodMatch).length
            ? periodMatch
            : { created_at: { $gte: twelveMonthsAgo } },
        },
        {
          $group: {
            _id: {
              year: { $year: '$created_at' },
              month: { $month: '$created_at' },
            },
            count: { $sum: 1 },
          },
        },
      ]),
      Record.aggregate([
        {
          $match: {
            ...periodMatch,
            status: { $regex: /evaluation|evacuation/i },
          },
        },
        {
          $bucket: {
            groupBy: { $ifNull: ['$delay', 0] },
            boundaries: [0, 31, 61, 91, 121],
            default: '120+',
            output: { count: { $sum: 1 } },
          },
        },
      ]),
    ]);

    const monthMap = new Map();
    for (const m of monthlyAgg) {
      if (m._id && m._id.year && m._id.month) {
        monthMap.set(`${m._id.year}-${m._id.month}`, m.count);
      }
    }
    const monthlyVolume = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth() + 1;
      const label = `${MONTH_NAMES[m - 1]} ${String(y).slice(-2)}`;
      monthlyVolume.push({
        month: label,
        count: monthMap.get(`${y}-${m}`) || 0,
      });
    }

    const agingMap = { 0: 0, 31: 0, 61: 0, 91: 0, '120+': 0 };
    let totalPending = 0;
    for (const b of agingAgg) {
      agingMap[b._id] = b.count;
      totalPending += b.count;
    }

    const makeBucket = (range, count, statusLabel, color) => ({
      range,
      count,
      percentage: totalPending > 0 ? Math.round((count / totalPending) * 1000) / 10 : 0,
      status: count > 0 ? statusLabel : 'None',
      color: count > 0 ? color : 'bg-slate-100 text-slate-600',
    });

    const payload = {
      period,
      totalRecords,
      thisMonthCount,
      lastMonthCount,
      statusCounts: statusAgg.map((s) => ({ status: s._id || '', count: s.count })),
      categoryDistribution: categoryAgg.map((c) => ({
        categoryId: c.categoryId || 'uncategorized',
        name: c.name || 'Uncategorized',
        count: c.count,
      })),
      monthlyVolume,
      aging: [
        makeBucket('0 - 30 Days', agingMap[0] || 0, 'Good', 'bg-emerald-100 text-emerald-800'),
        makeBucket('31 - 60 Days', agingMap[31] || 0, 'Warning', 'bg-amber-100 text-amber-800'),
        makeBucket('61 - 90 Days', agingMap[61] || 0, 'Attention', 'bg-blue-100 text-blue-800'),
        makeBucket('91 - 120 Days', agingMap[91] || 0, 'Critical', 'bg-red-100 text-red-800'),
        makeBucket('120+ Days', agingMap['120+'] || 0, 'Critical', 'bg-red-100 text-red-800'),
      ],
    };

    statsCache.set(period, { ts: Date.now(), data: payload });
    res.json(payload);
  } catch (err) {
    next(err);
  }
};
