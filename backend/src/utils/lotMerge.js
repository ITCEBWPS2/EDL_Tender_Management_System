/** 1 = normal cell, >1 = start of a merged cell, 0 = covered (don't draw) */
function getLotSpan(merges, field, lotIdx, total) {
    const lotNo = lotIdx + 1;
    const m = (merges || []).find((x) => x.field === field && lotNo >= x.from && lotNo <= x.to);
    if (!m) return 1;
    return lotNo === m.from ? Math.min(m.to, total) - m.from + 1 : 0;
}

const getLotCount = (bidder) => bidder?.lots?.length || 6;

module.exports = { getLotSpan, getLotCount };