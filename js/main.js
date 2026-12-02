/* ============================================================
   AUTO IMPORT — mise en scène (GSAP + ScrollTrigger + Lenis)
   Règles : on n'anime que transform / opacity ; courbes douces ;
   version allégée si prefers-reduced-motion ; mobile simplifié.
   ============================================================ */
(function () {
  'use strict';

  var C = window.AI_CONFIG || {};
  var html = document.documentElement;
  var body = document.body;
  var NS = 'http://www.w3.org/2000/svg';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]static(=|&|$)/.test(location.search);
  var hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  var motion = !reduce && hasGSAP;
  var fine = window.matchMedia('(hover:hover) and (pointer:fine)').matches;
  var lenis = null;
  var menuOpen = false;

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* ===================================================================
     1. CONSTRUCTIONS STATIQUES (toujours exécutées)
     =================================================================== */

  /* --- Cercle de 12 étoiles : le fil rouge --- */
  function buildRing(svg) {
    var s = +(svg.getAttribute('data-ring-s') || 18);
    var r = +(svg.getAttribute('data-ring-r') || 80);
    var g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'ring__g');
    for (var i = 0; i < 12; i++) {
      var a = i * 30;
      var gg = document.createElementNS(NS, 'g');
      gg.setAttribute('transform', 'rotate(' + a + ') translate(0 ' + (-r) + ') rotate(' + (-a) + ')');
      var u = document.createElementNS(NS, 'use');
      u.setAttribute('href', '#star');
      u.setAttribute('class', 'st');
      u.setAttribute('x', -s / 2); u.setAttribute('y', -s / 2);
      u.setAttribute('width', s); u.setAttribute('height', s);
      gg.appendChild(u); g.appendChild(gg);
    }
    svg.appendChild(g);
  }
  $$('[data-ring]').forEach(buildRing);

  /* --- Arc de 5 étoiles de l'enseigne --- */
  (function () {
    var g = $('.brand__stars'); if (!g) return;
    [-44, -22, 0, 22, 44].forEach(function (a) {
      var rad = a * Math.PI / 180;
      var x = 60 + 46 * Math.sin(rad), y = 50 - 46 * Math.cos(rad);
      var u = document.createElementNS(NS, 'use');
      u.setAttribute('href', '#star');
      u.setAttribute('x', -5.5); u.setAttribute('y', -5.5);
      u.setAttribute('width', 11); u.setAttribute('height', 11);
      u.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + a + ')');
      g.appendChild(u);
    });
  })();

  /* --- Étoiles de notation --- */
  $$('.stars[data-rate]').forEach(function (el) {
    var rate = +el.getAttribute('data-rate');
    el.style.setProperty('--p', (rate / 5 * 100) + '%');
    var uses = '';
    for (var i = 0; i < 5; i++) uses += '<use href="#star" x="' + (i * 20 + 1) + '" y="1" width="18" height="18"/>';
    el.innerHTML = '<svg class="stars__bg" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">' + uses + '</svg>' +
                   '<svg class="stars__fg" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">' + uses + '</svg>';
  });

  /* --- Badge rond « neufs · occasions · utilitaires » --- */
  (function () {
    var host = $('.garage__photo'); if (!host || $('.badge-round', host)) return;
    var b = document.createElement('span');
    b.className = 'badge-round'; b.setAttribute('aria-hidden', 'true');
    b.innerHTML = '<svg viewBox="0 0 200 200"><defs><path id="circ" d="M100,100 m-74,0 a74,74 0 1,1 148,0 a74,74 0 1,1 -148,0"/></defs><text><textPath href="#circ" textLength="456" lengthAdjust="spacing">Neufs • Occasions • Utilitaires • </textPath></text></svg>' +
      '<svg class="mid"><use href="#star"/></svg>';
    host.appendChild(b);
  })();

  /* --- Horaires, statut ouvert / fermé (heure de Paris) --- */
  function parisNow() {
    var f = new Intl.DateTimeFormat('en-US', { timeZone: C.tz || 'Europe/Paris', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
    var o = {}; f.formatToParts(new Date()).forEach(function (p) { o[p.type] = p.value; });
    var map = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    var h = +o.hour; if (h === 24) h = 0;
    return { day: map[o.weekday], min: h * 60 + (+o.minute) };
  }
  function toMin(t) { var p = t.split(':'); return +p[0] * 60 + +p[1]; }
  function fmtH(m) { var h = Math.floor(m / 60), mm = m % 60; return h + ' h' + (mm ? ' ' + pad2(mm) : ''); }
  var DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  function updateStatus() {
    if (!C.hours) return;
    var now = parisNow();
    var today = C.hours[now.day] || [];
    var text = '', open = false;
    for (var i = 0; i < today.length; i++) {
      var s = toMin(today[i][0]), e = toMin(today[i][1]);
      if (now.min >= s && now.min < e) { open = true; text = 'Ouvert · jusqu’à ' + fmtH(e); break; }
      if (now.min < s) { text = 'Fermé · ouvre à ' + fmtH(s); break; }
    }
    if (!open && !text) {
      for (var k = 1; k <= 7; k++) {
        var d = (now.day + k) % 7, rng = C.hours[d] || [];
        if (rng.length) { text = 'Fermé · ouvre ' + (k === 1 ? 'demain' : DAYS[d]) + ' à ' + fmtH(toMin(rng[0][0])); break; }
      }
    }
    $$('[data-status-text]').forEach(function (el) { el.textContent = text; });
    $$('[data-status-dot]').forEach(function (el) { el.classList.toggle('is-open', open); el.classList.toggle('is-closed', !open); });
    $$('[data-hours] tr').forEach(function (tr) { tr.classList.toggle('is-today', +tr.getAttribute('data-d') === now.day); });
  }
  updateStatus();
  setInterval(updateStatus, 60000);

  /* --- Défilement générique : barre de progression + navigation --- */
  var nav = $('#nav'), progress = $('.progress i'), mcta = $('.mobile-cta');
  var lastY = 0, ticking = false;
  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (progress) progress.style.transform = 'scaleX(' + Math.min(1, y / max).toFixed(4) + ')';
    nav.classList.toggle('nav--solid', y > 60);
    if (!menuOpen) {
      if (y > 420 && y > lastY + 4) nav.classList.add('nav--hide');
      else if (y < lastY - 4 || y < 200) nav.classList.remove('nav--hide');
    }
    lastY = y; ticking = false;
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* --- Défilement vers une ancre (Lenis si dispo) --- */
  function scrollToY(y) {
    if (lenis) lenis.scrollTo(y, { duration: 1.2 });
    else window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
  }
  function scrollToEl(t) {
    if (lenis) lenis.scrollTo(t, { offset: 0, duration: 1.6 });
    else t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }
  window.AI = { scrollToY: scrollToY, scrollToEl: scrollToEl, get lenis() { return lenis; } };

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href');
    if (!id || id.length < 2) return;
    var t = document.querySelector(id);
    if (!t) return;
    e.preventDefault();
    var pick = a.getAttribute('data-pick');
    if (pick && window.AIBooking) window.AIBooking.pick(pick);
    if (menuOpen) closeMenu(true);
    scrollToEl(t);
    try { history.replaceState(null, '', id); } catch (err) {}
    if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
    t.focus({ preventScroll: true });
  });

  /* --- Menu mobile (CSS + classes) --- */
  var burger = $('#burger'), menu = $('#menu');
  function openMenu() {
    menuOpen = true; menu.classList.add('is-open'); menu.setAttribute('aria-hidden', 'false');
    burger.setAttribute('aria-expanded', 'true'); burger.setAttribute('aria-label', 'Fermer le menu');
    nav.classList.remove('nav--hide'); if (lenis) lenis.stop(); else body.style.overflow = 'hidden';
  }
  function closeMenu(keepScroll) {
    menuOpen = false; menu.classList.remove('is-open'); menu.setAttribute('aria-hidden', 'true');
    burger.setAttribute('aria-expanded', 'false'); burger.setAttribute('aria-label', 'Ouvrir le menu');
    if (lenis) lenis.start(); else body.style.overflow = '';
  }
  burger.addEventListener('click', function () { menuOpen ? closeMenu() : openMenu(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menuOpen) { closeMenu(); burger.focus(); } });
  window.addEventListener('resize', function () { if (menuOpen && window.innerWidth > 1080) closeMenu(); });

  /* --- Vidéo d'ouverture (bureau, connexion non limitée) --- */
  function initVideo() {
    var v = $('.hero__video'); if (!v) return;
    var saveData = navigator.connection && navigator.connection.saveData;
    if (reduce || saveData || window.innerWidth < 768) return;
    v.src = v.getAttribute('data-src'); v.preload = 'auto';
    var tryPlay = function () {
      var p = v.play();
      if (p && p.then) p.then(function () { v.classList.add('is-playing'); }).catch(function () {});
    };
    v.addEventListener('canplay', tryPlay, { once: true });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        en.forEach(function (x) { if (!v.classList.contains('is-playing')) return; if (x.isIntersecting) v.play().catch(function () {}); else v.pause(); });
      }, { threshold: 0.05 }).observe(v);
    }
  }
  initVideo();

  /* --- Carte : le glissement de la page reste fluide tant qu'on n'a pas cliqué dessus --- */
  (function () {
    var f = $('.map__frame'); if (!f) return;
    f.addEventListener('click', function () { f.classList.add('is-active'); });
    f.addEventListener('mouseleave', function () { f.classList.remove('is-active'); });
  })();

  /* --- Barre mobile : masquée sur la réservation et le pied de page --- */
  if (mcta && 'IntersectionObserver' in window) {
    var hide = 0;
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (x) { hide += x.isIntersecting ? 1 : -1; });
      mcta.classList.toggle('is-hidden', hide > 0);
    }, { threshold: 0.12 });
    [$('#reserver'), $('.footer')].forEach(function (el) { if (el) io.observe(el); });
  }

  /* --- Avis : rail, boutons, glisser, lecture automatique --- */
  (function () {
    var rail = $('[data-rail]'); if (!rail) return;
    var bar = $('[data-rail-bar]');
    var stopAuto = false, timer = null, paused = false, visible = false;
    function step(dir) {
      var t = rail.firstElementChild; if (!t) return;
      var gap = parseFloat(getComputedStyle(rail).columnGap) || 24;
      rail.scrollBy({ left: dir * (t.getBoundingClientRect().width + gap), behavior: reduce ? 'auto' : 'smooth' });
    }
    function update() {
      var max = rail.scrollWidth - rail.clientWidth;
      var p = max > 0 ? rail.scrollLeft / max : 1;
      bar.style.transform = 'scaleX(' + (0.08 + 0.92 * p).toFixed(3) + ')';
    }
    rail.addEventListener('scroll', update, { passive: true }); update();
    $('[data-rail-prev]').addEventListener('click', function () { stopAuto = true; step(-1); });
    $('[data-rail-next]').addEventListener('click', function () { stopAuto = true; step(1); });
    var down = false, sx = 0, sl = 0;
    rail.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') return; down = true; sx = e.clientX; sl = rail.scrollLeft; stopAuto = true; });
    window.addEventListener('pointermove', function (e) { if (!down) return; var dx = e.clientX - sx; if (Math.abs(dx) > 4) rail.classList.add('is-drag'); rail.scrollLeft = sl - dx; });
    window.addEventListener('pointerup', function () { if (!down) return; down = false; rail.classList.remove('is-drag'); });
    rail.addEventListener('keydown', function () { stopAuto = true; });
    ['pointerenter', 'focusin'].forEach(function (ev) { rail.addEventListener(ev, function () { paused = true; }); });
    ['pointerleave', 'focusout'].forEach(function (ev) { rail.addEventListener(ev, function () { paused = false; }); });
    if (!reduce && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }, { threshold: 0.4 }).observe(rail);
      timer = setInterval(function () {
        if (stopAuto || paused || !visible || down) return;
        var max = rail.scrollWidth - rail.clientWidth;
        if (rail.scrollLeft >= max - 6) rail.scrollTo({ left: 0, behavior: 'smooth' }); else step(1);
      }, 5200);
    }
  })();

  /* --- Lightbox de la galerie --- */
  (function () {
    var box = $('#lightbox'); if (!box) return;
    var img = $('img', box), btns = $$('.g-item button[data-full]'), idx = 0, lastFocus = null;
    function show(i) {
      idx = (i + btns.length) % btns.length;
      var b = btns[idx];
      img.src = b.getAttribute('data-full');
      img.alt = ($('img', b) || {}).alt || '';
    }
    function open(i) {
      lastFocus = document.activeElement; show(i); box.hidden = false;
      if (lenis) lenis.stop(); else body.style.overflow = 'hidden';
      $('.lightbox__close', box).focus();
    }
    function close() {
      box.hidden = true; if (lenis) lenis.start(); else body.style.overflow = '';
      if (lastFocus) lastFocus.focus();
    }
    btns.forEach(function (b, i) { b.addEventListener('click', function () { open(i); }); });
    $('.lightbox__close', box).addEventListener('click', close);
    $('.lightbox__nav--prev', box).addEventListener('click', function () { show(idx - 1); });
    $('.lightbox__nav--next', box).addEventListener('click', function () { show(idx + 1); });
    box.addEventListener('click', function (e) { if (e.target === box) close(); });
    document.addEventListener('keydown', function (e) {
      if (box.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(idx - 1);
      if (e.key === 'ArrowRight') show(idx + 1);
      if (e.key === 'Tab') {
        var f = $$('button', box), first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  })();

  /* --- FAQ : ouverture animée --- */
  $$('.faq details').forEach(function (d) {
    var sum = $('summary', d), p = $('p', d);
    var wrap = document.createElement('div'); wrap.className = 'body';
    d.insertBefore(wrap, p); wrap.appendChild(p);
    if (!motion) return;
    sum.addEventListener('click', function (e) {
      e.preventDefault();
      if (d.open) {
        gsap.to(wrap, { height: 0, duration: .5, ease: 'power3.inOut', onComplete: function () { d.removeAttribute('open'); ScrollTrigger.refresh(); } });
      } else {
        d.setAttribute('open', '');
        gsap.fromTo(wrap, { height: 0 }, { height: 'auto', duration: .6, ease: 'power3.out', onComplete: function () { ScrollTrigger.refresh(); } });
      }
    });
  });

  /* --- Découpe de texte (titres mot par mot, masque qui monte) --- */
  function splitWords(el, cls) {
    var out = [];
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            if (cls === 'rw') {
              var w = document.createElement('span'); w.className = 'rw'; w.textContent = part; frag.appendChild(w); out.push(w);
            } else {
              var o = document.createElement('span'); o.className = 'sw';
              var i = document.createElement('span'); i.className = 'swi'; i.textContent = part;
              o.appendChild(i); frag.appendChild(o); out.push(i);
            }
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') { walk(n); }
      });
    })(el);
    return out;
  }
  function splitChars(el, cls) {
    var txt = el.textContent; el.textContent = '';
    var out = [];
    txt.split('').forEach(function (c) {
      var s = document.createElement('span'); s.className = cls || 'ch'; s.textContent = c; el.appendChild(s); out.push(s);
    });
    return out;
  }

  /* ===================================================================
     2. MOUVEMENT
     =================================================================== */
  var loader = $('#loader');

  if (!motion) {
    if (loader) loader.remove();
    body.classList.remove('is-loading');
    html.classList.remove('anim');
    /* Sans animation : le texte « mot à mot » reste lisible, le pied de page n'est pas découpé. */
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  /* --- Défilement fluide (inertie douce) --- */
  lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.95, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
  gsap.ticker.lagSmoothing(0);
  lenis.stop();

  /* --- États initiaux de l'entrée (cachés derrière le rideau) --- */
  var heroWords = $$('.hero__title .w');
  gsap.set(heroWords, { yPercent: 118 });
  gsap.set('[data-hero-in]', { opacity: 0, y: 34 });
  gsap.set('.scroll-cue', { opacity: 0 });
  gsap.set('.ring--hero', { opacity: 0, scale: .72 });
  gsap.set('.hero__poster', { scale: 1.16 });
  gsap.set('.hero__video', { scale: 1.16 });

  function heroIntro() {
    var tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    tl.to('.hero__poster,.hero__video', { scale: 1.04, duration: 3, ease: 'power3.out' }, 0)
      .to('.ring--hero', { opacity: .95, scale: 1, duration: 2.2 }, 0)
      .to(heroWords, { yPercent: 0, duration: 1.4, stagger: .13 }, .1)
      .to('[data-hero-in]', { opacity: 1, y: 0, duration: 1.1, stagger: .12, ease: 'power3.out' }, .55)
      .to('.scroll-cue', { opacity: 1, duration: 1 }, 1.3);
    return tl;
  }

  /* --- Loader : cercle d'étoiles + compteur kilométrique + rideau de garage --- */
  function runLoader() {
    return new Promise(function (resolve) {
      if (!loader) { resolve(); return; }
      var stars = $$('.ring--loader .st', loader);
      var plateStars = $$('.loader__plate .st', loader);
      var odo = $('[data-odo]', loader);
      var slats = $$('.slat', loader);
      var inner = $('.loader__inner', loader);
      var plate = $('.loader__plate', loader);
      var counter = { v: 0 };
      gsap.set(stars, { opacity: 0, scale: 0 });
      gsap.set(plate, { opacity: 0, y: 24, scale: .92 });
      gsap.set($('.loader__odo', loader), { opacity: 0 });

      var started = false;
      var tl = gsap.timeline({
        onComplete: function () { loader.remove(); body.classList.remove('is-loading'); lenis.start(); resolve(); }
      });
      tl.to(plate, { opacity: 1, y: 0, scale: 1, duration: .8, ease: 'power3.out' }, .15)
        .to(stars, { opacity: 1, scale: 1, duration: .55, ease: 'back.out(2.4)', stagger: { each: .085, from: 0 } }, .25)
        .to($('.loader__odo', loader), { opacity: 1, duration: .5 }, .4)
        .to(counter, { v: 100, duration: 1.7, ease: 'power2.inOut', onUpdate: function () { odo.textContent = ('00' + Math.round(counter.v)).slice(-3); } }, .35)
        .to('.ring--loader', { rotation: 90, duration: 2.2, ease: 'power2.inOut', transformOrigin: '50% 50%' }, .3)
        .to(inner, { scale: 1.12, opacity: 0, duration: .55, ease: 'power3.in' }, 2.15)
        .add(function () { if (started) return; started = true; heroIntro(); }, 2.55)
        .to(slats, { y: function () { return -window.innerHeight * 1.08; }, duration: 1.15, ease: 'power4.inOut', stagger: { each: .075, from: 'start' } }, 2.5);
    });
  }

  /* ===================================================================
     3. ANIMATIONS AU DÉFILEMENT
     =================================================================== */
  function initScroll() {

    /* --- Hero : parallax multicouche --- */
    gsap.to('[data-hero-media]', { yPercent: 14, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero__inner', { yPercent: -14, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: '78% top', scrub: true } });
    gsap.to('.ring--hero', { yPercent: -22, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero__badges', { yPercent: -60, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: '20% top', end: '70% top', scrub: true } });
    gsap.to('.road-line i', { x: -216, duration: 1.1, ease: 'none', repeat: -1 });

    /* --- Marquee : vitesse et sens liés au défilement --- */
    var tweens = [];
    $$('[data-marquee] .marquee__track').forEach(function (track) {
      var dir = +track.getAttribute('data-dir') || -1;
      var base = track.innerHTML; track.innerHTML = base + base + base;
      var tw = dir < 0
        ? gsap.to(track, { xPercent: -100 / 3, duration: 36, ease: 'none', repeat: -1 })
        : gsap.fromTo(track, { xPercent: -100 / 3 }, { xPercent: 0, duration: 44, ease: 'none', repeat: -1 });
      tw.totalTime(tw.duration() * 400);
      tweens.push(tw);
    });
    var boost = 0;
    ScrollTrigger.create({ start: 0, end: 'max', onUpdate: function (self) { boost = gsap.utils.clamp(-7, 7, self.getVelocity() / 260); } });
    gsap.ticker.add(function () {
      boost *= 0.93;
      tweens.forEach(function (tw) { tw.timeScale(1 + boost); });
    });

    /* --- Apparitions génériques --- */
    gsap.set('[data-fade]', { opacity: 0, y: 44 });
    $$('[data-fade]').forEach(function (el) {
      ScrollTrigger.create({
        trigger: el, start: 'top 92%', once: true,
        onEnter: function () { gsap.to(el, { opacity: 1, y: 0, duration: .7, ease: 'power3.out', delay: (+el.getAttribute('data-delay') || 0), clearProps: 'transform' }); }
      });
    });

    /* --- Titres : mot par mot, masque qui monte --- */
    $$('[data-split]').forEach(function (el) {
      var words = splitWords(el, 'sw');
      gsap.set(words, { yPercent: 112 });
      ScrollTrigger.create({
        trigger: el, start: 'top 88%', once: true,
        onEnter: function () { gsap.to(words, { yPercent: 0, duration: .8, ease: 'expo.out', stagger: .045 }); }
      });
    });

    /* --- Paragraphe qui se « révèle » mot à mot --- */
    $$('[data-words]').forEach(function (el) {
      var words = splitWords(el, 'rw');
      ScrollTrigger.create({
        trigger: el, start: 'top 88%', once: true,
        onEnter: function () { gsap.to(words, { opacity: 1, duration: .45, ease: 'power2.out', stagger: .012 }); }
      });
    });

    /* --- Garage : photo à masque circulaire + parallax interne --- */
    $$('[data-circle-reveal]').forEach(function (el) {
      var img = $('img', el);
      gsap.set(el, { clipPath: 'circle(0% at 50% 62%)' });
      ScrollTrigger.create({
        trigger: el, start: 'top 82%', once: true,
        onEnter: function () {
          gsap.to(el, { clipPath: 'circle(150% at 50% 62%)', duration: 1.8, ease: 'power3.inOut', clearProps: 'clipPath' });
          gsap.fromTo(img, { scale: 1.35 }, { scale: 1, duration: 2.2, ease: 'power3.out' });
        }
      });
    });
    $$('[data-parallax-img]').forEach(function (img) {
      gsap.fromTo(img, { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    gsap.from('.sticker--quote', { y: 60, rotation: 8, opacity: 0, duration: 1.2, ease: 'back.out(1.6)', scrollTrigger: { trigger: '.garage__photo', start: 'top 55%', once: true } });
    gsap.from('.badge-round', { scale: 0, rotation: -90, duration: 1.2, ease: 'back.out(1.8)', scrollTrigger: { trigger: '.garage__photo', start: 'top 60%', once: true } });

    /* ---------------------------------------------------------------
       BUREAU (≥ 900 px) : sections épinglées
       --------------------------------------------------------------- */
    var mm = gsap.matchMedia();
    mm.add('(min-width: 900px)', function () {
      html.classList.add('anim');

      /* Services : défilement horizontal piloté par le défilement vertical */
      var pin = $('.services__pin'), track = $('[data-track]');
      var cards = $$('.card'), label = $('[data-count-label]'), barI = $('.services__progress .bar i');
      var dist = function () { return Math.max(0, track.scrollWidth - window.innerWidth); };
      var hz = gsap.to(track, {
        x: function () { return -dist(); }, ease: 'none',
        scrollTrigger: {
          trigger: pin, start: 'top top', end: function () { return '+=' + dist(); },
          pin: true, scrub: .5, invalidateOnRefresh: true, anticipatePin: 1,
          onUpdate: function (self) {
            barI.style.transform = 'scaleX(' + self.progress.toFixed(4) + ')';
            var n = Math.min(cards.length, Math.max(1, Math.round(self.progress * (cards.length - 1)) + 1));
            label.textContent = pad2(n) + ' / ' + pad2(cards.length);
          }
        }
      });
      cards.forEach(function (card) {
        gsap.fromTo(card, { opacity: .25, scale: .9, y: 40 }, {
          opacity: 1, scale: 1, y: 0, ease: 'none',
          scrollTrigger: { trigger: card, containerAnimation: hz, start: 'left 98%', end: 'left 62%', scrub: true }
        });
      });

      /* Méthode : la voiture roule, le jour tombe, les étapes se succèdent */
      var steps = $$('.step'), imgs = $$('.frame__img'), posts = $$('[data-post]');
      var car = $('[data-car]'), wheels = $$('.wheel__spin'), road = $('.story__road');
      var N = steps.length;
      var carRange = function () {
        var left = parseFloat(getComputedStyle(car).left) || 0;
        return Math.max(0, road.clientWidth - car.getBoundingClientRect().width - left * 2);
      };
      var postX = [];
      var calcPosts = function () {
        postX = posts.map(function (p) { return p.offsetLeft; });
      };
      gsap.set($('.story__frame'), { yPercent: -50 });
      gsap.set(steps, { yPercent: -50, autoAlpha: 0, y: 40 }); gsap.set(steps[0], { autoAlpha: 1, y: 0 });
      gsap.set(imgs, { autoAlpha: 0 }); gsap.set(imgs[0], { autoAlpha: 1 });
      var st = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: '.story__pin', start: 'top top', end: function () { return '+=' + Math.round(window.innerHeight * N * .95); },
          pin: true, scrub: .6, anticipatePin: 1, invalidateOnRefresh: true,
          onRefresh: calcPosts,
          onUpdate: function (self) {
            $('.story__progress i').style.transform = 'scaleX(' + self.progress.toFixed(4) + ')';
            var cx = gsap.getProperty(car, 'x') + (parseFloat(getComputedStyle(car).left) || 0) + car.getBoundingClientRect().width * .8;
            posts.forEach(function (p, i) { p.classList.toggle('is-passed', cx >= (postX[i] || 0)); });
          }
        }
      });
      st.fromTo(car, { x: 0 }, { x: function () { return carRange(); }, duration: N }, 0)
        .to(wheels, { rotation: 360 * N * 1.8, duration: N, transformOrigin: '50% 50%' }, 0)
        .to('.story__dusk', { opacity: 0, duration: N * .9 }, 0)
        .fromTo('.story__sun', { y: 0, opacity: 1 }, { y: function () { return window.innerHeight * .46; }, opacity: .1, duration: N * .9 }, 0)
        .to('.hills--far', { xPercent: -9, duration: N }, 0)
        .to('.hills--near', { xPercent: -24, duration: N }, 0)
        .to('.road__dashes', { x: function () { return -window.innerWidth * .6; }, duration: N }, 0)
        .to('.car__beam', { opacity: 1, duration: .8 }, N * .5)
        .to('.ring--story', { rotation: 120, transformOrigin: '50% 50%', duration: N }, 0);
      steps.forEach(function (s, i) {
        if (i > 0) {
          st.fromTo(s, { autoAlpha: 0, y: 46 }, { autoAlpha: 1, y: 0, duration: .34, ease: 'power2.out' }, i + .04);
          st.fromTo(imgs[i], { autoAlpha: 1, xPercent: 100 }, { xPercent: 0, duration: .46, ease: 'power3.out', immediateRender: false }, i - .02);
          st.to(imgs[i - 1], { xPercent: -22, duration: .46, ease: 'power3.out' }, i - .02);
        }
        if (i < N - 1) st.to(s, { autoAlpha: 0, y: -46, duration: .28, ease: 'power2.in' }, i + .68);
      });

      /* Galerie : colonnes à vitesses différentes */
      $$('.gcol').forEach(function (col) {
        gsap.to(col, { y: +col.getAttribute('data-speed') || 0, ease: 'none', scrollTrigger: { trigger: '.gallery__cols', start: 'top bottom', end: 'bottom top', scrub: .6 } });
      });

      return function () { html.classList.remove('anim'); };
    });

    /* --- Mobile : simples apparitions --- */
    mm.add('(max-width: 899px)', function () {
      $$('.card, .step').forEach(function (el) {
        gsap.from(el, { opacity: 0, y: 50, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
      });
    });

    /* --- Chiffres clés : compteurs --- */
    $$('[data-count]').forEach(function (el) {
      var target = parseFloat(el.getAttribute('data-count')), dec = +(el.getAttribute('data-dec') || 0);
      var o = { v: 0 };
      el.textContent = (0).toLocaleString('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
      ScrollTrigger.create({
        trigger: el, start: 'top 88%', once: true,
        onEnter: function () {
          gsap.to(o, { v: target, duration: 1.6, ease: 'power2.out', onUpdate: function () { el.textContent = o.v.toLocaleString('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec }); } });
        }
      });
    });

    /* --- Galerie : rideau qui se lève + zoom --- */
    $$('.g-item').forEach(function (it) {
      var btn = $('button', it), img = $('img', it);
      var cur = document.createElement('i'); cur.className = 'curtain'; btn.appendChild(cur);
      ScrollTrigger.create({
        trigger: it, start: 'top 90%', once: true,
        onEnter: function () {
          gsap.to(cur, { scaleY: 0, transformOrigin: '50% 100%', duration: 1.1, ease: 'power4.inOut', onComplete: function () { cur.remove(); } });
          gsap.fromTo(img, { scale: 1.3 }, { scale: 1, duration: 1.6, ease: 'power3.out', clearProps: 'transform' });
        }
      });
    });

    /* --- Avis : tickets qui arrivent --- */
    gsap.from('.ticket', { y: 70, opacity: 0, rotation: 3, duration: .8, ease: 'power3.out', stagger: .06, clearProps: 'transform,opacity', scrollTrigger: { trigger: '.rail', start: 'top 88%', once: true } });

    /* --- Appel : numéro chiffre par chiffre --- */
    $$('.tel__g').forEach(function (g) {
      var chars = splitChars(g, 'tch');
      chars.forEach(function (c) { c.style.display = 'inline-block'; });
      gsap.set(chars, { yPercent: 115 });
      ScrollTrigger.create({
        trigger: g, start: 'top 90%', once: true,
        onEnter: function () { gsap.to(chars, { yPercent: 0, duration: .9, ease: 'expo.out', stagger: .05 }); }
      });
    });
    gsap.fromTo('.callout__lines i', { x: -80 }, { x: 80, ease: 'none', stagger: .15, scrollTrigger: { trigger: '.callout', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.to('.ring--call', { rotation: 40, ease: 'none', scrollTrigger: { trigger: '.callout', start: 'top bottom', end: 'bottom top', scrub: true } });

    /* --- Pied de page : le nom géant se lève --- */
    $$('.footer__giant span').forEach(function (s) { splitChars(s, 'ch'); });
    gsap.set('.footer__giant .ch', { yPercent: 105 });
    ScrollTrigger.create({
      trigger: '.footer__giant', start: 'top 92%', once: true,
      onEnter: function () { gsap.to('.footer__giant .ch', { yPercent: 0, duration: 1.3, ease: 'expo.out', stagger: .045 }); }
    });

    /* --- Bannière statut + plaques : léger flottement --- */
    gsap.to('.badge-round', { y: -10, duration: 2.4, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  }

  /* ===================================================================
     4. MICRO-INTERACTIONS (souris uniquement)
     =================================================================== */
  function initPointer() {
    if (!fine) return;
    /* Boutons magnétiques */
    $$('.magnetic').forEach(function (btn) {
      var xt = gsap.quickTo(btn, 'x', { duration: .7, ease: 'elastic.out(1,.55)' });
      var yt = gsap.quickTo(btn, 'y', { duration: .7, ease: 'elastic.out(1,.55)' });
      btn.addEventListener('pointermove', function (e) {
        var r = btn.getBoundingClientRect();
        xt((e.clientX - (r.left + r.width / 2)) * .32);
        yt((e.clientY - (r.top + r.height / 2)) * .42);
      });
      btn.addEventListener('pointerleave', function () { xt(0); yt(0); });
    });
    /* Cartes : inclinaison 3D + reflet qui suit la souris */
    $$('[data-tilt], .g-item').forEach(function (el) {
      gsap.set(el, { transformPerspective: 900 });
      var rx = gsap.quickTo(el, 'rotationX', { duration: .6, ease: 'power3.out' });
      var ry = gsap.quickTo(el, 'rotationY', { duration: .6, ease: 'power3.out' });
      var amp = el.classList.contains('g-item') ? 8 : 12;
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        ry((px - .5) * amp); rx((.5 - py) * amp);
        el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      });
      el.addEventListener('pointerleave', function () { rx(0); ry(0); });
    });
  }

  /* ===================================================================
     5. DÉMARRAGE
     =================================================================== */
  function boot() {
    initPointer();
    runLoader();
    initScroll();
    var refresh = function () { ScrollTrigger.refresh(); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
    window.addEventListener('load', function () { setTimeout(refresh, 200); });
  }
  boot();
})();
