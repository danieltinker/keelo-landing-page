/* Move engine: positions are maps square -> piece id; a piece id is its colour, type and starting square (wKe1).
   Moves are applied exactly as listed (from-square, to-square); castling also moves its rook. */
(function () {
  const K = (window.K = window.K || {});
  const FILES = 'abcdefgh';
  K.FILES = FILES;

  K.initial = function () {
    const m = {};
    const back = 'RNBQKBNR';
    for (let i = 0; i < 8; i++) {
      const f = FILES[i];
      m[f + '1'] = 'w' + back[i] + f + '1';
      m[f + '2'] = 'wP' + f + '2';
      m[f + '7'] = 'bP' + f + '7';
      m[f + '8'] = 'b' + back[i] + f + '8';
    }
    return m;
  };

  // the Opera Game, Paris 1858, exactly as the brief lists it
  K.OPERA = [
    ['e2', 'e4', 'e4'], ['e7', 'e5', 'e5'],
    ['g1', 'f3', 'Nf3'], ['d7', 'd6', 'd6'],
    ['d2', 'd4', 'd4'], ['c8', 'g4', 'Bg4'],
    ['d4', 'e5', 'dxe5'], ['g4', 'f3', 'Bxf3'],
    ['d1', 'f3', 'Qxf3'], ['d6', 'e5', 'dxe5'],
    ['f1', 'c4', 'Bc4'], ['g8', 'f6', 'Nf6'],
    ['f3', 'b3', 'Qb3'], ['d8', 'e7', 'Qe7'],
    ['b1', 'c3', 'Nc3'], ['c7', 'c6', 'c6'],
    ['c1', 'g5', 'Bg5'], ['b7', 'b5', 'b5'],
    ['c3', 'b5', 'Nxb5'], ['c6', 'b5', 'cxb5'],
    ['c4', 'b5', 'Bxb5+'], ['b8', 'd7', 'Nbd7'],
    ['e1', 'c1', 'O-O-O', ['a1', 'd1']], ['a8', 'd8', 'Rd8'],
    ['d1', 'd7', 'Rxd7'], ['d8', 'd7', 'Rxd7'],
    ['h1', 'd1', 'Rd1'], ['e7', 'e6', 'Qe6'],
    ['b5', 'd7', 'Bxd7+'], ['f6', 'd7', 'Nxd7'],
    ['b3', 'b8', 'Qb8+'], ['d7', 'b8', 'Nxb8'],
    ['d1', 'd8', 'Rd8#'],
  ];
  K.OPERA_PGN = '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0';

  K.apply = function (m, mv) {
    delete m[mv[1]];
    m[mv[1]] = m[mv[0]]; delete m[mv[0]];
    if (mv[3]) { m[mv[3][1]] = m[mv[3][0]]; delete m[mv[3][0]]; }
  };
  K.positionAt = function (moves, n, start) {
    const m = Object.assign({}, start || K.initial());
    for (let i = 0; i < n; i++) K.apply(m, moves[i]);
    return m;
  };
  // movetext tokens for the first n plies: [{n:'1.', m:'e4'}, ...]
  K.tokens = function (moves, n) {
    const out = [];
    for (let i = 0; i < n; i++) out.push({ num: i % 2 === 0 ? (i / 2 + 1) + '.' : null, san: moves[i][2] });
    return out;
  };
  K.sq = s => [FILES.indexOf(s[0]), +s[1] - 1]; // file 0..7, rank 0..7

  // demo games for the hall: real opening lines (from, to, SAN)
  const L = s => s.split(' ').map(t => { const [a, san] = t.split(':'); const mv = [a.slice(0, 2), a.slice(2, 4), san]; if (a.length > 4) mv.push([a.slice(4, 6), a.slice(6, 8)]); return mv; });
  K.LINES = [
    L('e2e4:e4 e7e5:e5 g1f3:Nf3 b8c6:Nc6 f1c4:Bc4 f8c5:Bc5 c2c3:c3 g8f6:Nf6 d2d3:d3 d7d6:d6'),
    L('e2e4:e4 c7c5:c5 g1f3:Nf3 d7d6:d6 d2d4:d4 c5d4:cxd4 f3d4:Nxd4 g8f6:Nf6 b1c3:Nc3 a7a6:a6'),
    L('d2d4:d4 d7d5:d5 c2c4:c4 e7e6:e6 b1c3:Nc3 g8f6:Nf6 c1g5:Bg5 f8e7:Be7 e2e3:e3 e8g8h8f8:O-O'),
    L('e2e4:e4 e7e5:e5 g1f3:Nf3 b8c6:Nc6 f1b5:Bb5 a7a6:a6 b5a4:Ba4 g8f6:Nf6 e1g1h1f1:O-O f8e7:Be7'),
    L('e2e4:e4 e7e6:e6 d2d4:d4 d7d5:d5 b1c3:Nc3 g8f6:Nf6 c1g5:Bg5 f8e7:Be7 e4e5:e5 f6d7:Nfd7'),
    L('e2e4:e4 c7c6:c6 d2d4:d4 d7d5:d5 b1c3:Nc3 d5e4:dxe4 c3e4:Nxe4 c8f5:Bf5 e4g3:Ng3 f5g6:Bg6'),
    L('d2d4:d4 g8f6:Nf6 c2c4:c4 g7g6:g6 b1c3:Nc3 f8g7:Bg7 e2e4:e4 d7d6:d6 g1f3:Nf3 e8g8h8f8:O-O'),
    L('c2c4:c4 e7e5:e5 b1c3:Nc3 g8f6:Nf6 g2g3:g3 d7d5:d5 c4d5:cxd5 f6d5:Nxd5 f1g2:Bg2 d5b6:Nb6'),
    L('d2d4:d4 d7d5:d5 c1f4:Bf4 g8f6:Nf6 e2e3:e3 e7e6:e6 g1f3:Nf3 c7c5:c5 c2c3:c3 b8c6:Nc6'),
    L('e2e4:e4 d7d5:d5 e4d5:exd5 d8d5:Qxd5 b1c3:Nc3 d5a5:Qa5 d2d4:d4 g8f6:Nf6 g1f3:Nf3 c8f5:Bf5'),
    L('d2d4:d4 d7d5:d5 c2c4:c4 c7c6:c6 g1f3:Nf3 g8f6:Nf6 b1c3:Nc3 d5c4:dxc4 a2a4:a4 c8f5:Bf5'),
    L('e2e4:e4 e7e5:e5 g1f3:Nf3 g8f6:Nf6 f3e5:Nxe5 d7d6:d6 e5f3:Nf3 f6e4:Nxe4 d2d4:d4 d6d5:d5'),
  ];
})();
