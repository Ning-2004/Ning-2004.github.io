/* Yuning Wang · site behaviour
   Language switching (EN / SV / 繁中), light & dark theme, the mobile menu,
   section highlighting, and the photo gallery with its viewer.
   English text lives in index.html; Swedish and Chinese live in i18n.js. */
(function () {
  'use strict';

  var LANGS = ['en', 'sv', 'zh-Hant'];
  var LANG_KEY = 'preferred-language';
  var THEME_KEY = 'preferred-theme';
  var THEME_COLOURS = { light: '#f5f2ec', dark: '#14181b' };

  var root = document.documentElement;
  var I18N = window.SITE_I18N || {};
  var GALLERY = window.SITE_GALLERY || { places: {}, photos: [] };
  var isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
  var toArray = function (list) { return Array.prototype.slice.call(list); };

  var store = {
    get: function (key) {
      try { return window.localStorage.getItem(key); } catch (e) { return null; }
    },
    set: function (key, value) {
      try { window.localStorage.setItem(key, value); } catch (e) { /* private mode */ }
    }
  };

  /* ---- Translations ------------------------------------------------------ */

  var textNodes = toArray(document.querySelectorAll('[data-i18n]'));
  var attrNodes = toArray(document.querySelectorAll('[data-i18n-attr]'));
  var dateNodes = toArray(document.querySelectorAll('.entry-date'));
  var metaDescription = document.querySelector('meta[name="description"]');
  var langButtons = toArray(document.querySelectorAll('[data-lang]'));
  var currentLang = 'en';

  function attrPairs(el) {
    return el.getAttribute('data-i18n-attr').split(';').map(function (part) {
      var bits = part.split(':');
      return { attr: (bits[0] || '').trim(), key: (bits[1] || '').trim() };
    }).filter(function (pair) { return pair.attr && pair.key; });
  }

  // Capture the English that is already in the page, so we can switch back.
  var english = {
    meta_title: document.title,
    meta_description: metaDescription ? metaDescription.getAttribute('content') : ''
  };
  textNodes.forEach(function (el) {
    var key = el.getAttribute('data-i18n');
    if (!(key in english)) { english[key] = el.innerHTML; }
  });
  attrNodes.forEach(function (el) {
    attrPairs(el).forEach(function (pair) {
      if (!(pair.key in english)) { english[pair.key] = el.getAttribute(pair.attr) || ''; }
    });
  });

  var warned = {};
  function t(key, lang) {
    lang = lang || currentLang;
    var table = I18N[lang] || {};
    if (lang !== 'en') {
      if (Object.prototype.hasOwnProperty.call(table, key)) { return table[key]; }
      if (isLocal && !warned[lang + key]) {
        warned[lang + key] = true;
        window.console.warn('[i18n] missing "' + key + '" for ' + lang);
      }
    }
    if (Object.prototype.hasOwnProperty.call(english, key)) { return english[key]; }
    return (I18N.en && I18N.en[key]) || key;
  }

  function stripTags(html) {
    var div = document.createElement('div');
    div.innerHTML = html;
    return div.textContent || '';
  }

  function applyLanguage(lang, options) {
    options = options || {};
    if (LANGS.indexOf(lang) === -1) { lang = 'en'; }
    currentLang = lang;
    root.lang = lang;

    textNodes.forEach(function (el) {
      el.innerHTML = t(el.getAttribute('data-i18n'), lang);
    });
    dateNodes.forEach(keepDateTogether);
    attrNodes.forEach(function (el) {
      attrPairs(el).forEach(function (pair) { el.setAttribute(pair.attr, t(pair.key, lang)); });
    });
    document.title = stripTags(t('meta_title', lang));
    if (metaDescription) { metaDescription.setAttribute('content', t('meta_description', lang)); }

    langButtons.forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.getAttribute('data-lang') === lang));
    });

    updateThemeButton();
    updateMenuButton();
    renderGalleryText();
    if (lightbox && lightbox.open) { showPhoto(lightboxIndex); }

    if (options.persist) { store.set(LANG_KEY, lang); }
    if (options.syncUrl) { syncUrl(lang); }
    root.classList.remove('i18n-pending');
  }

  // The date column is narrow, so "2026 年 8 月 – 2028 年 6 月" can wrap.
  // Let it break only after the dash, so each date stays in one piece.
  function keepDateTogether(el) {
    el.textContent = el.textContent
      .replace(/ /g, ' ')
      .replace(/ ([–—-]) /g, ' $1 ');
  }

  function syncUrl(lang) {
    try {
      var url = new URL(window.location.href);
      if (lang === 'en') { url.searchParams.delete('lang'); } else { url.searchParams.set('lang', lang); }
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    } catch (e) { /* very old browser: skip */ }
  }

  function initialLang() {
    var param = null;
    try { param = new URLSearchParams(window.location.search).get('lang'); } catch (e) { /* ignore */ }
    if (LANGS.indexOf(param) > -1) { return param; }
    var saved = store.get(LANG_KEY);
    return LANGS.indexOf(saved) > -1 ? saved : 'en';
  }

  /* ---- Theme ------------------------------------------------------------- */

  var themeButton = document.getElementById('theme-toggle');
  var themeMeta = document.querySelector('meta[name="theme-color"]');

  function getTheme() {
    return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function setTheme(theme, persist) {
    root.setAttribute('data-theme', theme);
    if (themeMeta) { themeMeta.setAttribute('content', THEME_COLOURS[theme]); }
    if (persist) { store.set(THEME_KEY, theme); }
    updateThemeButton();
  }

  function updateThemeButton() {
    if (!themeButton) { return; }
    var label = t(getTheme() === 'dark' ? 'theme_to_light' : 'theme_to_dark');
    themeButton.setAttribute('aria-label', label);
    themeButton.setAttribute('title', label);
  }

  /* ---- Header & menu ----------------------------------------------------- */

  var header = document.querySelector('.site-header');
  var menuButton = document.getElementById('menu-toggle');
  var nav = document.getElementById('site-nav');

  function isMenuOpen() {
    return header.classList.contains('menu-open');
  }

  function setMenu(open) {
    header.classList.toggle('menu-open', open);
    menuButton.setAttribute('aria-expanded', String(open));
    updateMenuButton();
  }

  function updateMenuButton() {
    if (!menuButton) { return; }
    menuButton.setAttribute('aria-label', t(isMenuOpen() ? 'menu_close' : 'menu_open'));
  }

  /* ---- Gallery ----------------------------------------------------------- */

  var galleryEl = document.getElementById('gallery');
  var photos = GALLERY.photos || [];
  var lightbox = document.getElementById('lightbox');
  var lightboxImg = lightbox ? lightbox.querySelector('.lightbox-img') : null;
  var lightboxPlace = lightbox ? lightbox.querySelector('.lightbox-place') : null;
  var lightboxCount = lightbox ? lightbox.querySelector('.lightbox-count') : null;
  var lightboxIndex = 0;
  var lastFocus = null;

  function placeName(photo, lang) {
    var names = GALLERY.places[photo.place] || {};
    return names[lang] || names.en || photo.place;
  }

  function photoAlt(photo, lang) {
    var alt = photo.alt || {};
    return alt[lang] || alt.en || placeName(photo, lang);
  }

  function buildGallery() {
    if (!galleryEl) { return; }
    var fragment = document.createDocumentFragment();
    photos.forEach(function (photo, index) {
      var figure = document.createElement('figure');
      figure.className = 'photo';

      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'photo-btn';
      button.setAttribute('data-index', String(index));

      var img = document.createElement('img');
      img.src = photo.thumb;
      img.width = photo.w;
      img.height = photo.h;
      img.loading = 'lazy';
      img.decoding = 'async';
      button.appendChild(img);

      var caption = document.createElement('figcaption');
      var place = document.createElement('span');
      place.className = 'photo-place';
      var year = document.createElement('span');
      year.className = 'photo-year';
      year.textContent = photo.year;
      caption.appendChild(place);
      caption.appendChild(year);

      figure.appendChild(button);
      figure.appendChild(caption);
      fragment.appendChild(figure);
    });
    galleryEl.appendChild(fragment);

    galleryEl.addEventListener('click', function (event) {
      var button = event.target.closest('.photo-btn');
      if (button) { openLightbox(Number(button.getAttribute('data-index'))); }
    });
  }

  function renderGalleryText() {
    if (!galleryEl) { return; }
    toArray(galleryEl.querySelectorAll('.photo')).forEach(function (figure, index) {
      var photo = photos[index];
      figure.querySelector('.photo-place').textContent = placeName(photo, currentLang);
      figure.querySelector('img').alt = photoAlt(photo, currentLang);
      figure.querySelector('.photo-btn').title = t('photo_open');
    });
  }

  function showPhoto(index) {
    if (!photos.length) { return; }
    lightboxIndex = (index + photos.length) % photos.length;
    var photo = photos[lightboxIndex];
    var wanted = lightboxIndex;

    // Show the small image at once, then swap in the large one.
    lightboxImg.src = photo.thumb;
    lightboxImg.alt = photoAlt(photo, currentLang);
    var full = new Image();
    full.onload = function () {
      if (lightboxIndex === wanted) { lightboxImg.src = photo.full; }
    };
    full.src = photo.full;

    lightboxPlace.textContent = placeName(photo, currentLang) + ', ' + photo.year;
    lightboxCount.textContent = (lightboxIndex + 1) + ' / ' + photos.length;

    [1, -1].forEach(function (step) {
      var next = photos[(lightboxIndex + step + photos.length) % photos.length];
      new Image().src = next.full;
    });
  }

  function openLightbox(index) {
    if (!lightbox) { return; }
    lastFocus = document.activeElement;
    showPhoto(index);
    if (typeof lightbox.showModal === 'function') {
      lightbox.showModal();
    } else {
      lightbox.setAttribute('open', '');
    }
  }

  function closeLightbox() {
    if (!lightbox) { return; }
    if (typeof lightbox.close === 'function') {
      lightbox.close();
    } else {
      lightbox.removeAttribute('open');
      if (lastFocus) { lastFocus.focus(); }
    }
  }

  function bindLightbox() {
    if (!lightbox) { return; }
    lightbox.querySelector('.lightbox-close').addEventListener('click', closeLightbox);
    lightbox.querySelector('.lightbox-prev').addEventListener('click', function () { showPhoto(lightboxIndex - 1); });
    lightbox.querySelector('.lightbox-next').addEventListener('click', function () { showPhoto(lightboxIndex + 1); });

    lightbox.addEventListener('close', function () {
      if (lastFocus) { lastFocus.focus(); }
    });

    lightbox.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowRight') { event.preventDefault(); showPhoto(lightboxIndex + 1); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); showPhoto(lightboxIndex - 1); }
    });

    // Click on the dark area around the photo closes the viewer.
    lightbox.addEventListener('click', function (event) {
      if (event.target === lightbox || event.target.classList.contains('lightbox-stage')) { closeLightbox(); }
    });

    // Swipe left / right on touch screens.
    var startX = null;
    lightbox.addEventListener('pointerdown', function (event) { startX = event.clientX; });
    lightbox.addEventListener('pointerup', function (event) {
      if (startX === null) { return; }
      var dx = event.clientX - startX;
      startX = null;
      if (Math.abs(dx) > 50 && event.pointerType !== 'mouse') {
        showPhoto(lightboxIndex + (dx < 0 ? 1 : -1));
      }
    });
  }

  /* ---- Section highlighting --------------------------------------------- */

  function bindScrollSpy() {
    var links = toArray(nav.querySelectorAll('a[href^="#"]'));
    var sections = links.map(function (link) {
      return document.querySelector(link.getAttribute('href'));
    }).filter(Boolean);
    if (!('IntersectionObserver' in window) || !sections.length) { return; }

    var visible = {};
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { visible[entry.target.id] = entry.isIntersecting; });
      var active = null;
      sections.forEach(function (section) {
        if (!active && visible[section.id]) { active = section.id; }
      });
      links.forEach(function (link) {
        if (active && link.getAttribute('href') === '#' + active) {
          link.setAttribute('aria-current', 'true');
        } else {
          link.removeAttribute('aria-current');
        }
      });
    }, { rootMargin: '-40% 0px -55% 0px' });

    sections.forEach(function (section) { observer.observe(section); });
  }

  /* ---- Start ------------------------------------------------------------- */

  buildGallery();
  bindLightbox();
  setTheme(getTheme(), false);
  applyLanguage(initialLang(), { persist: false, syncUrl: false });
  bindScrollSpy();

  langButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      applyLanguage(button.getAttribute('data-lang'), { persist: true, syncUrl: true });
    });
  });

  if (themeButton) {
    themeButton.addEventListener('click', function () {
      setTheme(getTheme() === 'dark' ? 'light' : 'dark', true);
    });
  }

  var darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  var followSystem = function (event) {
    if (!store.get(THEME_KEY)) { setTheme(event.matches ? 'dark' : 'light', false); }
  };
  if (darkQuery.addEventListener) {
    darkQuery.addEventListener('change', followSystem);
  } else if (darkQuery.addListener) {
    darkQuery.addListener(followSystem);
  }

  if (menuButton && nav) {
    menuButton.addEventListener('click', function () { setMenu(!isMenuOpen()); });
    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) { setMenu(false); }
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && isMenuOpen()) {
        setMenu(false);
        menuButton.focus();
      }
    });
    document.addEventListener('click', function (event) {
      if (isMenuOpen() && !header.contains(event.target)) { setMenu(false); }
    });
    var desktop = window.matchMedia('(min-width: 1120px)');
    var closeOnDesktop = function (event) { if (event.matches) { setMenu(false); } };
    if (desktop.addEventListener) { desktop.addEventListener('change', closeOnDesktop); }
  }

  var onScroll = function () {
    header.classList.toggle('is-scrolled', window.scrollY > 8);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();
