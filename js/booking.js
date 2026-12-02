/* ============================================================
   AUTO IMPORT — assistant de réservation (100 % statique)
   Il ne « réserve » pas par lui-même : il prépare la demande
   (e-mail / SMS pré-remplis, fichier agenda .ics) que le client envoie
   au garage. Aucun serveur, aucun abonnement.
   ============================================================ */
(function () {
  'use strict';
  var C = window.AI_CONFIG;
  var form = document.getElementById('wizard');
  if (!form || !C) return;

  var $ = function (s, r) { return (r || form).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || form).querySelectorAll(s)); };

  var SERVICES = {
    entretien: 'Entretien / révision',
    ct: 'Contrôle technique',
    pneus: 'Pneus',
    depannage: 'Dépannage / réparation',
    achat: 'Voir / essayer un véhicule',
    recherche: 'Recherche de véhicule sur mesure',
    autre: 'Autre demande'
  };

  var state = { service: '', date: '', time: '', asap: false };
  var step = 1;
  var icsUrl = null;

  var panes = $$('[data-pane]');
  var dots = $$('[data-dot]');
  var bar = $('[data-wbar]');
  var btnPrev = $('[data-prev]');
  var btnNext = $('[data-next]');
  var dayBox = $('[data-days]');
  var slotBox = $('[data-slots]');
  var slotLabel = $('[data-slots-label]');
  var asapBox = $('[name=asap]');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]static(=|&|$)/.test(location.search);

  /* ---------- Temps (heure de Paris) ---------- */
  function parisParts(d) {
    var f = new Intl.DateTimeFormat('en-CA', {
      timeZone: C.tz, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false
    });
    var o = {};
    f.formatToParts(d || new Date()).forEach(function (p) { o[p.type] = p.value; });
    var h = +o.hour; if (h === 24) h = 0;
    return { y: +o.year, m: +o.month, d: +o.day, h: h, min: +o.minute };
  }
  function toMin(t) { var p = t.split(':'); return +p[0] * 60 + +p[1]; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmtTime(t) {
    var p = t.split(':');
    return +p[0] + ' h' + (p[1] === '00' ? '' : ' ' + p[1]);
  }
  function longDate(iso) {
    var p = iso.split('-');
    var dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12));
    return dt.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  }

  function slotsFor(iso) {
    var p = iso.split('-');
    var dow = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12)).getUTCDay();
    var ranges = C.hours[dow] || [];
    var step_ = C.booking.slotMinutes;
    var out = [];
    var now = parisParts();
    var todayIso = now.y + '-' + pad(now.m) + '-' + pad(now.d);
    var minToday = now.h * 60 + now.min + C.booking.sameDayLeadHours * 60;
    ranges.forEach(function (r, idx) {
      var t = toMin(r[0]), end = toMin(r[1]);
      while (t + step_ <= end) {
        if (iso !== todayIso || t >= minToday) {
          out.push({ t: pad(Math.floor(t / 60)) + ':' + pad(t % 60), part: idx });
        }
        t += step_;
      }
    });
    return out;
  }

  /* ---------- Jours proposés ---------- */
  function buildDays() {
    var now = parisParts();
    var base = Date.UTC(now.y, now.m - 1, now.d, 12);
    var html = '';
    var count = 0;
    for (var i = 0; i < C.booking.daysAhead; i++) {
      var dt = new Date(base + i * 864e5);
      var iso = dt.toISOString().slice(0, 10);
      if (!slotsFor(iso).length) continue;
      var wd = dt.toLocaleDateString('fr-FR', { weekday: 'short', timeZone: 'UTC' });
      var mo = dt.toLocaleDateString('fr-FR', { month: 'short', timeZone: 'UTC' });
      var tag = i === 0 ? 'auj.' : (i === 1 ? 'demain' : wd);
      html += '<label class="day"><input type="radio" name="day" value="' + iso + '"><span><small>' + tag + '</small><b>' + dt.getUTCDate() + '</b><em>' + mo + '</em></span></label>';
      count++;
    }
    dayBox.innerHTML = html || '<p class="slots__label">Aucun créneau disponible : appelez-nous au ' + C.phone + '.</p>';
  }

  function buildSlots(iso) {
    var list = slotsFor(iso);
    var html = '';
    var lastPart = -1;
    list.forEach(function (s) {
      if (s.part !== lastPart) {
        html += '<p class="slots__sep">' + (s.part === 0 ? 'Matin' : 'Après-midi') + '</p>';
        lastPart = s.part;
      }
      html += '<label class="slot"><input type="radio" name="slot" value="' + s.t + '"><span>' + s.t.replace(':', 'h') + '</span></label>';
    });
    slotBox.innerHTML = html;
    slotLabel.textContent = list.length ? 'Choisissez une heure — ' + longDate(iso) : 'Plus de créneau ce jour-là.';
    state.time = '';
  }

  /* ---------- Étapes ---------- */
  function setErr(key, msg) {
    var el = $('[data-err="' + key + '"]');
    if (el) el.textContent = msg || '';
  }
  function digits(v) { return (v || '').replace(/\D/g, ''); }

  function validate(n) {
    if (n === 1) {
      if (!state.service) { setErr('service', 'Choisissez un motif pour continuer.'); return false; }
      setErr('service', ''); return true;
    }
    if (n === 2) {
      if (!state.asap && (!state.date || !state.time)) { setErr('when', 'Choisissez un jour et une heure — ou cochez « le plus tôt possible ».'); return false; }
      setErr('when', ''); return true;
    }
    if (n === 3) {
      var name = $('[name=name]'), phone = $('[name=phone]');
      var okName = name.value.trim().length >= 2;
      var okPhone = digits(phone.value).length >= 10;
      name.closest('.field').classList.toggle('is-bad', !okName);
      phone.closest('.field').classList.toggle('is-bad', !okPhone);
      if (!okName) { setErr('you', 'Indiquez votre nom.'); name.focus(); return false; }
      if (!okPhone) { setErr('you', 'Indiquez un numéro de téléphone valide (10 chiffres) pour que le garage vous rappelle.'); phone.focus(); return false; }
      setErr('you', ''); return true;
    }
    return true;
  }

  function adaptFields() {
    var s = state.service;
    var isSearch = (s === 'recherche' || s === 'achat');
    var vehicle = $('[name=vehicle]').closest('.field');
    var budget = $('[name=budget]').closest('.field');
    var wish = $('[name=wish]').closest('.field');
    vehicle.querySelector('span').textContent = isSearch
      ? 'Véhicule qui vous intéresse (modèle, annonce…)'
      : 'Véhicule (marque, modèle, immatriculation)';
    budget.hidden = !isSearch;
    wish.hidden = (s !== 'recherche');
  }

  function render(n, animate) {
    step = n;
    panes.forEach(function (p) { p.classList.toggle('is-current', +p.getAttribute('data-pane') === n); });
    dots.forEach(function (d, i) {
      d.classList.toggle('is-current', i + 1 === n);
      d.classList.toggle('is-done', i + 1 < n);
      if (i + 1 === n) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current');
    });
    var scale = n / 4;
    if (window.gsap && !reduce) { gsap.to(bar, { scaleX: scale, duration: .7, ease: 'power3.out' }); } else { bar.style.transform = 'scaleX(' + scale + ')'; }
    btnPrev.hidden = (n === 1);
    btnNext.hidden = (n === 4);
    var cur = $('[data-pane="' + n + '"]');
    if (animate && window.gsap && !reduce) {
      gsap.fromTo(cur, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: .6, ease: 'power3.out', clearProps: 'transform' });
    }
    if (n === 3) adaptFields();
    if (n === 4) buildSummary();
    if (animate) {
      var head = cur.querySelector('legend, .pane__h');
      if (head) { head.setAttribute('tabindex', '-1'); head.focus({ preventScroll: true }); }
      var top = form.getBoundingClientRect().top + window.scrollY - 110;
      if (window.AI && window.AI.scrollToY) window.AI.scrollToY(top); else window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
    }
  }

  function go(n) {
    if (n > step) { for (var i = step; i < n; i++) { if (!validate(i)) return; } }
    render(n, true);
  }

  /* ---------- Message, e-mail, SMS, agenda ---------- */
  function val(name) { var el = $('[name=' + name + ']'); return el ? el.value.trim() : ''; }

  function whenText() {
    if (state.asap || !state.date) return 'dès que possible';
    return longDate(state.date) + ' à ' + fmtTime(state.time);
  }

  function buildMessage() {
    var lines = ['Bonjour Auto Import,', '', 'Je souhaite prendre rendez-vous.', ''];
    lines.push('Motif : ' + SERVICES[state.service]);
    lines.push('Créneau souhaité : ' + whenText());
    if (val('vehicle')) lines.push((state.service === 'recherche' || state.service === 'achat' ? 'Véhicule : ' : 'Véhicule : ') + val('vehicle'));
    if (val('budget') && (state.service === 'recherche' || state.service === 'achat')) lines.push('Budget : ' + val('budget'));
    if (val('wish') && state.service === 'recherche') lines.push('Cahier des charges : ' + val('wish'));
    lines.push('Nom : ' + val('name'));
    lines.push('Téléphone : ' + val('phone'));
    if (val('message')) lines.push('Message : ' + val('message'));
    lines.push('', 'Merci de me confirmer le créneau.');
    return lines.join('\n');
  }

  function icsEscape(t) { return String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }

  function buildICS() {
    if (state.asap || !state.date || !state.time) return null;
    var d = state.date.replace(/-/g, '');
    var start = toMin(state.time);
    var end = start + C.booking.durationMinutes;
    var ts = function (m) { return d + 'T' + pad(Math.floor(m / 60)) + pad(m % 60) + '00'; };
    var now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    var a = C.address;
    var desc = 'Demande de rendez-vous à confirmer avec le garage.\nMotif : ' + SERVICES[state.service] + '\nTél. garage : ' + C.phone;
    var lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Auto Import//Reservation//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:' + Date.now() + '@auto-import',
      'DTSTAMP:' + now,
      'DTSTART:' + ts(start),
      'DTEND:' + ts(end),
      'SUMMARY:' + icsEscape('Auto Import — ' + SERVICES[state.service] + ' (à confirmer)'),
      'LOCATION:' + icsEscape(a.street + ', ' + a.zip + ' ' + a.city),
      'DESCRIPTION:' + icsEscape(desc),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Rendez-vous Auto Import', 'TRIGGER:-PT1H', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'
    ];
    return lines.join('\r\n');
  }

  function row(dt, dd) { return '<div><dt>' + dt + '</dt><dd>' + dd + '</dd></div>'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function buildSummary() {
    var r = '';
    r += row('Motif', esc(SERVICES[state.service]));
    r += row('Créneau', esc(whenText()));
    if (val('vehicle')) r += row('Véhicule', esc(val('vehicle')));
    if (val('budget') && (state.service === 'recherche' || state.service === 'achat')) r += row('Budget', esc(val('budget')));
    if (val('wish') && state.service === 'recherche') r += row('Cahier des charges', esc(val('wish')));
    r += row('Nom', esc(val('name')));
    r += row('Téléphone', esc(val('phone')));
    if (val('message')) r += row('Message', esc(val('message')));
    $('[data-recap]').innerHTML = r;

    var body = buildMessage();
    var subject = 'Demande de rendez-vous — ' + SERVICES[state.service] + (state.asap || !state.date ? '' : ' — ' + longDate(state.date) + ' ' + state.time.replace(':', 'h'));
    var mail = $('[data-send-mail]');
    mail.href = 'mailto:' + C.email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body.replace(/\n/g, '\r\n'));

    var sms = $('[data-send-sms]');
    if (C.smsNumber) {
      sms.hidden = false;
      sms.href = 'sms:' + C.smsNumber + '?&body=' + encodeURIComponent(body);
    } else { sms.hidden = true; }

    var ics = $('[data-ics]');
    if (icsUrl) { URL.revokeObjectURL(icsUrl); icsUrl = null; }
    var text = buildICS();
    if (text) {
      icsUrl = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
      ics.href = icsUrl; ics.hidden = false;
    } else { ics.hidden = true; }
    $('[data-copy-ok]').textContent = '';
  }

  function copyMessage() {
    var text = buildMessage();
    var ok = $('[data-copy-ok]');
    var done = function () { ok.textContent = 'Message copié : collez-le dans un SMS, un e-mail ou un message.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else { fallback(); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { ok.textContent = 'Copie impossible : sélectionnez le récapitulatif ci-dessus.'; }
      document.body.removeChild(ta);
    }
  }

  /* ---------- Événements ---------- */
  form.addEventListener('submit', function (e) { e.preventDefault(); });

  form.addEventListener('change', function (e) {
    var t = e.target;
    if (t.name === 'service') { state.service = t.value; setErr('service', ''); }
    if (t.name === 'day') { state.date = t.value; buildSlots(t.value); state.asap = false; asapBox.checked = false; setErr('when', ''); }
    if (t.name === 'slot') { state.time = t.value; state.asap = false; asapBox.checked = false; setErr('when', ''); }
    if (t.name === 'asap') {
      state.asap = t.checked;
      if (t.checked) {
        state.date = ''; state.time = '';
        $$('[name=day],[name=slot]').forEach(function (i) { i.checked = false; });
        slotBox.innerHTML = '';
        slotLabel.textContent = 'Parfait : le garage vous proposera le premier créneau disponible.';
        setErr('when', '');
      } else { slotLabel.textContent = 'Choisissez d’abord un jour.'; }
    }
  });
  form.addEventListener('input', function (e) {
    var f = e.target.closest && e.target.closest('.field');
    if (f && f.classList.contains('is-bad')) f.classList.remove('is-bad');
  });
  btnNext.addEventListener('click', function () { go(step + 1); });
  btnPrev.addEventListener('click', function () { render(step - 1, true); });
  $('[data-copy]').addEventListener('click', copyMessage);
  form.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'radio' && e.target.type !== 'checkbox') {
      e.preventDefault(); if (step < 4) go(step + 1);
    }
  });

  /* ---------- API publique : « Réserver » depuis une carte de service ---------- */
  window.AIBooking = {
    pick: function (service) {
      if (!SERVICES[service]) return;
      state.service = service;
      var r = $('[name=service][value="' + service + '"]');
      if (r) r.checked = true;
      setErr('service', '');
      render(2, false);
    }
  };

  buildDays();
  render(1, false);
})();
