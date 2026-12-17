// Trade habits, not performance. Every signal can be computed from closed positions alone.
window.FTIdentity = (() => {
  'use strict';
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  // The weekday picker previews the same seven signatures used for a match.
  // Pulse width, recovery and the second crest give each tempo its own shape.
  const signatures = [
    ['Monday kick', 0.90, 0.31, 0.14],
    ['Early groove', 1.15, 0.17, 0.26],
    ['Midweek pulse', 1, 0.26, 0.20],
    ['Second wind', 0.93, 0.23, 0.37],
    ['Friday rush', 0.76, 0.34, 0.18],
    ['Weekend wave', 1.47, 0.16, 0.30],
    ['Sunday drift', 1.62, 0.12, 0.16],
  ];
  // The portrait blends between poses at the selected pace.
  const types = [
    ['The Anchor', 'You give most trades at least a week to play out.', 0.87],
    ['The Sprinter', 'You close most trades the same day or the next.', 2.12],
    ['The Scout', 'You try a different token on almost every trade.', 1.31],
    ['The Loyalist', 'One token accounts for at least seven in ten of your trades.', 0.78],
    ['The Builder', 'You add to open trades, building each position in stages.', 1.04],
    ['The Voyager', 'You switch exchanges more often than you stay on one.', 1.45],
    ['The Keeper', 'You keep most positions open for 45 days or longer.', 0.59],
    ['The Switch', 'You mix trades of three days or less with holds of three weeks or more.', 1.62],
    ['The Regular', 'You leave nearly the same amount of time between trades.', 1.16],
    ['The Drifter', 'The gaps between your trades vary from one entry to the next.', 0.73],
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
    const rhythms = signatures.map(([name, width, dip, echo], day) => {
      const months = Array.from(pulses[day].keys()).filter((m) => pulses[day][m] > 0);
      return {
        name: tie && week[day] === week[peak] ? 'Mixed tempo' : name,
        width,
        dip,
        echo,
        // More entries produce a faster beat. Skip quiet months in the
        // moving strip and retain all twelve in the accessible summary.
        speed: 0.62 + 0.58 * Math.sqrt(week[day] / week[peak]),
        months,
      };
    });
    const title = rhythms[peak].name;
    const phrase = tie
      ? 'Your busiest days were ' + days.filter((_, i) => week[i] === week[peak]).join(' / ') + '.'
      : 'You opened more positions on ' + days[peak] + 's than on any other day.';
    return { match, evidence, week, pulses, peak, title, phrase, rhythms };
  }
  return { days, types, describe };
})();
