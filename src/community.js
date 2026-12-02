/* Community, version 3: the hall of fame. Three real numbers (K.FACTS), the two store ratings (K.FACTS.stores), and
   one board: 16 demo players on top, a video stage below. The montages do not exist yet, so the video frame is a
   designed placeholder: pressing play says so (S.vid_soon) and never pretends to play. Players, ratings and
   portraits are demo data from players.js. */
(function () {
  const K = (window.K = window.K || {});
  const TOP = 16;
  const one = n => Number(n).toFixed(1);
  const phone = () => matchMedia('(max-width: 599px)').matches;

  K.Community = class {
    constructor(sec) {
      this.sec = sec;
      this.boardEl = sec.querySelector('.hof-board'); this.frame = sec.querySelector('.hof-frame'); this.stage = sec.querySelector('.hof-stage');
      this.h2 = sec.querySelector('.hof-stmt'); this.card = sec.querySelector('.hof-card'); this.nextEl = sec.querySelector('.hof-nexts');
      this.title = sec.querySelector('.hof-vtitle'); this.video = sec.querySelector('.hof-video');
      this.play = sec.querySelector('.hof-play'); this.backBtn = sec.querySelector('.hof-back');
      this.order = K.PLAYERS.slice().sort((a, b) => b.rating - a.rating || a.id - b.id).slice(0, TOP).map(p => p.id);
      this.sel = this.order[0]; this.cur = this.order[0]; this.mode = 'faces'; this.tapped = null; this.cols = 8;
      this.tiles = {};
      this.order.forEach((id, i) => this.makeTile(K.player(id), i));
      this.stats = { players: K.FACTS.players, clubs: K.FACTS.clubs, tournaments: K.FACTS.tournaments };
      this.bind();
      addEventListener('resize', () => this.layout());
      if (K.reduced) { this.h2.classList.add('in'); this.counted = true; this.paintStats(false); }
      new IntersectionObserver(e => { if (e[e.length - 1].isIntersecting) this.h2.classList.add('in'); }, { threshold: .35 }).observe(this.h2);
      // the three numbers count up once, the first time they come into view
      new IntersectionObserver(e => { const x = e[e.length - 1]; if (x.isIntersecting && !this.counted) { this.counted = true; this.paintStats(true); } }, { threshold: .4 }).observe(sec.querySelector('.hof-stats'));
      // the poster's slow push-in runs only while the section is on screen
      new IntersectionObserver(e => { this.sec.classList.toggle('on-screen', e[e.length - 1].isIntersecting); }).observe(sec);
      // live numbers from Keelo's back office, only when K.FACTS.liveStatsUrl is set (null in the draft: no request)
      if (K.FACTS.liveStatsUrl) fetch(K.FACTS.liveStatsUrl).then(r => r.json()).then(o => this.setStats(o)).catch(() => {});
    }

    // ---------- the numbers
    // takes { players, clubs, tournaments } and repaints with a roll (the live-numbers hook)
    setStats(o) {
      ['players', 'clubs', 'tournaments'].forEach(k => { if (o && Number.isFinite(+o[k])) this.stats[k] = +o[k]; });
      this.counted = true; this.paintStats(true, true);
    }
    paintStats(roll, fromCurrent) {
      this.sec.querySelectorAll('.hof-num').forEach(el => {
        const to = this.stats[el.dataset.fact], from = fromCurrent ? (+el.textContent || 0) : 0;
        if (roll && !K.reduced) K.ui.roll(el, from, to, 700); else K.ui.stopRoll(el, to);
      });
    }

    // ---------- the 16 faces
    makeTile(p, i) {
      const t = document.createElement('button'); t.type = 'button'; t.className = 'hof-t'; t.dataset.id = p.id; t.tabIndex = i ? -1 : 0;
      t.setAttribute('aria-pressed', 'false');
      t.innerHTML = `<span class="hof-n mono" aria-hidden="true">${i + 1}</span><span class="hof-pc"><i class="hof-sh"></i><i class="hof-pm" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M6 4.5v7l5.5-3.5z"/></svg></i></span><span class="hof-name"></span><span class="hof-r mono" dir="ltr">${p.rating}</span>`;
      t.querySelector('.hof-pc').prepend(K.ui.avatar(p, 84));
      this.boardEl.append(t); this.tiles[p.id] = t;
    }
    layout() {
      const C = matchMedia('(min-width: 600px)').matches ? 8 : 4;
      this.order.forEach((id, i) => { const dk = (Math.floor(i / C) + i % C) % 2 === 1; const t = this.tiles[id]; t.classList.toggle('dk', dk); t.classList.toggle('lt', !dk); });
      this.cols = C;
      if (!phone() && this.mode === 'video') this.setMode('faces', false);
    }
    render(lang) {
      const S = K.STR[lang];
      this.h2.innerHTML = '';
      S.stmt.forEach(([w, key], i) => {
        const s = document.createElement('span'); s.className = 'w' + (key ? ' k' : ''); s.style.setProperty('--i', i); s.textContent = w;
        this.h2.append(s); if (i < S.stmt.length - 1) this.h2.append(i === 3 ? document.createElement('br') : ' ');
      });
      this.order.forEach((id, i) => {
        const p = K.player(id), t = this.tiles[id];
        t.querySelector('.hof-name').textContent = K.pname(p, lang);
        t.setAttribute('aria-label', `${S.place} ${i + 1}, ${K.pname(p, lang)}, ${p.rating}`);
      });
      // store pills: the real store rating inside each button, said in words for screen readers
      this.sec.querySelectorAll('.hof-store').forEach(a => {
        const st = K.FACTS.stores && K.FACTS.stores[a.dataset.store], r = a.querySelector('.hof-rate'), label = S[a.dataset.label];
        if (!st) { r.hidden = true; a.removeAttribute('aria-label'); return; }
        r.hidden = false; r.querySelector('b').textContent = one(st.rating);
        const word = st.kind === 'reviews' ? S.reviews_word : S.ratings_word, store = a.dataset.store === 'ios' ? S.store_ios : S.store_android;
        a.setAttribute('aria-label', `${label}, ${store} ${one(st.rating)}, ${st.count} ${word}`);
      });
      this.play.setAttribute('aria-label', S.vid_watch);
      this.paintSel(false);
    }

    // ---------- the video stage
    paintSel(fade) {
      const S = K.STR[K.lang || 'en'], lang = K.lang || 'en', p = K.player(this.sel), place = this.order.indexOf(this.sel) + 1, h = K.history(p);
      this.order.forEach(id => this.tiles[id].setAttribute('aria-pressed', String(id === this.sel)));
      const fill = () => {
        this.card.innerHTML = `<span class="hof-cav"></span><span class="hof-ct"><span class="mono hof-cplace">${S.place} <span dir="ltr">${place}</span></span>` +
          `<span class="display hof-cname"></span><span class="mono hof-crate" dir="ltr">${p.rating}</span>` +
          `<span class="mono hof-cl5">${S.last5}</span><span class="hof-dots" dir="ltr">${h.last.map(r => `<i class="r-${r}" role="img" aria-label="${S.wdl_words[r]}">${S.wdl[r]}</i>`).join('')}</span></span>`;
        this.card.querySelector('.hof-cav').append(K.ui.avatar(p, 96));
        this.card.querySelector('.hof-cname').textContent = K.pname(p, lang);
        this.title.textContent = S.vid_of.replace('{name}', K.pname(p, lang));
        // the next four places, which also select
        this.nextEl.innerHTML = '';
        for (let k = 1; k <= 4; k++) {
          const q = K.player(this.order[(place - 1 + k) % TOP]), qp = this.order.indexOf(q.id) + 1;
          const b = document.createElement('button'); b.type = 'button'; b.className = 'hof-nx'; b.dataset.id = q.id;
          b.setAttribute('aria-label', `${S.place} ${qp}, ${K.pname(q, lang)}, ${q.rating}`);
          b.innerHTML = `<span class="mono hof-nxn" aria-hidden="true">${qp}</span><span class="hof-nxt" aria-hidden="true"><span class="hof-nxname"></span><span class="mono" dir="ltr">${q.rating}</span></span>`;
          b.querySelector('.hof-nxn').after(K.ui.avatar(q, 40)); b.querySelector('.hof-nxname').textContent = K.pname(q, lang);
          this.nextEl.append(b);
        }
      };
      clearTimeout(this.fadeT);
      if (!fade || K.reduced) { fill(); return; }
      const els = [this.card, this.title];
      els.forEach(e => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' }));
      this.fadeT = setTimeout(() => { fill(); els.forEach(e => e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, fill: 'forwards' })); }, 140);
    }
    select(id, fromTile) {
      id = +id; if (!this.tiles[id]) return;
      const changed = id !== this.sel; this.sel = id;
      this.hideSoon();
      this.paintSel(changed);
      if (fromTile && phone()) { this.tapped = id; this.setMode('video', true); }
    }
    setMode(m, focus) {
      this.mode = m; this.frame.classList.toggle('video', m === 'video');
      this.boardEl.toggleAttribute('inert', m === 'video');
      if (m === 'video' && focus) this.backBtn.focus();
      if (m === 'faces' && focus && this.tapped) { this.rove(this.tapped); this.tiles[this.tapped].focus(); }
    }
    back() { this.hideSoon(); this.setMode('faces', true); }
    showSoon() { clearTimeout(this.soonT); this.video.classList.add('soon'); this.soonT = setTimeout(() => this.hideSoon(), 3000); }
    hideSoon() { clearTimeout(this.soonT); this.video.classList.remove('soon'); }
    state() { return { selected: this.sel, order: this.order.slice(), mode: this.mode }; }

    // ---------- keyboard and pointer
    rove(id) { Object.values(this.tiles).forEach(t => (t.tabIndex = -1)); this.tiles[id].tabIndex = 0; this.cur = id; }
    bind() {
      const tileOf = e => e.target.closest && e.target.closest('.hof-t');
      this.boardEl.addEventListener('click', e => { const t = tileOf(e); if (!t) return; this.rove(+t.dataset.id); this.select(t.dataset.id, true); });
      this.boardEl.addEventListener('keydown', e => {
        const t = tileOf(e); if (!t) return;
        const i = this.order.indexOf(+t.dataset.id), C = this.cols, rtl = document.documentElement.dir === 'rtl';
        let j = null;
        if (e.key === 'ArrowRight') j = rtl ? i - 1 : i + 1;
        else if (e.key === 'ArrowLeft') j = rtl ? i + 1 : i - 1;
        else if (e.key === 'ArrowDown') j = i + C;
        else if (e.key === 'ArrowUp') j = i - C;
        else if (e.key === 'Home') j = 0;
        else if (e.key === 'End') j = TOP - 1;
        if (j === null) return;
        e.preventDefault(); if (j < 0 || j >= TOP) return;
        this.rove(this.order[j]); this.tiles[this.order[j]].focus();
      });
      this.nextEl.addEventListener('click', e => { const b = e.target.closest('.hof-nx'); if (b) { const id = +b.dataset.id; this.rove(id); this.select(id, false); } });
      this.play.addEventListener('click', () => this.showSoon());
      this.backBtn.addEventListener('click', () => this.back());
      this.stage.addEventListener('keydown', e => { if (e.key === 'Escape' && this.mode === 'video') this.back(); });
    }
  };
})();
