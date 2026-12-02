/* Demo players for every list, table, card and clock screen on the page. Invented people: first name and last initial.
   Ratings are demo numbers. Rating changes use the standard Elo formula with K = 32 (K.elo).
   Photos: media/players/pNN.webp when present (inlined by build.py into window.__AVATARS); otherwise K.ui draws a
   placeholder avatar. Board n in the hall is played by players 2n-1 (White) and 2n (Black); board 1 is the hero game. */
(function () {
  const K = (window.K = window.K || {});
  const P = (id, en, he, rating) => ({ id, key: 'p' + String(id).padStart(2, '0'), en, he, rating });
  K.PLAYERS = [
    P(1, 'Noa L.', 'נועה ל׳', 1642), P(2, 'Itai M.', 'איתי מ׳', 1598),
    P(3, 'Shira B.', 'שירה ב׳', 1811), P(4, 'Guy O.', 'גיא א׳', 1790),
    P(5, 'Lior C.', 'ליאור ח׳', 1705), P(6, 'Yonatan S.', 'יונתן ש׳', 1688),
    P(7, 'Maya P.', 'מאיה פ׳', 1523), P(8, 'Uri L.', 'אורי ל׳', 1560),
    P(9, 'Roni K.', 'רוני כ׳', 1934), P(10, 'Amit G.', 'עמית ג׳', 1902),
    P(11, 'Dana R.', 'דנה ר׳', 1477), P(12, 'Adam G.', 'אדם ג׳', 1466),
    P(13, 'Tamar S.', 'תמר ש׳', 2014), P(14, 'Ido M.', 'עידו מ׳', 1986),
    P(15, 'Ella D.', 'אלה ד׳', 1381), P(16, 'Omer N.', 'עומר נ׳', 1402),
    P(17, 'Hila T.', 'הילה ט׳', 1620), P(18, 'Boaz S.', 'בועז ס׳', 1655),
    P(19, 'Keren A.', 'קרן א׳', 1749), P(20, 'Ziv G.', 'זיו ג׳', 1731),
    P(21, 'Paz K.', 'פז כ׳', 1299), P(22, 'Roy L.', 'רועי ל׳', 1334),
    P(23, 'Vered S.', 'ורד ש׳', 1867), P(24, 'Chen B.', 'חן ב׳', 1845),
  ];
  K.player = id => K.PLAYERS[id - 1];
  K.pname = (p, lang) => (lang === 'he' ? p.he : p.en);
  // board n (1-based) -> [white, black]
  K.pairOf = n => [K.player(2 * n - 1), K.player(2 * n)];
  // standard Elo: score is 1, 0.5 or 0 for the first player; returns the two rating changes, rounded, K = 32
  K.elo = function (ra, rb, score, k) {
    k = k || 32; const ea = 1 / (1 + Math.pow(10, (rb - ra) / 400)); const d = Math.round(k * (score - ea)); return [d, -d];
  };
  // points after round 1 of the demo tournament. In round 2 equal scores meet, so both players of a board have the
  // same points: boards 1-5 the ten winners of round 1 (1 each), boards 6-7 the four who drew (½ each), boards 8-12 the
  // ten who lost (0). Twelve games, twelve points.
  K.r1 = p => { const n = Math.ceil(p.id / 2); return n <= 5 ? 1 : n <= 7 ? 0.5 : 0; };
  // points as text: 0, ½, 1, 1½, 2
  K.pts = x => (Math.floor(x) || (x % 1 ? '' : '0')) + (x % 1 ? '½' : '');
  // a deterministic demo history per player: last five results and eight rating points ending at today's rating
  K.history = function (p) {
    let s = p.id * 9301 + 49297; const r = () => { s = (s * 233280 + 12345) % 2147483647; return (s % 1000) / 1000; };
    const last = Array.from({ length: 5 }, () => { const x = r(); return x < 0.48 ? 'W' : x < 0.7 ? 'D' : 'L'; });
    const pts = [p.rating]; for (let i = 0; i < 7; i++) pts.unshift(pts[0] - Math.round((r() - 0.42) * 26)); return { last, pts };
  };
})();
