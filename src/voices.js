/* Voices: the real store ratings (K.FACTS.stores), a marked blank for the Google score (K.FACTS.google is null), and
   two columns of quote cards that drift upwards. Keelo has sent no approved quotes yet, so every card is an honest
   empty slot: a role, five outlined stars, S.q_slot and S.q_wait. No names, no invented sentences, no photos. */
(function () {
  const K = (window.K = window.K || {});

  // Real, approved quotes go here when Keelo sends them: { role, name, text, stars, source }.
  // A filled entry renders as a real quote card; an empty slot is drawn for every missing one. Leave it empty until then.
  K.QUOTES = [];

  const CARDS = 10;
  const NS = 'http://www.w3.org/2000/svg';
  const STAR = 'M10 1.8l2.5 5.3 5.8.7-4.3 4 1.1 5.8L10 14.8l-5.1 2.8 1.1-5.8-4.3-4 5.8-.7z';
  let uid = 0;
  // five drawn stars, filled to a score with one decimal (null: five outlines)
  const stars = (score, cls) => {
    // outlines for all five, then the same five filled and clipped at the score: whole stars, then the decimal part
    // across the next star's width (x 1.6 to 18.4 of each 22-unit slot)
    const id = 'vcs' + (++uid), v = score == null ? 0 : Math.max(0, Math.min(5, score)), n = Math.floor(v), fr = v - n;
    const x = v >= 5 ? 108 : n * 22 + (fr ? 1.6 + fr * 16.8 : 0);
    let five = ''; for (let i = 0; i < 5; i++) five += `<path transform="translate(${i * 22} 0)" d="${STAR}"/>`;
    return `<svg class="vc-stars ${cls || ''}" viewBox="0 0 108 20" aria-hidden="true"><defs><clipPath id="${id}"><rect x="0" y="0" width="${x.toFixed(2)}" height="20"/></clipPath></defs>` +
      `<g class="vc-so" fill="none">${five}</g><g class="vc-sf" clip-path="url(#${id})">${five}</g></svg>`;
  };
  const one = n => Number(n).toFixed(1);
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  K.Voices = class {
    constructor(sec) {
      this.sec = sec; this.rates = sec.querySelector('.vc-rates'); this.box = sec.querySelector('.vc-quotes'); this.cols = sec.querySelectorAll('.vc-col');
      // the columns drift only while the section is on screen
      new IntersectionObserver(e => { this.sec.classList.toggle('on-screen', e[e.length - 1].isIntersecting); }).observe(sec);
    }
    layout() {}
    render(lang) {
      const S = K.STR[lang], F = K.FACTS;
      // the ratings: two real store scores, and a marked blank for Google
      const row = (src, st, word) => st
        ? `<li class="vc-rate"><span class="vc-src">${esc(src)}</span><span class="vc-starsw" role="img" aria-label="${esc(`${src}: ${one(st.rating)}, ${st.count} ${word}`)}">${stars(st.rating)}</span><span class="vc-score display" dir="ltr">${one(st.rating)}</span><span class="vc-count mono"><span dir="ltr">${st.count}</span> ${esc(word)}</span></li>`
        : '';
      const st = F.stores || {};
      let h = row(S.store_ios, st.ios, st.ios && st.ios.kind === 'reviews' ? S.reviews_word : S.ratings_word) +
        row(S.store_android, st.android, st.android && st.android.kind === 'reviews' ? S.reviews_word : S.ratings_word);
      h += F.google != null
        ? row(S.rate_google, { rating: F.google.rating, count: F.google.count }, S.reviews_word)
        : `<li class="vc-rate vc-blank"><span class="vc-src">${esc(S.rate_google)}</span><span class="vc-starsw">${stars(null, 'empty')}</span><span class="vc-tocome mono">${esc(S.rate_tocome)}</span></li>`;
      this.rates.innerHTML = h;
      // the quote cards: real quotes first (none yet), then empty slots, roles cycling; each column twice for a seamless loop
      const cards = [];
      for (let i = 0; i < CARDS; i++) {
        const q = K.QUOTES[i];
        if (q && q.text && q.name) {
          cards.push(`<figure class="vc-q real"><figcaption class="mono vc-role">${esc(q.role || '')}</figcaption>${stars(q.stars || null)}<blockquote class="display vc-text">${esc(q.text)}</blockquote><p class="vc-name">${esc(q.name)}</p>${q.source ? `<p class="mono vc-tag">${esc(q.source)}</p>` : ''}</figure>`);
        } else {
          const role = S.q_roles[i % S.q_roles.length];
          cards.push(`<figure class="vc-q slot"><span class="vc-mark" aria-hidden="true">“</span><figcaption class="mono vc-role">${esc(role)}</figcaption>${stars(null, 'empty')}<p class="display vc-text">${esc(S.q_slot)}</p><p class="mono vc-tag">${esc(S.q_wait)}</p></figure>`);
        }
      }
      const a = cards.filter((_, i) => i % 2 === 0), b = cards.filter((_, i) => i % 2 === 1);
      const fill = (col, list) => { col.innerHTML = `<div class="vc-run">${list.join('')}</div><div class="vc-run" aria-hidden="true">${list.join('')}</div>`; };
      fill(this.cols[0], a); fill(this.cols[1], b);
    }
  };
})();
