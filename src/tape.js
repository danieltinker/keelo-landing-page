/* The move tape: the whole game on one line, in figurine notation (a piece glyph from the sprite instead of the
   letter), move numbers dim, moves played ivory, moves to come at 35 %, the current move in a lime pill and a lime
   bead on a hairline track under it; the tape scrolls itself so the current move sits about 40 % from its start;
   the result 1-0 as a chip at the end. Always left-to-right. set(cur, done): cur = index of the current ply. */
(function () {
  const K = (window.K = window.K || {});
  const FIG = 'KQRBN';
  K.figurine = (san, white) => {
    const c = san[0];
    if (FIG.includes(c) && san !== 'O-O' && san !== 'O-O-O') return `<svg class="fg ${white ? 'pw' : 'pb'}" viewBox="0 0 100 120" aria-hidden="true"><use href="#kp-${c}"/></svg>${san.slice(1)}`;
    return san;
  };
  K.Tape = class {
    constructor(win) {
      this.win = win; this.in = win.querySelector('.tape-in'); this.bead = win.querySelector('.bead');
      let h = '';
      K.OPERA.forEach((m, i) => {
        if (i % 2 === 0) h += `<span class="tn" data-i="${i}">${i / 2 + 1}.</span>`;
        h += `<span class="tm" data-i="${i}">${K.figurine(m[2], i % 2 === 0)}</span>`;
      });
      h += `<span class="tr">1–0</span>`;
      this.in.innerHTML = h;
      this.moves = [...this.in.querySelectorAll('.tm')]; this.nums = [...this.in.querySelectorAll('.tn')]; this.res = this.in.querySelector('.tr');
      this.cur = -1; this.done = null;
    }
    set(cur, done) {
      if (cur === this.cur && done === this.done) return;
      this.cur = cur; this.done = done;
      this.moves.forEach((e, i) => { e.classList.toggle('on', i <= cur); e.classList.toggle('cur', i === cur); });
      this.nums.forEach(e => e.classList.toggle('on', +e.dataset.i <= cur));
      this.res.classList.toggle('on', !!done);
      this.fit();
    }
    fit() {
      const c = this.moves[this.cur]; if (!c) return;
      const W = this.win.clientWidth, full = this.in.scrollWidth, cx = c.offsetLeft + c.offsetWidth / 2;
      let tx = W * .4 - cx; tx = Math.max(Math.min(0, W - full - 8), Math.min(0, tx));
      this.in.style.transform = `translateX(${tx.toFixed(1)}px)`;
      this.bead.style.transform = `translateX(${(cx + tx).toFixed(1)}px)`;
      this.win.classList.toggle('at-start', tx > -2); this.win.classList.toggle('at-end', tx <= W - full - 6);
    }
    // the current move's pill and the bead, in page coordinates (for the play-through)
    rects() { return { pill: this.moves[this.cur].getBoundingClientRect(), bead: this.bead.getBoundingClientRect() }; }
  };
})();
