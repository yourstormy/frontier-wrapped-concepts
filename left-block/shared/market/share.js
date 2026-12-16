// One OG-sized canvas is both the preview and the download. Only public
// chapter data reaches the composer. It has no access to the wallet form.
window.FTShare = (() => {
  'use strict';
  const W = 1200,
    H = 630,
    edge = 46;
  const black = '#000000',
    white = '#fff',
    lime = '#bbff3d',
    grey = '#dcdcdd',
    red = '#f52a43';
  const paper = { winner: lime, token: grey, leverage: red, rank: grey };
  const { types, days } = window.FTIdentity;
  const plates = window.FTPlates;
  const art = window.FTStoryArt;
  const normal = { turn: 0, px: 0, py: 0, age: 10, hit: 0, hover: 0 };
  // These lines describe a habit without disclosing its thresholds.
  const habits = [
    'I give my positions time to play out.',
    'I move in and out of trades quickly.',
    'I keep looking for new tokens.',
    'I keep returning to the same token.',
    'I build my positions in stages.',
    'I move between exchanges.',
    'I hold positions for the long haul.',
    'I mix quick trades with longer holds.',
    'I trade at a steady pace.',
    'I trade on my own schedule.',
  ];

  function compose(c, report, book, selection, fmt, logo, image, hide) {
    const { kind, type, trade, day, tier, view, venue } = selection;
    const { profit, date, percent, usd, integer } = fmt;
    const { top, best, identity, favorite, season, lots, venues, volume, peakLeverage } = report;
    const match = types[identity.match].name;
    const bg = paper[kind] || black;
    const ink = bg === black ? white : black;
    const accent = bg === black ? lime : black;
    const muted = bg === black ? '#bdbdbd' : '#000b';
    const edition = hide ? 'Wrapped' : 'Wrapped 2026';
    const lines = ['Frontier ' + edition + ' · Demo'];
    const share = (...rows) => lines.push(...rows);
    const plot = (x, y, draw) => {
      c.save();
      c.translate(x, y);
      draw();
      c.restore();
    };
    const box = (x, y, w, h, color) => {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    };
    function text(
      str,
      x,
      y,
      size,
      color = ink,
      width = W - 2 * edge,
      weight = 450,
      align = 'left',
      tracking = size >= 60 ? -0.035 : -0.015,
    ) {
      c.textAlign = align;
      c.textBaseline = 'alphabetic';
      c.fillStyle = color;
      const set = (s) => {
        c.font = weight + ' ' + s + 'px "ABC Schengen A", sans-serif';
        c.letterSpacing = tracking * s + 'px';
      };
      set(size);
      const measured = c.measureText(str).width;
      if (measured > width) set((size * width) / measured);
      c.fillText(str, x, y, width);
    }
    // Fade the outer structures under the words, keeping the subject crisp.
    function veil(start, end, color = bg) {
      const shade = c.createLinearGradient(start, 0, end, 0);
      shade.addColorStop(0, color);
      shade.addColorStop(1, color + '00');
      box(0, 0, end, H, shade);
    }
    function object(x, y, height) {
      if (!image) {
        // Offline browsers without a GPU cannot export local bitmap files.
        plot(x, y, () =>
          art.marketCamera(report, true)(c, 890, 820, 1, { input: normal, preview: 'orbit' }, 0, 1, 1),
        );
        return;
      }
      const width = (height * image.width) / image.height;
      c.drawImage(image, x - width / 2, y - height / 2, width, height);
    }
    function hero(x, y, w, h, winner = false) {
      plot(x, y, () =>
        art.marketCamera(report, true)(
          c,
          w,
          h,
          1.45,
          { input: normal, preview: winner ? 'winner' : 'orbit' },
          Number(winner),
          1,
          1,
        ),
      );
    }
    const title = (str, y = 218) => text(str, edge, y, 38, ink, 560);
    const note = (str, y = 433, width = 560) => text(str, edge, y, 30, muted, width, 400);
    const large = (str, y = 373, size = 142, width = 610) => text(str, edge - 5, y, size, accent, width);
    const field = Math.ceil((100 * season.rank) / season.field);
    const winners = lots.filter((t) => t.profit > 0).length;
    const side = (t) => t.pair + ' · ' + t.venue;

    box(0, 0, W, H, bg);
    switch (kind) {
      case 'intro': {
        plot(968, 313, () => {
          c.rotate(-0.31);
          hero(0, 0, 748, 608);
        });
        veil(560, 695);
        const a = hide ? 'My year,' : lots.length + ' trades,';
        const b = hide ? 'traded.' : winners + ' wins';
        text(a, edge - 4, 298, 134, white, 552);
        text(b, edge - 4, 421, 134, lime, 550);
        note('On Solana', 485);
        share(hide ? 'My year trading on Solana.' : a + ' ' + b + ' on Solana');
        break;
      }
      case 'winner': {
        plot(682, 461, () => {
          c.rotate(-0.38);
          hero(0, 0, 1290, 750, true);
        });
        veil(405, 717);
        const wash = c.createLinearGradient(775, 64, 905, 246);
        wash.addColorStop(0, lime);
        wash.addColorStop(1, lime + '00');
        box(0, 0, W, H, wash);
        title('My biggest win', 166);
        large(hide ? top.pair : profit(top), 316, 150, 739);
        const detail = hide ? top.venue : side(top) + ' · ' + date(top.start) + ' – ' + date(top.end);
        note(detail, 377, 640);
        share('My biggest win', hide ? side(top) : profit(top) + ' · ' + side(top));
        break;
      }
      case 'style': {
        const group = [1, 7, 8].includes(type);
        object(group ? 860 : 876, 329, group ? 620 : 724);
        veil(463, 678);
        const mine = type === identity.match;
        const label = mine ? 'My trader type' : 'Frontier archetype';
        const name = types[type].name;
        const habit = hide || !mine ? habits[type] : identity.evidence[0] + ' · ' + identity.evidence[1];
        title(label, 240);
        large(name, 361, 119, group ? 541 : 567);
        note(habit, 421, 556);
        share(label + ' · ' + name, habit);
        break;
      }
      case 'crates': {
        object(871, tier % 2 ? 316 : 291, 665);
        veil(355, 681);
        const i = tier - (tier % 2);
        const pair = season.crates.slice(i, i + 2);
        title('My Frontier crates', 171);
        text(pair[0] + ' &', edge - 4, 291, 121, white, 538);
        large(pair[1], 400, 121, 542);
        const summary = hide ? 'Season rewards' : season.crates.length + ' opened in Season 1';
        note(summary, 466);
        share('My Frontier crates · ' + pair.join(' & '), summary);
        break;
      }
      case 'ranking': {
        const rows = report.ranked.slice(0, 5);
        plot(901, 316, () =>
          plates.ledger(
            c,
            988,
            886,
            book,
            normal,
            1.54,
            10,
            rows.map((_, i) => Number(i === trade)),
            [],
            true,
          ),
        );
        veil(488, 675);
        const label = hide ? 'My top trades' : 'My top 5 trades';
        text(label, edge - 2, 177, 66, ink, 550);
        share(label);
        rows.forEach((t, i) => {
          const y = 255 + i * 65;
          const color = i === trade ? lime : ink;
          const value = hide ? t.venue : profit(t);
          box(edge, y - 45, 484, 1, '#ffffff42');
          text(t.pair, edge, y, 34, color, 279);
          text(value, 530, y, 34, color, 190, 450, 'right');
          share(t.pair + ' · ' + value);
        });
        break;
      }
      case 'return': {
        plot(625, 387, () =>
          plates.inside(c, 1370, 540, book, { ...normal, turn: -0.3 }, 1.5, 10, true, true),
        );
        veil(285, 654);
        title('My biggest return', 187);
        large(hide ? best.pair : percent.format(best.change), 320, 131, 601);
        const detail = hide ? best.venue : best.pair + ' · ' + (best.end - best.start) + ' days';
        note(detail, 385);
        share('My biggest return', hide ? side(best) : percent.format(best.change) + ' · ' + detail);
        break;
      }
      case 'venues': {
        const bubbles = view === 'bubbles';
        const focus = {
          input: { ...normal, turn: 0.14 },
          venue,
          shares: venues.map((_, i) => Number(i === venue)),
          links: book.links,
        };
        share('Where I traded');
        if (bubbles) {
          const w = 641,
            h = 522;
          plot(852, 315, () => {
            plates.bubbles(c, w, h, book.links, focus, 1, null, true);
            plates.bubbleLayout(w, h, book.links, true).forEach(({ x, y, r }, i) => {
              const { name, share: portion } = book.links[i];
              const cx = x - w / 2,
                cy = y - h / 2;
              const size = Math.min(r * 0.26, 54);
              text(name, cx, cy + (hide ? size * 0.34 : -r * 0.14), size, black, r * 1.25, 450, 'center');
              if (!hide)
                text(
                  Math.round(portion * 100) + '%',
                  cx,
                  cy + r * 0.3,
                  r * 0.47,
                  black,
                  r * 1.3,
                  450,
                  'center',
                );
            });
          });
          title('Where I traded', 230);
          large(hide ? 'Solana' : usd.format(volume), 351, 132, 456);
          note(hide ? 'Spot trading venues' : 'Spot volume on Solana', 414, 433);
          if (!hide) share(usd.format(volume) + ' · Solana');
          for (const row of book.links)
            share(hide ? row.name : row.name + ' · ' + Math.round(row.share * 100) + '%');
          break;
        }
        plot(900, 318, () => {
          c.rotate(-0.37);
          art.venueDial(c, 818, 748, report, focus, 1);
        });
        veil(483, 625);
        text('Where I traded', edge - 2, 209, 67, ink, 512);
        venues.forEach(([name, value], i) => {
          const y = 313 + i * 77;
          const color = i === venue ? lime : ink;
          const pct = Math.round((value / volume) * 100) + '%';
          box(edge, y - 54, 451, 1, '#ffffff40');
          c.fillStyle = color;
          c.beginPath();
          c.arc(edge + 9, y - 15, 9, 0, 2 * Math.PI);
          c.fill();
          text(name, edge + 36, y, 43, color, hide ? 405 : 277);
          if (!hide) text(pct, 497, y, 44, color, 123, 450, 'right');
          share(hide ? name : name + ' · ' + pct);
        });
        break;
      }
      case 'token': {
        object(871, 322, 712);
        veil(430, 641);
        title('Most-traded token', 208);
        large(favorite[0], 394, 212, 477);
        const detail = hide ? 'My go-to on Solana' : favorite[1] + ' of my ' + lots.length + ' trades';
        note(detail, 462);
        share('Most traded token · ' + favorite[0], detail);
        break;
      }
      case 'volume': {
        plot(994, 82, () => {
          c.rotate(-0.58);
          c.scale(1.52, 1.52);
          plates.volume(c, 1002, 734, book, { ...normal, turn: -0.39 }, 1.54, 10, true, true);
        });
        veil(503, 712);
        title(hide ? 'Spot volume' : 'Solana spot volume', 218);
        const value = hide ? 'Solana' : usd.format(volume);
        large(value, 359, 135, 542);
        const detail = hide ? venues.map((v) => v[0]).join(' · ') : 'Across ' + venues.length + ' venues';
        note(detail, 422);
        share('Solana spot volume', hide ? detail : value + ' · ' + detail);
        break;
      }
      case 'rhythm': {
        const count = identity.week[day];
        const weekday = days[day] + 's';
        const label = day === identity.peak ? identity.title : days[day] + ' pulse';
        const detail =
          day === identity.peak
            ? hide
              ? 'Most active on ' + weekday
              : weekday +
                ' · ' +
                count +
                ' entries · ' +
                Math.round((count / lots.length) * 100) +
                '% of trades'
            : hide
              ? 'January – December'
              : count +
                (count === 1 ? ' entry' : ' entries') +
                ' · ' +
                Math.round((count / lots.length) * 100) +
                '% of trades';
        title('My trading rhythm', 168);
        large(label, 292, 130, 1082);
        note(detail, 350, 950);
        plot(600, 504, () => plates.week(c, W, H, book, day, normal, 1.54, 10, true, true));
        for (let i = 0; i < 12; i++) {
          const x = ((i + 0.5) * W) / 12;
          const y = 504 - (W * 0.097 * book.pulses[day][i]) / book.peakEntries;
          box(x, 375, 1, 137, '#ffffff24');
          c.fillStyle = lime;
          c.beginPath();
          c.arc(x, y, 4.8, 0, Math.PI * 2);
          c.fill();
          for (let j = -4; j <= 4; j++) box(x + j * 10, 514, 1, j ? 5 : 11, '#ffffff69');
        }
        share(label, detail);
        break;
      }
      case 'leverage': {
        // Carry the arrow of the leverage scale into a fan of sharp chevrons.
        const value = peakLeverage + 'x';
        plot(1164, 315, () => {
          for (let i = 0; i < 29; i++) {
            const x = -(i * 11 + 0.25 * i * i),
              stroke = Math.max(1, 38 - i * 4.15);
            c.fillStyle = black;
            c.globalAlpha = Math.max(0.1, 1 - i / 27);
            c.beginPath();
            c.moveTo(x, 0);
            c.lineTo(x - 360, -360);
            c.lineTo(x - 360 - stroke, -360);
            c.lineTo(x - stroke, 0);
            c.lineTo(x - 360 - stroke, 360);
            c.lineTo(x - 360, 360);
            c.fill();
          }
        });
        veil(528, 859);
        if (hide) {
          text('Peak', edge - 5, 298, 153);
          large('leverage', 437, 153, 581);
        } else {
          title('Peak leverage', 199);
          large(value, 432, 266, 598);
        }
        share(hide ? 'Peak leverage' : 'Peak leverage · ' + value);
        break;
      }
      case 'rank': {
        // Continue the percentile ruler on the ascending faces of the steps.
        plot(538, 577, () => {
          for (let i = 0; i < 8; i++) {
            const x = i * 90,
              y = -41 - i * 65;
            c.fillStyle = i === 6 ? lime : '#fff';
            c.beginPath();
            c.moveTo(x, y);
            c.lineTo(x + 95, y - 54);
            c.lineTo(x + 181, y - 54);
            c.lineTo(x + 86, y);
            c.fill();
            box(x, y, 86, 649, i === 6 ? lime : black);
            for (let j = 0; j < 9; j++)
              box(x + 3 + j * 10, y + 4, 1.5, j === 4 ? 32 : 12, i === 6 ? black : '#aaa');
            if (i === 6) {
              box(x + 42, y - 121, 2, 119, black);
              c.beginPath();
              c.arc(x + 43, y - 121, 12, 0, 2 * Math.PI);
              c.fillStyle = black;
              c.fill();
              c.beginPath();
              c.arc(x + 43, y - 121, 6, 0, 2 * Math.PI);
              c.fillStyle = lime;
              c.fill();
            }
          }
        });
        const label = hide ? 'My Frontier season' : 'My Frontier PnL rank';
        if (hide) {
          title(label, 192);
          large('On the', 310, 124, 536);
          large('leaderboard', 417, 124, 592);
          share(label, 'On the leaderboard');
        } else {
          title(label, 200);
          const detail = 'Top ' + field + '% of ' + integer.format(season.field) + ' traders';
          large('#' + integer.format(season.rank), 382, 195, 500);
          note(detail, 451);
          share(label, '#' + integer.format(season.rank) + ' · ' + detail);
        }
        break;
      }
      case 'recap': {
        // The recap is a compact edition of Highlights with a fixed reading order.
        const stats = hide
          ? [
              ['Biggest win', top.pair],
              ['Top venue', venues[0][0]],
              ['Most traded', favorite[0]],
            ]
          : [
              ['Biggest win', profit(top)],
              ['Best return', percent.format(best.change)],
              ['Frontier rank', '#' + season.rank],
            ];
        const tile = (x, y, w, h, color, draw) =>
          plot(x, y, () => {
            c.beginPath();
            c.roundRect(0, 0, w, h, 14);
            c.clip();
            box(0, 0, w, h, color);
            draw();
          });
        share('My highlights', match);
        tile(edge, 108, 644, 231, lime, () => {
          hero(321, 148, 680, 376, true);
          const wash = c.createLinearGradient(0, 42, 0, 153);
          wash.addColorStop(0, lime);
          wash.addColorStop(1, lime + '00');
          box(0, 0, 644, 155, wash);
          text(stats[0][0], 22, 41, 27, black);
          text(stats[0][1], 19, 121, 87, black, 584);
        });
        for (let i = 1; i <= 2; i++) {
          const color = i === 2 ? black : white;
          tile(edge + (i - 1) * 327, 349, 317, 174, i === 2 ? grey : '#171717', () => {
            text(stats[i][0], 19, 39, 26, color, 272, 400);
            text(stats[i][1], 17, 141, 64, i === 2 ? black : lime, 279);
          });
        }
        tile(700, 108, 454, 415, '#101010', () => {
          object(243, 192, 418);
          const shadow = c.createLinearGradient(0, 216, 0, 393);
          shadow.addColorStop(0, '#10101000');
          shadow.addColorStop(1, '#101010');
          box(0, 216, 454, 199, shadow);
          text('Trader type', 20, 39, 26, white);
          text(match, 19, 380, 72, white, 412);
        });
        stats.forEach(([key, val]) => share(key + ' · ' + val));
        break;
      }
    }

    // Keep identification off the artwork's focal point in every crop.
    if (logo?.naturalWidth && location.protocol !== 'file:') {
      c.drawImage(logo, edge, 39, 195, 32);
    } else {
      box(edge, 45, 3, 18, ink);
      box(edge + 6, 39, 17, 3, ink);
      box(edge + 6, 51, 14, 3, ink);
      box(edge + 24, 51, 14, 3, ink);
      box(edge + 20, 57, 3, 14, ink);
      text('Frontier Traders', edge + 45, 63, 24, ink, 151);
    }
    box(260, 42, 1, 26, bg === black ? '#ffffff66' : '#0005');
    text(edition, 279, 63, 26, ink, 205, 400);
    text('frontiertraders.com/wrapped   ·   Demo', edge, 585, 23, ink, 486, 400);
    return lines.join('\n');
  }
  function create(stage, report, studio, controls, fmt) {
    const ui = window.FTComponents;
    const dialog = document.createElement('dialog');
    dialog.className = 'share-preview';
    dialog.setAttribute('aria-labelledby', 'share-title');
    dialog.innerHTML = `
      <img class="share-logo" src="../../assets/chosen/share-lockup.svg" alt="Frontier Traders">
      <div class="share-box">
        <div class="share-panel">
          <div class="share-head">
            <h2 id="share-title">Share preview</h2>
            <button type="button" class="ft-close" aria-label="Close preview">
              <img src="../../assets/chosen/share-close.svg" alt="">
            </button>
          </div>
          <div class="share-placeholder">
            <canvas width="${W}" height="${H}" role="img"></canvas>
            <span role="status">Preparing card…</span>
          </div>
          <div class="share-options">
            <label class="share-toggle"><input type="checkbox" role="switch" checked>Hide numbers</label>
            <span>PNG · ${W} × ${H}</span>
          </div>
        </div>
        <div class="share-buttons">
          ${ui.button('Download PNG', 'tertiary', { arrow: false })}
          ${ui.button('Share on X', 'secondary', { link: true, arrow: false })}
        </div>
      </div>`;
    stage.append(dialog);
    const q = (selector) => dialog.querySelector(selector);
    const link = q('a'),
      download = q('.share-buttons button'),
      toggle = q('input'),
      status = q('[role=status]');
    const canvas = q('canvas'),
      ctx = canvas.getContext('2d');
    link.title = 'Opens a draft on X. Attach the downloaded PNG to your post.';
    const darkLogo = new Image();
    darkLogo.src = '../../assets/chosen/ui-lockup-black.svg';
    let current = null;

    function paint() {
      if (!current?.ready) return;
      const { selection, logo, image } = current;
      const caption = compose(ctx, report, studio.book, selection, fmt, logo, image, toggle.checked);
      canvas.setAttribute('aria-label', caption);
      const intent = new URL('https://twitter.com/intent/tweet');
      intent.searchParams.set('text', caption + '\n@joinfrontier');
      intent.searchParams.set('url', 'https://www.frontiertraders.com/wrapped');
      link.href = intent.href;
      status.hidden = true;
      canvas.hidden = false;
      download.disabled = false;
      link.removeAttribute('aria-disabled');
    }
    toggle.onchange = paint;
    q('.ft-close').onclick = () => dialog.close();
    dialog.onclick = (e) => {
      if (e.target === dialog) dialog.close();
    };
    dialog.onclose = () => {
      if (dialog.open) return;
      current = null;
      link.removeAttribute('href');
      canvas.removeAttribute('aria-label');
      ctx.clearRect(0, 0, W, H);
    };
    download.onclick = () => {
      const a = document.createElement('a');
      const { kind, view } = current.selection;
      const name = kind === 'venues' ? view : kind;
      a.download = 'frontier-wrapped-demo-' + name + (toggle.checked ? '-private' : '') + '.png';
      a.href = canvas.toDataURL('image/png');
      a.click();
    };
    return async ({ kind }) => {
      const { type, day, trade, tier, venue = 0, view } = controls;
      const selection = { kind, type, day, trade, tier, venue, view };
      const logo = paper[kind] ? darkLogo : q('.share-logo');
      const request = { selection, logo };
      current = request;
      canvas.hidden = true;
      canvas.removeAttribute('aria-label');
      status.hidden = false;
      download.disabled = true;
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
      dialog.showModal();
      // Ignore late graphic loads if the dialog closed or changed chapters.
      const [image] = await Promise.all([
        studio.poster(kind).catch(() => null),
        document.fonts.ready,
        logo.decode().catch(() => {}),
      ]);
      if (!dialog.open || current !== request) return;
      request.image = image;
      request.ready = true;
      paint();
    };
  }
  return { create };
})();
