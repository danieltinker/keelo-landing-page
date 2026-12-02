/* Data for the "how it works" pictures. Measured by hand on the two real pictures; nothing here is generated at run time.

   K.DETECT: media/broadcast-frame.webp (864 x 485), a real frame from a Keelo broadcast. All coordinates are
   fractions of the picture's width (x) and height (y), origin at the top left.
     corners  the four corners of the 64 squares, in this order: h8 corner (far left), h1 corner (far right),
              a1 corner (near right), a8 corner (near left). In the picture rank 8 is on the left, rank 1 on the
              right, the h-file is the far row and the a-file the near row.
     grid     9 x 9 crossing points of the square lines: grid[j][i], j = 0 (far edge, beyond the h-file) .. 8 (near
              edge, below the a-file), i = 0 (left edge, beyond rank 8) .. 8 (right edge, beyond rank 1).
              The square "f6" has its corners at grid[j][i], grid[j][i+1], grid[j+1][i+1], grid[j+1][i]
              with i = 8 - rank and j = 7 - fileIndex (a = 0 .. h = 7).
     pieces   the 28 pieces standing on the board, read square by square: sq, pc (upper case = White) and a box
              [x, y, w, h] drawn round the piece in the picture.
     fen      the same position as a FEN board field.
   K.APPVIEW: media/app-cam.webp, the camera picture cut from a screenshot of Keelo's own live view (sent by Keelo
   on 2 Dec 2026), and what that screenshot shows under it: the position on the digital board and the last move
   (the two squares the app marks in yellow). */
(function () {
  const K = (window.K = window.K || {});
  K.DETECT = {
    w: 864, h: 485,
    corners: [[0.2558, 0.1099], [0.6852, 0.1082], [0.8299, 0.7089], [0.0888, 0.7278]],
    grid: [
      [[0.2558, 0.1099], [0.3102, 0.1097], [0.3644, 0.1095], [0.4184, 0.1093], [0.4721, 0.1091], [0.5257, 0.1089], [0.5791, 0.1087], [0.6322, 0.1085], [0.6852, 0.1082]],
      [[0.2431, 0.1569], [0.3005, 0.1566], [0.3578, 0.1563], [0.4148, 0.156], [0.4715, 0.1557], [0.5281, 0.1553], [0.5844, 0.155], [0.6405, 0.1547], [0.6963, 0.1544]],
      [[0.2289, 0.2095], [0.2898, 0.209], [0.3504, 0.2086], [0.4107, 0.2081], [0.4709, 0.2077], [0.5307, 0.2073], [0.5903, 0.2068], [0.6496, 0.2064], [0.7087, 0.206]],
      [[0.2129, 0.2687], [0.2776, 0.2681], [0.3421, 0.2675], [0.4062, 0.2669], [0.4701, 0.2663], [0.5337, 0.2657], [0.597, 0.2651], [0.66, 0.2645], [0.7227, 0.2639]],
      [[0.1947, 0.3358], [0.2639, 0.335], [0.3326, 0.3342], [0.4011, 0.3334], [0.4692, 0.3326], [0.537, 0.3318], [0.6045, 0.331], [0.6716, 0.3302], [0.7385, 0.3294]],
      [[0.174, 0.4127], [0.2481, 0.4116], [0.3219, 0.4105], [0.3952, 0.4095], [0.4682, 0.4084], [0.5409, 0.4073], [0.6131, 0.4063], [0.685, 0.4052], [0.7565, 0.4042]],
      [[0.15, 0.5014], [0.2299, 0.5], [0.3094, 0.4986], [0.3885, 0.4972], [0.4671, 0.4958], [0.5453, 0.4944], [0.623, 0.4931], [0.7003, 0.4917], [0.7772, 0.4903]],
      [[0.1219, 0.6051], [0.2087, 0.6033], [0.2949, 0.6014], [0.3806, 0.5996], [0.4658, 0.5978], [0.5504, 0.596], [0.6346, 0.5942], [0.7182, 0.5924], [0.8014, 0.5906]],
      [[0.0888, 0.7278], [0.1836, 0.7254], [0.2777, 0.723], [0.3713, 0.7206], [0.4642, 0.7182], [0.5565, 0.7159], [0.6482, 0.7135], [0.7393, 0.7112], [0.8299, 0.7089]]
    ],
    pieces: [
      { sq: 'g8', pc: 'k', box: [0.238, 0, 0.052, 0.1924] },
      { sq: 'h7', pc: 'p', box: [0.32, 0.0552, 0.031, 0.0891] },
      { sq: 'g7', pc: 'p', box: [0.304, 0.0962, 0.033, 0.098] },
      { sq: 'f7', pc: 'p', box: [0.298, 0.1585, 0.034, 0.0962] },
      { sq: 'f6', pc: 'n', box: [0.356, 0.1425, 0.044, 0.1158] },
      { sq: 'e8', pc: 'r', box: [0.2015, 0.2049, 0.0485, 0.1176] },
      { sq: 'e5', pc: 'p', box: [0.435, 0.2227, 0.035, 0.1015] },
      { sq: 'd5', pc: 'p', box: [0.409, 0.2797, 0.037, 0.1069] },
      { sq: 'c6', pc: 'n', box: [0.3275, 0.3403, 0.055, 0.1407] },
      { sq: 'c7', pc: 'p', box: [0.2475, 0.3545, 0.041, 0.1104] },
      { sq: 'b7', pc: 'p', box: [0.248, 0.4685, 0.046, 0.1158] },
      { sq: 'b8', pc: 'r', box: [0.138, 0.4436, 0.0655, 0.1425] },
      { sq: 'a7', pc: 'p', box: [0.215, 0.5558, 0.0535, 0.13] },
      { sq: 'g4', pc: 'q', box: [0.479, 0.0428, 0.042, 0.1594] },
      { sq: 'g2', pc: 'K', box: [0.6125, 0.0036, 0.0335, 0.1879] },
      { sq: 'h2', pc: 'P', box: [0.589, 0.0552, 0.029, 0.0891] },
      { sq: 'g3', pc: 'P', box: [0.5405, 0.1087, 0.0355, 0.0873] },
      { sq: 'f2', pc: 'P', box: [0.6065, 0.1568, 0.037, 0.0962] },
      { sq: 'f1', pc: 'R', box: [0.669, 0.1479, 0.042, 0.1051] },
      { sq: 'e2', pc: 'N', box: [0.6165, 0.1817, 0.0455, 0.1318] },
      { sq: 'e3', pc: 'P', box: [0.5515, 0.2156, 0.0355, 0.0998] },
      { sq: 'd3', pc: 'P', box: [0.548, 0.2957, 0.038, 0.1024] },
      { sq: 'c2', pc: 'Q', box: [0.63, 0.2966, 0.061, 0.1933] },
      { sq: 'b2', pc: 'B', box: [0.658, 0.4035, 0.0505, 0.1648] },
      { sq: 'c4', pc: 'P', box: [0.48, 0.3652, 0.0385, 0.1087] },
      { sq: 'b4', pc: 'P', box: [0.485, 0.4596, 0.042, 0.1122] },
      { sq: 'a3', pc: 'P', box: [0.579, 0.5772, 0.047, 0.1122] },
      { sq: 'a1', pc: 'R', box: [0.7465, 0.5371, 0.0655, 0.147] }
    ],
    fen: '1r2r1k1/ppp2ppp/2n2n2/3pp3/1PP3q1/P2PP1P1/1BQ1NPKP/R4R2',
  };
  K.APPVIEW = {
    w: 603, h: 338,
    fen: 'r1b1r3/p1pk2p1/1p1pB2p/2b1pP2/4P2B/2NP4/PPP5/R3K2R', // after the last move
    last: ['c4', 'e6'], // the white bishop went from c4 to e6
  };
  // FEN board field -> { e4: 'wP', ... } (the map K.Diagram.set takes)
  K.fenMap = function (fen) {
    const m = {}; fen.split(' ')[0].split('/').forEach((row, r) => { let f = 0; for (const ch of row) { if (ch >= '1' && ch <= '8') { f += +ch; continue; } m['abcdefgh'[f] + (8 - r)] = (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase(); f++; } });
    return m;
  };
})();
