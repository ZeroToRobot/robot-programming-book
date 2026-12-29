// Google Analytics 4, used on the book's pages and on the home page.
// The deploy workflow copies this file to home-assets/ for home.html.
// Forking the book? Replace the ID with your own, or remove this script.
(function () {
  var GA4_ID = 'G-YMWELTRJ0W';

  // Countries where analytics cookies need the reader's consent (EEA, UK, Switzerland).
  // We don't ask, so no cookies are set there.
  var CONSENT_REGIONS = [
    'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT',
    'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
    'IS', 'LI', 'NO', 'GB', 'CH'
  ];

  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }

  gtag('consent', 'default', { analytics_storage: 'denied', region: CONSENT_REGIONS });
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });

  gtag('js', new Date());
  gtag('config', GA4_ID, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false
  });

  var script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA4_ID;
  document.head.appendChild(script);
})();
