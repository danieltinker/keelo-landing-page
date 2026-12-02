/* Facts that are NOT demo data. Each has a source and a date. Nothing here is invented.
   Change a value here and every place that shows it follows. */
(function () {
  const K = (window.K = window.K || {});
  K.FACTS = {
    asOf: '2026-12-02',
    // from Keelo's CEO, notes of 2 Dec 2026. To run live from Keelo's back office later: set liveStatsUrl (see README).
    players: 854, clubs: 5, tournaments: 50,
    liveStatsUrl: null, // a URL returning { "players": n, "clubs": n, "tournaments": n }; null = the numbers above
    // presale, same notes: "$60, 1.4, according to terms"
    presale: { usd: 60 },
    // the two store listings, read on 2 Dec 2026 (App Store: the Israeli storefront)
    stores: {
      ios: { rating: 5.0, count: 18, kind: 'ratings' },
      android: { rating: 4.7, count: 11, kind: 'reviews' },
    },
    // Google reviews score: none found on 2 Dec 2026. null shows a marked blank, never a made-up score.
    google: null,
  };
})();
