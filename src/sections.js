/* Everything between the hero and the close. K.bootSections() builds each section whose element and class exist
   (community.js, can.js, how.js, hall.js, voices.js, the menu) and returns
   { render(lang), layout() } for main.js. Every section class takes its element and has render(lang) and layout(). */
(function () {
  const K = (window.K = window.K || {});

  // ---------- the menu: a button in the nav opens a sheet with the four section links (phones and tablets)
  K.Menu = class {
    constructor(nav) {
      this.btn = nav.querySelector('.nav-menu'); this.sheet = nav.querySelector('.nav-sheet');
      this.btn.addEventListener('click', () => this.toggle(this.sheet.hidden, true));
      this.sheet.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
        const t = document.querySelector(a.getAttribute('href')); if (!t) return;
        e.preventDefault(); this.toggle(false, false); t.scrollIntoView({ behavior: K.reduced ? 'auto' : 'smooth', block: 'start' });
      }));
      this.sheet.querySelectorAll('[data-toast]').forEach(b => b.addEventListener('click', () => this.toggle(false, true)));
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && !this.sheet.hidden) { e.preventDefault(); this.toggle(false, true); } });
      document.addEventListener('click', e => { if (!this.sheet.hidden && !this.sheet.contains(e.target) && !this.btn.contains(e.target)) this.toggle(false, false); });
      addEventListener('resize', () => { if (!this.sheet.hidden && innerWidth > 1100) this.toggle(false, false); });
    }
    render() {}
    layout() {}
    toggle(open, focus) {
      this.sheet.hidden = !open; this.btn.setAttribute('aria-expanded', String(open));
      if (open) this.sheet.querySelector('a').focus();
      else if (focus) this.btn.focus();
    }
  };

  // ---------- boot: build what exists (three builders' sections plug in here)
  K.bootSections = function () {
    const built = [];
    const make = (sel, Cls) => { const el = document.querySelector(sel); if (!el || typeof Cls !== 'function') return null; const o = new Cls(el); built.push(o); return o; };
    K.community = make('#community', K.Community);
    K.can = make('#can', K.Can);
    K.how = make('#how', K.How);
    K.hall = make('#hall', K.HallBoard);
    K.voices = make('#voices', K.Voices);
    K.menu = make('header.nav', K.Menu);
    return {
      render(lang) {
        const S = K.STR[lang];
        document.querySelectorAll('img[data-alt]').forEach(img => { img.alt = S[img.dataset.alt]; });
        built.forEach(o => o.render && o.render(lang));
      },
      layout() { built.forEach(o => { if (o.layout) o.layout(); }); },
    };
  };
})();
