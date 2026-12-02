/* The phone: the game in the Keelo app (modelled on keelo-ref/app-live-view.jpg). App bar, a title line, a camera
   strip (a small tilted drawing of the same position, the white Keelo logo and a LIVE dot), the digital board (sage
   and cream, the last move's squares pale yellow as in the app), the move list (three rows, the newest move in lime,
   scrolling as moves arrive) and, at mate, the result sheet ("Checkmate", "White wins", 1-0, game saved).
   set(p, done) shows the game after p plies; a pure function of its arguments. */
(function () {
  const K = (window.K = window.K || {});
  K.Phone = class {
    constructor(el) {
      this.el = el;
      this.board = new K.Diagram(el.querySelector('.ph-board'));
      this.cam = el.querySelector('.ph-camboard');
      this.list = el.querySelector('.ph-list'); this.box = el.querySelector('.ph-moves');
      this.p = -1; this.done = null;
    }
    set(p, done) {
      if (p === this.p && done === this.done) return;
      const map = K.positionAt(K.OPERA, p), last = p ? K.OPERA[p - 1] : null;
      if (p !== this.p) {
        this.board.set(map, last); this.side(map, last);
        let h = '';
        for (let i = 0; i < p; i += 2) {
          const w = K.OPERA[i][2], b = i + 1 < p ? K.OPERA[i + 1][2] : '';
          h += `<li><span class="n">${i / 2 + 1}.</span><span class="m${i === p - 1 ? ' new' : ''}">${w}</span><span class="m${i + 1 === p - 1 ? ' new' : ''}">${b}</span></li>`;
        }
        this.list.innerHTML = h;
        this.rows = Math.ceil(p / 2);
        this.scroll();
      }
      this.el.classList.toggle('done', !!done);
      this.p = p; this.done = done;
    }
    // the camera strip: Keelo's camera stands beside the board, so its picture shows Black on the left and White on
    // the right (ranks run left to right 8 -> 1, files bottom to top a -> h); pieces stay upright
    side(map, last) {
      const X = r => 7 - r, Y = f => 7 - f; let h = '';
      for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) h += `<rect class="${(f + r) % 2 === 0 ? 'dk' : 'lt'}" x="${X(r)}" y="${Y(f)}" width="1" height="1"/>`;
      if (last) [last[0], last[1]].forEach(q => { const [f, r] = K.sq(q); h += `<rect class="hl-sq" x="${X(r)}" y="${Y(f)}" width="1" height="1"/>`; });
      const list = Object.entries(map).map(([q, id]) => { const [f, r] = K.sq(q); return { x: X(r), y: Y(f), id }; }).sort((a, b) => a.y - b.y);
      list.forEach(({ x, y, id }) => { h += `<use href="#kp-${id[1]}" class="${id[0] === 'w' ? 'pw' : 'pb'}" x="${x + .08}" y="${y - .25}" width=".84" height="1.1"/>`; });
      this.cam.innerHTML = h;
    }
    // the newest row sits at the bottom of the three visible rows
    scroll() {
      const li = this.list.lastElementChild; if (!li) return;
      const over = this.list.scrollHeight - this.box.clientHeight;
      this.list.style.transform = over > 0 ? `translateY(${-over}px)` : 'none';
    }
    // the newest move's row, in page coordinates (where a travelling chip lands)
    target() { return this.box.getBoundingClientRect(); }
  };
})();
