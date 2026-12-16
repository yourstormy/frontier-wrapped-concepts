// Trade habits, not performance. Every signal can be computed from closed positions alone.
window.FTIdentity = (() => {
  'use strict';
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  // The portrait blends between poses at the selected pace.
  const types = [
    ['The Anchor', 'You hold most positions for at least a week, giving each trade time to settle.', 0.87],
    ['The Sprinter', 'You close most trades the same day or the next.', 2.12],
    ['The Scout', 'You explore new tokens. Almost every trade adds a new name to your list.', 1.31],
    ['The Loyalist', 'One token accounts for at least seven in ten of your trades.', 0.78],
    ['The Builder', 'You add to open positions, building your stake one trade at a time.', 1.04],
    ['The Voyager', 'You change venues on most trades, moving between exchanges.', 1.45],
    ['The Keeper', 'You hold most positions for 45 days or more, riding out whole months.', 0.59],
    ['The Switch', 'You mix quick flips of up to three days with holds of three weeks or more.', 1.62],
    ['The Regular', 'The gap between your trades stays remarkably consistent.', 1.16],
    ['The Drifter', 'You trade on your own schedule, leaving different gaps between entries.', 0.73],
  ].map(([name, copy, pace]) => ({ name, copy, pace }));

  function describe(lots) {
    if (!lots.length) return null;
    const entries = [...lots].sort((a, b) => a.start - b.start);
    const n = entries.length,
      tokens = new Map(),
      week = Array(7).fill(0),
      pulses = week.map(() => new Float32Array(12)),
      gaps = [];
    let switches = 0,
      overlaps = 0;
    const until = new Map();
    for (const [i, trade] of entries.entries()) {
      const { symbol, start, end } = trade;
      if (i) {
        gaps.push(start - entries[i - 1].start);
        if (trade.venue && entries[i - 1].venue && trade.venue !== entries[i - 1].venue) switches++;
      }
      if (until.get(symbol) > start) overlaps++;
      until.set(symbol, Math.max(end, until.get(symbol) ?? end));
      tokens.set(symbol, (tokens.get(symbol) || 0) + 1);
      const when = new Date(Date.UTC(2026, 0, 1 + start));
      const weekday = (when.getUTCDay() + 6) % 7;
      week[weekday]++;
      pulses[weekday][when.getUTCMonth()]++;
    }
    const share = (test) => entries.filter((v) => test(v.end - v.start)).length / n;
    const avg = gaps.reduce((a, b) => a + b, 0) / Math.max(1, gaps.length);
    const regular = gaps.length >= 3 && avg > 0 && gaps.every((g) => Math.abs(g - avg) < avg * 0.4);
    // Priority resolves overlaps without using PnL, wallet size or an address hash.
    const rules = [
      [1, share((d) => d <= 1) >= 0.6],
      [6, share((d) => d >= 45) >= 0.6],
      [4, overlaps / n >= 0.3],
      [7, share((d) => d <= 3) >= 0.25 && share((d) => d >= 21) >= 0.25],
      [3, n >= 3 && Math.max(...tokens.values()) / n >= 0.7],
      [2, n >= 4 && tokens.size / n >= 0.75],
      [8, regular],
      [0, share((d) => d >= 7) >= 0.65],
      [5, n >= 4 && switches / (n - 1) >= 0.65],
      [9, true],
    ];
    const match = rules.find(([, ok]) => ok)[0];
    // Echo the habit behind the matched portrait in the Highlights hover.
    const trades = (count) => count + ' of ' + n + ' trades';
    const evidence = [
      ['Held for a week or more', trades(Math.round(n * share((d) => d >= 7)))],
      ['Closed within a day', trades(Math.round(n * share((d) => d <= 1)))],
      ['Different tokens', String(tokens.size)],
      ['Most traded token', trades(Math.max(...tokens.values()))],
      ['Added to open positions', trades(overlaps)],
      ['Venue changes', switches + ' in ' + n + ' trades'],
      ['Held for 45 days or more', trades(Math.round(n * share((d) => d >= 45)))],
      ['Held for 3 weeks or more', trades(Math.round(n * share((d) => d >= 21)))],
      ['Average time between entries', avg.toFixed(1) + ' days'],
      ['Active trading days', String(new Set(entries.map((t) => t.start)).size)],
    ][match];
    const peak = week.indexOf(Math.max(...week));
    const tie = week.filter((v) => v === week[peak]).length > 1;
    const title = tie
      ? 'Mixed tempo'
      : [
          'Monday kick',
          'Early groove',
          'Midweek pulse',
          'Thursday surge',
          'Friday rush',
          'Weekend wave',
          'Sunday drift',
        ][peak];
    const phrase = tie
      ? 'Your busiest days were ' + days.filter((_, i) => week[i] === week[peak]).join(' / ') + '.'
      : 'You opened more positions on ' + days[peak] + 's than on any other day.';
    return { match, evidence, week, pulses, peak, title, phrase };
  }
  return { days, types, describe };
})();
