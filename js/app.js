/*! © 2026 Click Digital Agency. All rights reserved. Unauthorized copying or reuse is prohibited. */
/* Dentist Diaries — site behaviour & booking flow */
(() => {
  'use strict';

  const C = window.DD_CONFIG;
  const I = window.DD_I18N;
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  let lang = root.lang === 'ar' ? 'ar' : 'en';

  /* ------------------------------------------------------------------
     i18n
     ------------------------------------------------------------------ */
  function t(key, vars) {
    let v = I[lang] && I[lang][key];
    if (v === undefined) v = I.en[key];
    if (v === undefined) {
      const el = document.querySelector(`[data-i18n="${key}"]`);
      v = el ? (el.dataset.en || el.textContent) : key;
    }
    if (typeof v === 'string' && vars) v = v.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
    return v;
  }
  const locDate = () => (lang === 'ar' ? 'ar-EG' : 'en-GB');
  const locTime = () => (lang === 'ar' ? 'ar-EG' : 'en-US');
  const num = (n) => new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-US').format(n);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function captureOriginals() {
    $$('[data-i18n]').forEach((el) => { if (el.dataset.en === undefined) el.dataset.en = el.textContent; });
    $$('[data-i18n-html]').forEach((el) => { if (el.dataset.enHtml === undefined) el.dataset.enHtml = el.innerHTML; });
    $$('[data-i18n-attr]').forEach((el) => {
      el.dataset.i18nAttr.split(';').forEach((pair) => {
        const [attr] = pair.split(':');
        const k = 'en' + attr.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase());
        if (el.dataset[k] === undefined) el.dataset[k] = el.getAttribute(attr) || '';
      });
    });
  }

  function applyStatic() {
    const ar = I.ar;
    $$('[data-i18n]').forEach((el) => {
      const k = el.dataset.i18n;
      el.textContent = lang === 'ar' && ar[k] !== undefined ? ar[k] : el.dataset.en;
    });
    $$('[data-i18n-html]').forEach((el) => {
      const k = el.dataset.i18nHtml;
      el.innerHTML = lang === 'ar' && ar[k] !== undefined ? ar[k] : el.dataset.enHtml;
    });
    $$('[data-i18n-attr]').forEach((el) => {
      el.dataset.i18nAttr.split(';').forEach((pair) => {
        const [attr, key] = pair.split(':');
        const k = 'en' + attr.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase());
        el.setAttribute(attr, lang === 'ar' && ar[key] !== undefined ? ar[key] : el.dataset[k]);
      });
    });
    document.title = t('meta.title');
    const md = $('meta[name="description"]');
    if (md) md.setAttribute('content', t('meta.desc'));
    $$('[data-lang-toggle]').forEach((b) => b.setAttribute('aria-label', lang === 'ar' ? 'Switch to English' : 'التحويل للعربية'));
  }

  function setLang(next, { persist = true } = {}) {
    lang = next;
    root.lang = next;
    root.dir = next === 'ar' ? 'rtl' : 'ltr';
    if (persist) {
      try { localStorage.setItem('dd-lang', next); } catch (e) { /* private mode */ }
      const url = new URL(location.href);
      url.searchParams.set('lang', next);
      history.replaceState(null, '', url);
    }
    applyStatic();
    splitHeroTitle();
    renderDiaryDates();
    renderCounters(true);
    renderServices();
    renderClinics();
    if (booking.built) booking.refresh();
    root.classList.remove('i18n-wait');
  }

  /* ------------------------------------------------------------------
     Small helpers
     ------------------------------------------------------------------ */
  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast(t('copy.ok') + ' ✓');
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      ta.remove();
      toast(ok ? t('copy.ok') + ' ✓' : t('copy.fail'));
    }
  }

  const icon = (id, cls = 'ic') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

  /* ------------------------------------------------------------------
     Contact bindings from config
     ------------------------------------------------------------------ */
  function bindContacts() {
    $$('[data-tel]').forEach((a) => a.setAttribute('href', 'tel:' + C.phoneTel));
    $$('[data-phone]').forEach((s) => { s.textContent = C.phoneDisplay; });
    $$('[data-ig]').forEach((a) => a.setAttribute('href', C.instagram));
    $$('[data-threads]').forEach((a) => a.setAttribute('href', C.threads));
  }

  /* ------------------------------------------------------------------
     Hero title word animation
     ------------------------------------------------------------------ */
  function splitHeroTitle() {
    const el = $('.hero-title');
    if (!el || reduceMotion) return;
    const nodes = Array.from(el.childNodes);
    const frag = document.createDocumentFragment();
    let i = 0;
    const word = (content) => {
      const s = document.createElement('span');
      s.className = 'w';
      s.style.setProperty('--i', i++);
      if (typeof content === 'string') s.textContent = content; else s.appendChild(content);
      return s;
    };
    nodes.forEach((n) => {
      if (n.nodeType === 3) {
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(' '));
          else frag.appendChild(word(part));
        });
      } else {
        frag.appendChild(word(n.cloneNode(true)));
      }
    });
    el.textContent = '';
    el.appendChild(frag);
  }

  /* ------------------------------------------------------------------
     Header: scrolled state, hide on scroll down, active link, menu
     ------------------------------------------------------------------ */
  const header = $('#siteHeader');
  const menuBtn = $('.menu-btn');
  const menu = $('#mobileMenu');
  const mobileBar = $('#mobileBar');
  const hero = $('.hero');

  function setMenu(open) {
    menu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.innerHTML = icon(open ? 'i-close' : 'i-menu');
    if (open) header.classList.add('is-scrolled');
    else if (window.scrollY < 10) header.classList.remove('is-scrolled');
  }
  menuBtn.addEventListener('click', () => setMenu(menu.hidden));
  menu.addEventListener('click', (e) => { if (e.target.closest('a, button')) setMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) setMenu(false); });
  document.addEventListener('click', (e) => { if (!menu.hidden && !header.contains(e.target)) setMenu(false); });

  let lastY = window.scrollY;
  let ticking = false;
  function onScroll() {
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 10 || !menu.hidden);
    const goingDown = y > lastY + 4;
    const goingUp = y < lastY - 4;
    if (menu.hidden && !booking.isOpen) {
      if (goingDown && y > 520) header.classList.add('is-hidden');
      else if (goingUp || y < 520) header.classList.remove('is-hidden');
    }
    if (mobileBar) {
      const past = y > (hero ? hero.offsetHeight * 0.55 : 400);
      const nearEnd = window.innerHeight + y > document.body.scrollHeight - 140;
      mobileBar.classList.toggle('show', past && !nearEnd && !booking.isOpen);
    }
    drawStepsLine();
    lastY = y;
    ticking = false;
  }
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });

  const navLinks = $$('.main-nav a');
  const sectionObs = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const id = en.target.id;
      navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === '#' + id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  ['services', 'why', 'visit', 'stories', 'about', 'clinics', 'payments', 'faq'].forEach((id) => { const s = document.getElementById(id); if (s) sectionObs.observe(s); });

  /* ------------------------------------------------------------------
     Reveal on scroll + stagger
     ------------------------------------------------------------------ */
  function setupReveal() {
    ['.bento', '.steps ol', '.diary-row', '.pay-list'].forEach((sel) => {
      const parent = $(sel);
      if (!parent) return;
      $$(':scope > [data-reveal]', parent).forEach((el, i) => el.style.setProperty('--rd', `${i * 90}ms`));
    });
    if (!('IntersectionObserver' in window) || reduceMotion) {
      $$('[data-reveal]').forEach((el) => el.classList.add('is-in'));
      return;
    }
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('is-in'); obs.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    $$('[data-reveal]').forEach((el) => obs.observe(el));
  }

  /* ------------------------------------------------------------------
     Counters
     ------------------------------------------------------------------ */
  let countersDone = false;
  function renderCounters(instant) {
    $$('.count').forEach((el) => {
      const target = Number(el.dataset.count);
      if (instant || countersDone || reduceMotion) { el.textContent = num(target); return; }
    });
  }
  function setupCounters() {
    const els = $$('.count');
    if (!els.length) return;
    if (reduceMotion) { renderCounters(true); return; }
    els.forEach((el) => { el.textContent = num(0); });
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        obs.unobserve(en.target);
        const el = en.target;
        const target = Number(el.dataset.count);
        const start = performance.now();
        const dur = 1400;
        const step = (now) => {
          const p = Math.min(1, (now - start) / dur);
          const eased = 1 - Math.pow(1 - p, 3);
          el.textContent = num(Math.round(target * eased));
          if (p < 1) requestAnimationFrame(step); else countersDone = true;
        };
        requestAnimationFrame(step);
      });
    }, { threshold: 0.6 });
    els.forEach((el) => obs.observe(el));
  }

  /* ------------------------------------------------------------------
     Ribbon (seamless marquee)
     ------------------------------------------------------------------ */
  function setupRibbon() {
    const track = $('#ribbonTrack');
    if (!track) return;
    Array.from(track.children).forEach((c) => {
      const clone = c.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      track.appendChild(clone);
    });
  }

  /* ------------------------------------------------------------------
     Steps line drawing tied to scroll
     ------------------------------------------------------------------ */
  const stepsPath = $('#stepsPath');
  if (stepsPath) stepsPath.setAttribute('pathLength', '1');
  function drawStepsLine() {
    if (!stepsPath) return;
    const box = $('#steps').getBoundingClientRect();
    const vh = window.innerHeight;
    const p = Math.max(0, Math.min(1, (vh * 0.85 - box.top) / (vh * 0.5)));
    stepsPath.style.strokeDashoffset = String(reduceMotion ? 0 : 1 - p);
  }

  /* ------------------------------------------------------------------
     Tilt cards
     ------------------------------------------------------------------ */
  function setupTilt() {
    if (!finePointer || reduceMotion) return;
    $$('[data-tilt]').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg) translateY(-4px)`;
      });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
  }

  /* ------------------------------------------------------------------
     Diary dates
     ------------------------------------------------------------------ */
  function renderDiaryDates() {
    const f = new Intl.DateTimeFormat(locDate(), { day: 'numeric', month: 'long', year: 'numeric' });
    $$('time[data-date]').forEach((el) => {
      el.setAttribute('datetime', el.dataset.date);
      el.textContent = f.format(parseYmd(el.dataset.date));
    });
  }

  /* ------------------------------------------------------------------
     Services
     ------------------------------------------------------------------ */
  const SERVICES = [
    { id: 'firstVisit', cat: 'prevent', icon: 'i-baby', focus: true },
    { id: 'cleaning', cat: 'prevent', icon: 'i-drop' },
    { id: 'sealants', cat: 'prevent', icon: 'i-shield' },
    { id: 'habits', cat: 'prevent', icon: 'i-heart' },
    { id: 'fillings', cat: 'treat', icon: 'i-fill' },
    { id: 'pulp', cat: 'treat', icon: 'i-root', focus: true },
    { id: 'frontTeeth', cat: 'treat', icon: 'i-spark', focus: true },
    { id: 'crowns', cat: 'treat', icon: 'i-crown' },
    { id: 'spacer', cat: 'treat', icon: 'i-gap' },
    { id: 'extraction', cat: 'treat', icon: 'i-pull' },
    { id: 'emergency', cat: 'urgent', icon: 'i-alert' }
  ];
  const svcName = (id) => (t('services')[id] || [id])[0];
  const svcDesc = (id) => (t('services')[id] || ['', ''])[1];
  function renderServices() {
    const grid = $('#svcGrid');
    if (!grid) return;
    const list = [...SERVICES].sort((a, b) => (b.focus ? 1 : 0) - (a.focus ? 1 : 0));
    grid.innerHTML = list.map((s, i) => `
      <article class="svc${s.focus ? ' is-focus' : ''}${s.cat === 'urgent' ? ' is-urgent' : ''}" data-cat="${s.cat}" style="--i:${i}">
        <span class="svc-ic">${icon(s.icon)}</span>
        <h3>${esc(svcName(s.id))}</h3>
        <p>${esc(svcDesc(s.id))}</p>
        <div class="svc-foot">
          <button type="button" class="svc-book" data-book data-service="${s.id}" aria-label="${esc(t('svc.book') + ': ' + svcName(s.id))}">${esc(t('svc.book'))}${icon('i-arrow')}</button>
          ${s.focus ? `<span class="badge badge-sun">${icon('i-spark')}${esc(t('svc.focus'))}</span>` : ''}
        </div>
      </article>`).join('');
    grid.scrollLeft = 0;
    updateSlider();
  }

  /* Services slider: arrows, progress bar, RTL-aware */
  function updateSlider() {
    const tr = $('#svcGrid');
    if (!tr) return;
    const max = tr.scrollWidth - tr.clientWidth;
    const pos = Math.abs(tr.scrollLeft);
    const bar = $('#svcBar');
    if (bar) bar.style.width = (max > 0 ? Math.max(12, ((pos + tr.clientWidth) / tr.scrollWidth) * 100) : 100) + '%';
    const prev = $('[data-slide="-1"]'), next = $('[data-slide="1"]');
    if (prev) prev.disabled = pos < 4;
    if (next) next.disabled = pos > max - 4;
  }
  (() => {
    const tr = $('#svcGrid');
    if (!tr) return;
    tr.addEventListener('scroll', () => requestAnimationFrame(updateSlider), { passive: true });
    window.addEventListener('resize', updateSlider);
    $$('[data-slide]').forEach((b) => b.addEventListener('click', () => {
      const card = tr.querySelector('.svc');
      const step = card ? card.getBoundingClientRect().width + 16 : tr.clientWidth * 0.8;
      const rtl = document.documentElement.dir === 'rtl';
      const n = Math.max(1, Math.floor(tr.clientWidth / step));
      tr.scrollBy({ left: Number(b.dataset.slide) * step * n * (rtl ? -1 : 1), behavior: 'smooth' });
    }));
  })();

  /* ------------------------------------------------------------------
     Clinics
     ------------------------------------------------------------------ */
  const WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5]; // Saturday first (Egypt)
  function dayName(d, style = 'short') {
    const base = new Date(2026, 0, 4 + d); // 4 Jan 2026 is a Sunday
    return new Intl.DateTimeFormat(locDate(), { weekday: style }).format(base);
  }
  function timeLabel(hhmm) {
    const [h, m] = hhmm.split(':').map(Number);
    return new Intl.DateTimeFormat(locTime(), { hour: 'numeric', minute: '2-digit' }).format(new Date(2026, 0, 1, h, m));
  }
  function dayRuns(days) {
    const runs = [];
    let cur = null;
    WEEK_ORDER.forEach((d) => {
      if (days.includes(d)) { if (cur) cur.push(d); else { cur = [d]; runs.push(cur); } }
      else cur = null;
    });
    return runs.map((r) => (r.length > 2 ? `${dayName(r[0])} – ${dayName(r[r.length - 1])}` : r.map((d) => dayName(d)).join(lang === 'ar' ? '، ' : ', ')));
  }

  function renderClinics() {
    const grid = $('#clinicGrid');
    if (!grid) return;
    grid.innerHTML = C.branches.map((b) => {
      const closed = WEEK_ORDER.filter((d) => !b.days.includes(d));
      return `
      <article class="clinic" data-reveal>
        <span class="clinic-pin">${icon('i-pin')}</span>
        <div>
          <h3>${esc(b.name[lang] || b.name.en)}</h3>
          <p class="clinic-area">${esc(b.area[lang] || b.area.en)}</p>
        </div>
        <p class="clinic-addr">${esc(b.address[lang] || b.address.en)}</p>
        <div class="clinic-hours">${icon('i-clock')}
          <span><strong>${esc(t('clinic.hours'))}</strong>
          ${esc(dayRuns(b.days).join(' · '))}: ${esc(timeLabel(b.open))} – ${esc(timeLabel(b.close))}
          ${closed.length ? `<br><span style="color:var(--muted)">${esc(t('clinic.closed'))}: ${esc(closed.map((d) => dayName(d, 'long')).join(lang === 'ar' ? '، ' : ', '))}</span>` : ''}</span>
        </div>
        <div class="clinic-actions">
          <button class="btn btn-rose" type="button" data-book data-branch="${esc(b.id)}">${esc(t('clinic.book'))}${icon('i-arrow', 'ic ic-dir')}</button>
          <a class="btn btn-ghost" href="tel:${esc(C.phoneTel)}">${icon('i-phone')}<span>${esc(t('clinic.call'))}</span></a>
          ${b.mapUrl ? `<a class="btn btn-ghost" href="${esc(b.mapUrl)}" target="_blank" rel="noopener">${icon('i-pin')}<span>${esc(t('clinic.directions'))}</span></a>` : ''}
        </div>
      </article>`;
    }).join('');
    $$('#clinicGrid [data-reveal]').forEach((el) => el.classList.add('is-in'));
  }

  /* ------------------------------------------------------------------
     BOOKING
     ------------------------------------------------------------------ */
  const PAYS = [
    { id: 'cash', type: 'cash', logo: `<span class="pm-logo" style="background:var(--leaf)">${icon('i-cash')}</span>` },
    { id: 'instapay', type: 'transfer', logo: `<span class="pm-logo" style="background:linear-gradient(135deg,#5B2B8C,#8E3FB4)">${icon('i-bolt')}</span>` },
    { id: 'vodafone', type: 'transfer', logo: `<span class="pm-logo" style="background:#E60000">${icon('i-wallet')}</span>` },
    { id: 'card', type: 'link', logo: `<span class="pm-logo" style="background:#1A1F71">${icon('i-card')}</span>` },
    { id: 'applepay', type: 'link', logo: '<span class="pm-logo pm-apple-logo" style="background:#000">Pay</span>' },
    { id: 'googlepay', type: 'link', logo: '<span class="pm-logo pm-google-logo" style="background:#fff;color:#3C4043;box-shadow:inset 0 0 0 1.5px var(--line)"><b>G</b>Pay</span>' }
  ];
  if (!/iPhone|iPad|Macintosh/i.test(navigator.userAgent)) {
    const a = PAYS.findIndex((p) => p.id === 'applepay');
    const g = PAYS.findIndex((p) => p.id === 'googlepay');
    [PAYS[a], PAYS[g]] = [PAYS[g], PAYS[a]];
  }
  const payName = (id) => t('pay.' + id);

  const DRAFT_KEY = 'dd-booking-draft';
  const DAYS_AHEAD = 28;
  const TOTAL = 5;

  const booking = {
    built: false,
    isOpen: false,
    state: null,
    ref: '',

    fresh() {
      return { service: null, urgent: false, branch: C.branches[0].id, date: null, time: null, child: '', age: '', parent: '', phone: '', first: 'yes', notes: '', pay: null, step: 1 };
    },

    save() {
      try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...this.state, savedAt: Date.now() })); } catch (e) { /* ignore */ }
    },

    restore() {
      try {
        const raw = localStorage.getItem(DRAFT_KEY);
        if (!raw) return false;
        const d = JSON.parse(raw);
        if (!d.savedAt || Date.now() - d.savedAt > 7 * 864e5) { localStorage.removeItem(DRAFT_KEY); return false; }
        const s = { ...this.fresh(), ...d };
        delete s.savedAt;
        if (!C.branches.some((b) => b.id === s.branch)) s.branch = C.branches[0].id;
        if (s.service && !SERVICES.some((x) => x.id === s.service)) s.service = null;
        if (s.pay && !PAYS.some((x) => x.id === s.pay)) s.pay = null;
        if (s.date && (parseYmd(s.date) < new Date(new Date().setHours(0, 0, 0, 0)))) { s.date = null; s.time = null; }
        s.step = 1;
        this.state = s;
        return Boolean(s.service || s.child || s.parent || s.phone);
      } catch (e) { return false; }
    },

    clearDraft() { try { localStorage.removeItem(DRAFT_KEY); } catch (e) { /* ignore */ } },

    branch() { return C.branches.find((b) => b.id === this.state.branch) || C.branches[0]; },

    build() {
      this.dlg = $('#booking');
      this.form = $('#bkForm');
      this.foot = $('#bkFoot');
      this.next = $('#bkNext');
      this.back = $('#bkBack');
      this.send = $('#bkSend');

      this.next.addEventListener('click', () => this.go(this.state.step + 1));
      this.back.addEventListener('click', () => this.go(this.state.step - 1, true));
      this.form.addEventListener('submit', (e) => { e.preventDefault(); this.go(this.state.step + 1); });
      this.form.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.matches('input:not([type=checkbox]):not([type=radio])')) { e.preventDefault(); this.go(this.state.step + 1); }
      });

      $$('[data-bk-close]').forEach((b) => b.addEventListener('click', () => this.close()));
      this.dlg.addEventListener('cancel', (e) => { e.preventDefault(); this.close(); });
      this.dlg.addEventListener('click', (e) => { if (e.target === this.dlg) this.close(); });

      // Step 1
      $('#bkServices').addEventListener('change', (e) => {
        if (e.target.name === 'service') { this.state.service = e.target.value; this.err('service', ''); this.save(); }
      });
      $('#bkUrgent').addEventListener('change', (e) => {
        this.state.urgent = e.target.checked;
        if (e.target.checked && !this.state.service) { this.state.service = 'emergency'; this.renderServices(); }
        this.save();
      });

      // Step 2
      $('#bkBranches').addEventListener('change', (e) => {
        if (e.target.name === 'branch') { this.state.branch = e.target.value; this.state.date = null; this.state.time = null; this.renderDates(); this.renderTimes(); this.save(); }
      });
      $('#bkDates').addEventListener('change', (e) => {
        if (e.target.name === 'date') { this.state.date = e.target.value; this.state.time = null; this.renderTimes(); this.err('datetime', ''); this.save(); }
      });
      $('#bkTimes').addEventListener('change', (e) => {
        if (e.target.name === 'time') { this.state.time = e.target.value; this.err('datetime', ''); this.save(); }
      });
      $$('.ds-nav').forEach((b) => b.addEventListener('click', () => {
        const row = $('#bkDates');
        const dir = Number(b.dataset.ds) * (lang === 'ar' ? -1 : 1);
        row.scrollBy({ left: dir * row.clientWidth * 0.8, behavior: reduceMotion ? 'auto' : 'smooth' });
      }));

      // Step 3
      const map = { fChild: 'child', fAge: 'age', fParent: 'parent', fPhone: 'phone', fNotes: 'notes' };
      Object.entries(map).forEach(([id, key]) => {
        const el = document.getElementById(id);
        const ev = el.tagName === 'SELECT' ? 'change' : 'input';
        el.addEventListener(ev, () => { this.state[key] = el.value; this.fieldErr(key, ''); this.save(); });
        el.addEventListener('blur', () => { if (this.state.step === 3 && el.value) this.validateField(key); });
      });
      $$('input[name="first"]').forEach((r) => r.addEventListener('change', () => { this.state.first = r.value; this.save(); }));

      // Step 4
      $('#bkPay').addEventListener('change', (e) => {
        if (e.target.name === 'pay') { this.state.pay = e.target.value; this.err('pay', ''); this.renderPayInfo(); this.save(); }
      });
      $('#bkPayInfo').addEventListener('click', (e) => {
        const b = e.target.closest('[data-copy]');
        if (b) copyText(b.dataset.copy);
      });

      // Step 5
      $('#bkConsent').addEventListener('change', (e) => { if (e.target.checked) this.err('consent', ''); this.updateSendLink(); });
      $('#bkReview').addEventListener('click', (e) => {
        const b = e.target.closest('[data-goto]');
        if (b) this.go(Number(b.dataset.goto), true);
      });
      this.send.addEventListener('click', (e) => {
        if (!$('#bkConsent').checked) {
          e.preventDefault();
          this.err('consent', t('err.consent'));
          return;
        }
        // Let the link open WhatsApp, then show the success screen.
        this.updateSendLink();
        $('#bkWaAgain').href = this.send.href;
        setTimeout(() => this.done(), 350);
      });

      // Done
      $('#bkIcs').addEventListener('click', () => this.downloadIcs());
      $('#bkAnother').addEventListener('click', () => {
        const keep = { parent: this.state.parent, phone: this.state.phone, branch: this.state.branch, pay: this.state.pay };
        this.state = { ...this.fresh(), ...keep };
        $('#bkConsent').checked = false;
        this.fillInputs();
        this.renderAll();
        this.go(1, true, true);
      });

      this.built = true;
    },

    open(opts = {}) {
      if (!this.built) this.build();
      const restored = this.state ? false : this.restore();
      if (!this.state) this.state = this.fresh();
      if (this.state.step === 6) { this.state = this.fresh(); }
      if (opts.service) this.state.service = opts.service;
      if (opts.service === 'emergency') this.state.urgent = true;
      if (opts.branch && C.branches.some((b) => b.id === opts.branch)) this.state.branch = opts.branch;
      $('#bkConsent').checked = false;
      this.fillInputs();
      this.renderAll();

      const startStep = opts.service ? 2 : 1;
      this.go(startStep, false, true);

      this.dlg.classList.remove('is-closing');
      if (typeof this.dlg.showModal === 'function') this.dlg.showModal(); else this.dlg.setAttribute('open', '');
      this.isOpen = true;
      root.classList.add('modal-open');
      header.classList.remove('is-hidden');
      mobileBar && mobileBar.classList.remove('show');
      if (restored) setTimeout(() => toast(t('draft.restored')), 450);
      if (location.hash !== '#book') history.pushState({ dd: 'book' }, '', '#book');
    },

    close(fromHistory) {
      if (!this.isOpen) return;
      this.isOpen = false;
      const finish = () => {
        this.dlg.classList.remove('is-closing');
        if (this.dlg.open) this.dlg.close();
        root.classList.remove('modal-open');
        if (this.state && this.state.step === 6) { this.state = null; }
        onScroll();
      };
      if (reduceMotion) finish();
      else {
        this.dlg.classList.add('is-closing');
        setTimeout(finish, 260);
      }
      if (!fromHistory && location.hash === '#book') history.back();
    },

    refresh() {
      if (!this.state) return;
      this.renderAll();
      this.renderNav();
      if (this.state.step === 5) this.renderReview();
    },

    fillInputs() {
      const s = this.state;
      $('#fChild').value = s.child;
      $('#fParent').value = s.parent;
      $('#fPhone').value = s.phone;
      $('#fNotes').value = s.notes;
      $('#bkUrgent').checked = !!s.urgent;
      $$('input[name="first"]').forEach((r) => { r.checked = r.value === s.first; });
      $$('.field').forEach((f) => f.classList.remove('has-error'));
      $$('[data-err]').forEach((p) => { p.textContent = ''; });
    },

    renderAll() {
      this.renderServices();
      this.renderBranches();
      this.renderDates();
      this.renderTimes();
      this.renderAges();
      this.renderPay();
      this.renderPayInfo();
      $('#bkFeeNote').textContent = C.consultationFee ? t('fee.known', { fee: num(C.consultationFee) }) : t('fee.unknown');
    },

    renderNav() {
      const s = this.state.step;
      const labels = t('steps');
      $('#bkSteps').innerHTML = labels.map((l, i) => `<li class="${i + 1 === s ? 'is-current' : ''}${i + 1 < s ? ' is-done' : ''}"${i + 1 === s ? ' aria-current="step"' : ''}>${esc(l)}</li>`).join('');
      const pct = Math.min(s, TOTAL) / TOTAL * 100;
      $('#bkFill').style.width = pct + '%';
      $('#bkBrush').style.insetInlineStart = `calc(${pct}% - 20px)`;
      const prog = $('.bk-progress');
      prog.classList.remove('moving'); void prog.offsetWidth; prog.classList.add('moving');
      this.foot.dataset.step = String(s);
      this.foot.hidden = s === 6;
      this.next.hidden = s >= 5;
      this.send.hidden = s !== 5;
    },

    renderServices() {
      const sel = this.state.service;
      $('#bkServices').innerHTML = SERVICES.map((sv) => `
        <label class="opt">
          <input type="radio" name="service" value="${sv.id}"${sel === sv.id ? ' checked' : ''}>
          <span class="opt-ui">
            <span class="opt-ic">${icon(sv.icon)}</span>
            <span class="opt-text"><strong>${esc(svcName(sv.id))}</strong></span>
            ${sv.focus ? `<span class="opt-tag">${esc(t('svc.focus'))}</span>` : ''}
          </span>
        </label>`).join('');
    },

    renderBranches() {
      const wrap = $('#bkBranchWrap');
      wrap.hidden = C.branches.length < 2;
      if (wrap.hidden) return;
      $('#bkBranches').innerHTML = C.branches.map((b) => `
        <label class="opt">
          <input type="radio" name="branch" value="${esc(b.id)}"${this.state.branch === b.id ? ' checked' : ''}>
          <span class="opt-ui"><span class="opt-ic">${icon('i-pin')}</span><span class="opt-text"><strong>${esc(b.name[lang] || b.name.en)}</strong><small>${esc(b.area[lang] || b.area.en)}</small></span></span>
        </label>`).join('');
    },

    slotsFor(dateStr) {
      const b = this.branch();
      const d = parseYmd(dateStr);
      if (!b.days.includes(d.getDay())) return [];
      const out = [];
      const open = toMin(b.open);
      const close = toMin(b.close);
      const stepM = Math.max(10, Number(b.slotMinutes) || 30);
      const now = new Date();
      const isToday = ymd(now) === dateStr;
      const minNow = now.getHours() * 60 + now.getMinutes() + 60; // at least 1 hour notice
      for (let m = open; m < close; m += stepM) {
        if (isToday && m < minNow) continue;
        out.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
      }
      return out;
    },

    renderDates() {
      const b = this.branch();
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const wd = new Intl.DateTimeFormat(locDate(), { weekday: 'short' });
      const mo = new Intl.DateTimeFormat(locDate(), { month: 'short' });
      const dn = new Intl.DateTimeFormat(locDate(), { day: 'numeric' });
      let html = '';
      let firstOpen = null;
      for (let i = 0; i < DAYS_AHEAD; i++) {
        const d = new Date(today); d.setDate(today.getDate() + i);
        const key = ymd(d);
        const openDay = b.days.includes(d.getDay()) && this.slotsFor(key).length > 0;
        if (openDay && !firstOpen) firstOpen = key;
        const top = i === 0 ? t('date.today') : i === 1 ? t('date.tomorrow') : wd.format(d);
        const label = new Intl.DateTimeFormat(locDate(), { weekday: 'long', day: 'numeric', month: 'long' }).format(d);
        html += `
          <label class="opt date${openDay ? '' : ' is-closed'}">
            <input type="radio" name="date" value="${key}"${this.state.date === key ? ' checked' : ''}${openDay ? '' : ' disabled'} aria-label="${esc(label)}${openDay ? '' : ' — ' + esc(t('date.closed'))}">
            <span class="opt-ui"><span class="d-wd">${esc(top)}</span><span class="d-n">${esc(dn.format(d))}</span><span class="d-m">${esc(openDay ? mo.format(d) : t('date.closed'))}</span></span>
          </label>`;
      }
      const row = $('#bkDates');
      row.innerHTML = html;
      if (this.state.date && !this.slotsFor(this.state.date).length) { this.state.date = null; this.state.time = null; }
      const target = row.querySelector('input:checked') || row.querySelector(`input[value="${firstOpen}"]`);
      if (target) requestAnimationFrame(() => {
        const lab = target.closest('.date');
        const rr = row.getBoundingClientRect(); const lr = lab.getBoundingClientRect();
        if (lr.left < rr.left || lr.right > rr.right) row.scrollLeft += (lr.left - rr.left) - 8 * (lang === 'ar' ? -1 : 1);
      });
    },

    renderTimes() {
      const box = $('#bkTimes');
      const s = this.state;
      if (!s.date) {
        box.innerHTML = `<p class="time-empty">${esc(t('time.pickDay'))}</p>`;
        return;
      }
      const slots = this.slotsFor(s.date);
      if (s.time && !slots.includes(s.time)) s.time = null;
      if (!slots.length) { box.innerHTML = `<p class="time-empty">${esc(t('time.none'))}</p>`; return; }
      const groups = { morning: [], afternoon: [], evening: [] };
      slots.forEach((x) => {
        const h = Number(x.slice(0, 2));
        (h < 12 ? groups.morning : h < 17 ? groups.afternoon : groups.evening).push(x);
      });
      box.innerHTML = (s.urgent ? `<p class="bk-note" style="margin:0;background:#FFF1F1">${icon('i-alert')}<span>${esc(t('time.urgent'))}</span></p>` : '') +
        Object.entries(groups).filter(([, v]) => v.length).map(([g, list]) => `
        <div class="time-group">
          <h4>${esc(t('time.' + g))}</h4>
          <div class="time-list">${list.map((x) => `
            <label class="opt time"><input type="radio" name="time" value="${x}"${s.time === x ? ' checked' : ''}><span class="opt-ui">${esc(timeLabel(x))}</span></label>`).join('')}
          </div>
        </div>`).join('');
    },

    ageLabel(v) {
      if (v === '' || v === null || v === undefined) return '';
      const n = Number(v);
      if (n === 0) return t('age.0');
      if (n === 1) return t('age.1');
      if (n === 2) return t('age.2');
      if (n >= 14) return t('age.14');
      if (n >= 11) return t('age.n11', { n: num(n) });
      return t('age.n', { n: num(n) });
    },

    renderAges() {
      const sel = $('#fAge');
      let html = `<option value="">${esc(t('age.placeholder'))}</option>`;
      for (let n = 0; n <= 14; n++) html += `<option value="${n}"${String(this.state.age) === String(n) ? ' selected' : ''}>${esc(this.ageLabel(n))}</option>`;
      sel.innerHTML = html;
    },

    renderPay() {
      const sel = this.state.pay;
      $('#bkPay').innerHTML = PAYS.map((p) => `
        <label class="opt">
          <input type="radio" name="pay" value="${p.id}"${sel === p.id ? ' checked' : ''}>
          <span class="opt-ui">${p.logo}
            <span class="opt-text"><strong>${esc(payName(p.id))}</strong><small>${esc(t('pay.' + p.id + '.d'))}</small></span>
            <span class="opt-check">${icon('i-check')}</span>
          </span>
        </label>`).join('');
    },

    renderPayInfo() {
      const box = $('#bkPayInfo');
      const id = this.state.pay;
      if (!id) { box.innerHTML = ''; return; }
      const p = PAYS.find((x) => x.id === id);
      const P = C.payments || {};
      const row = (label, value) => `<div class="copy-row"><div><span>${esc(label)}</span><strong>${esc(value)}</strong></div><button type="button" class="copy-btn" data-copy="${esc(value)}">${icon('i-copy')}${esc(t('copy.btn'))}</button></div>`;
      let html = '';
      if (p.type === 'cash') html = `<p>${esc(t('payinfo.cash'))}</p>`;
      else if (id === 'instapay') {
        const ip = P.instapay || {};
        if (ip.address || ip.number) {
          html = `<p>${esc(t('payinfo.transfer.ready'))}</p>` + (ip.address ? row(t('payinfo.instapay.addr'), ip.address) : '') + (ip.number ? row(t('payinfo.number'), ip.number) : '');
        } else html = `<p>${esc(t('payinfo.transfer.pending', { m: payName(id) }))}</p>`;
      } else if (id === 'vodafone') {
        const vc = P.vodafoneCash || {};
        if (vc.number) html = `<p>${esc(t('payinfo.transfer.ready'))}</p>` + row(t('payinfo.number'), vc.number);
        else html = `<p>${esc(t('payinfo.transfer.pending', { m: payName(id) }))}</p>`;
      } else {
        if (P.cardLink) html = `<p>${esc(t('payinfo.link.ready'))}</p><a class="btn btn-ink btn-sm" href="${esc(P.cardLink)}" target="_blank" rel="noopener">${icon('i-shield')}<span>${esc(t('payinfo.link.open'))}</span></a>`;
        else html = `<p>${esc(t('payinfo.link.pending'))}</p>`;
        if (id === 'applepay') html += `<p style="font-size:.86rem;color:var(--muted)">${esc(t('payinfo.apple'))}</p>`;
        if (id === 'googlepay') html += `<p style="font-size:.86rem;color:var(--muted)">${esc(t('payinfo.google'))}</p>`;
      }
      box.innerHTML = html;
    },

    whenLabel() {
      const s = this.state;
      if (!s.date || !s.time) return '';
      const d = parseYmd(s.date);
      const ds = new Intl.DateTimeFormat(locDate(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(d);
      return `${ds} · ${timeLabel(s.time)}`;
    },

    renderReview() {
      const s = this.state;
      const rows = [
        [t('rv.service'), esc(svcName(s.service)) + (s.urgent ? ` <span class="badge">${esc(t('rv.urgent'))}</span>` : ''), 1],
        ...(C.branches.length > 1 ? [[t('rv.clinic'), esc(this.branch().name[lang] || this.branch().name.en), 2]] : []),
        [t('rv.when'), esc(this.whenLabel()), 2],
        [t('rv.child'), `${esc(s.child.trim())} · ${esc(this.ageLabel(s.age))}`, 3],
        [t('rv.parent'), `${esc(s.parent.trim())} · <span dir="ltr">${esc(s.phone.trim())}</span>`, 3],
        [t('rv.first'), esc(s.first === 'yes' ? t('wa.yes') : t('wa.no')), 3],
        ...(s.notes.trim() ? [[t('rv.notes'), esc(s.notes.trim()), 3]] : []),
        [t('rv.pay'), esc(payName(s.pay)), 4]
      ];
      $('#bkReview').innerHTML = rows.map(([k, v, step]) => `
        <div class="rv-row"><dt>${esc(k)}</dt><dd>${v}</dd><button type="button" class="rv-edit" data-goto="${step}">${esc(t('rv.edit'))}</button></div>`).join('');
      this.updateSendLink();
    },

    message() {
      const s = this.state;
      const lines = [
        t('wa.hello'),
        '',
        `*${t('wa.ref')}: ${this.ref}*`
      ];
      if (s.urgent) lines.push(`⚠️ *${t('wa.urgent')}*`);
      lines.push(`🦷 ${t('rv.service')}: ${svcName(s.service)}`);
      if (C.branches.length > 1) lines.push(`📍 ${t('rv.clinic')}: ${this.branch().name[lang] || this.branch().name.en}`);
      lines.push(`📅 ${t('rv.when')}: ${this.whenLabel()}`);
      lines.push(`👶 ${t('rv.child')}: ${s.child.trim()} (${this.ageLabel(s.age)})`);
      lines.push(`👤 ${t('rv.parent')}: ${s.parent.trim()} · ${s.phone.trim()}`);
      lines.push(`✨ ${t('rv.first')}: ${s.first === 'yes' ? t('wa.yes') : t('wa.no')}`);
      lines.push(`💳 ${t('rv.pay')}: ${payName(s.pay)}`);
      if (s.notes.trim()) lines.push(`📝 ${t('rv.notes')}: ${s.notes.trim()}`);
      lines.push('', t('wa.thanks'), `— ${t('wa.from')}`);
      return lines.join('\n');
    },

    updateSendLink() {
      if (!this.state || this.state.step < 5) return;
      const href = `https://wa.me/${C.whatsapp}?text=${encodeURIComponent(this.message())}`;
      this.send.href = href;
      this.send.setAttribute('aria-disabled', $('#bkConsent').checked ? 'false' : 'true');
      this.send.style.pointerEvents = 'auto';
      this.send.classList.toggle('is-waiting', !$('#bkConsent').checked);
    },

    err(key, msg) {
      const p = $(`.bk-step [data-err="${key}"]`);
      if (p) p.textContent = msg;
    },

    fieldErr(key, msg) {
      const p = $(`[data-err="${key}"]`);
      if (!p) return;
      p.textContent = msg;
      const f = p.closest('.field');
      if (f) f.classList.toggle('has-error', Boolean(msg));
    },

    phoneOk(v) {
      const raw = v.trim();
      const digits = raw.replace(/[^\d+]/g, '');
      const plain = digits.replace(/^\+/, '');
      if (/^(?:20|0020)?0?1[0125]\d{8}$/.test(plain)) return true;
      if (/^(?:\+|00)[1-9]\d{7,14}$/.test(digits)) return true;
      return false;
    },

    validateField(key) {
      const s = this.state;
      let msg = '';
      if (key === 'child' && s.child.trim().length < 2) msg = t('err.required');
      if (key === 'parent' && s.parent.trim().length < 2) msg = t('err.required');
      if (key === 'age' && s.age === '') msg = t('err.age');
      if (key === 'phone') msg = !s.phone.trim() ? t('err.required') : (this.phoneOk(s.phone) ? '' : t('err.phone'));
      this.fieldErr(key, msg);
      return !msg;
    },

    validate(step) {
      const s = this.state;
      if (step === 1) {
        if (!s.service) { this.err('service', t('err.service')); this.shake('#bkServices'); return false; }
      }
      if (step === 2) {
        if (!s.date || !s.time || !this.slotsFor(s.date).includes(s.time)) {
          this.renderTimes();
          this.err('datetime', t('err.datetime')); this.shake('#bkTimes'); return false;
        }
      }
      if (step === 3) {
        const keys = ['child', 'age', 'parent', 'phone'];
        const results = keys.map((k) => this.validateField(k));
        const firstBad = keys[results.indexOf(false)];
        if (firstBad) {
          const id = { child: 'fChild', age: 'fAge', parent: 'fParent', phone: 'fPhone' }[firstBad];
          const el = document.getElementById(id);
          el.focus(); this.shake(el.closest('.field'));
          return false;
        }
      }
      if (step === 4) {
        if (!s.pay) { this.err('pay', t('err.pay')); this.shake('#bkPay'); return false; }
      }
      return true;
    },

    shake(target) {
      const el = typeof target === 'string' ? $(target) : target;
      if (!el || reduceMotion) return;
      el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
    },

    go(step, back = false, force = false) {
      const s = this.state;
      if (step < 1) return;
      if (!force && !back && step > s.step) {
        for (let k = s.step; k < step; k++) if (!this.validate(k)) return;
      }
      if (step > 6) return;
      if (step === 5) {
        if (!this.ref) this.ref = 'DD-' + Date.now().toString(36).slice(-4).toUpperCase() + Math.random().toString(36).slice(2, 4).toUpperCase();
      }
      s.step = step;
      $$('.bk-step').forEach((sec) => {
        const on = Number(sec.dataset.step) === step;
        sec.hidden = !on;
        if (on) { sec.classList.toggle('back', back); sec.style.animation = 'none'; void sec.offsetWidth; sec.style.animation = ''; }
      });
      if (step === 2) { this.renderDates(); this.renderTimes(); }
      if (step === 4) this.renderPayInfo();
      if (step === 5) this.renderReview();
      this.renderNav();
      this.form.scrollTop = 0;
      const h = $(`.bk-step[data-step="${step}"] h3`);
      if (h && this.isOpen) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    },

    done() {
      this.go(6, false, true);
      $('#bkRef').textContent = this.ref;
      this.lastBooking = { ...this.state, ref: this.ref };
      this.clearDraft();
      this.burst();
      this.ref = '';
    },

    burst() {
      if (reduceMotion) return;
      const box = $('#doneBurst');
      box.innerHTML = '';
      for (let i = 0; i < 18; i++) {
        const a = (Math.PI * 2 * i) / 18;
        const r = 90 + Math.random() * 70;
        const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        s.setAttribute('class', 'burst-bit');
        s.innerHTML = '<use href="#i-spark"/>';
        s.style.setProperty('--x', `${Math.cos(a) * r}px`);
        s.style.setProperty('--y', `${Math.sin(a) * r * 0.8}px`);
        s.style.setProperty('--r', `${Math.random() * 300 - 150}deg`);
        s.style.animationDelay = `${Math.random() * 120}ms`;
        if (i % 3 === 0) s.style.fill = 'var(--rose)';
        if (i % 3 === 1) s.style.fill = 'var(--mint)';
        box.appendChild(s);
      }
    },

    downloadIcs() {
      const b = this.lastBooking;
      if (!b || !b.date || !b.time) return;
      const [y, m, d] = b.date.split('-');
      const [hh, mm] = b.time.split(':').map(Number);
      const endM = hh * 60 + mm + 45;
      const dt = (H, M) => `${y}${m}${d}T${pad(H)}${pad(M)}00`;
      const icsEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
      const now = new Date();
      const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
      const br = C.branches.find((x) => x.id === b.branch) || C.branches[0];
      const ics = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dentist Diaries//Booking//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
        'BEGIN:VEVENT',
        `UID:${b.ref}@dentistdiaries`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${dt(hh, mm)}`,
        `DTEND:${dt(Math.floor(endM / 60), endM % 60)}`,
        `SUMMARY:${icsEsc(t('ics.title', { ref: b.ref }))}`,
        `DESCRIPTION:${icsEsc(t('ics.desc') + '\n' + svcName(b.service) + ' · ' + b.child)}`,
        `LOCATION:${icsEsc(br.name[lang] || br.name.en)}`,
        'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'END:VALARM',
        'END:VEVENT', 'END:VCALENDAR'
      ].join('\r\n');
      const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `dentist-diaries-${b.ref}.ics`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }
  };

  /* Open booking from any [data-book] trigger */
  document.addEventListener('click', (e) => {
    const trg = e.target.closest('[data-book]');
    if (!trg) return;
    e.preventDefault();
    if (!menu.hidden) setMenu(false);
    booking.open({ service: trg.dataset.service, branch: trg.dataset.branch });
  });

  /* Browser back closes the booking sheet (important on phones) */
  window.addEventListener('popstate', () => {
    if (booking.isOpen && location.hash !== '#book') booking.close(true);
    else if (!booking.isOpen && location.hash === '#book') booking.open();
  });

  /* Language toggles */
  $$('[data-lang-toggle]').forEach((b) => b.addEventListener('click', () => setLang(lang === 'ar' ? 'en' : 'ar')));

  /* FAQ: one open at a time keeps the list tidy */
  $$('.faq-list details').forEach((d) => {
    d.addEventListener('toggle', () => {
      if (d.open) $$('.faq-list details').forEach((o) => { if (o !== d) o.open = false; });
    });
  });

  /* ------------------------------------------------------------------
     Init
     ------------------------------------------------------------------ */
  document.querySelectorAll('#year, [data-year]').forEach((e) => { e.textContent = String(new Date().getFullYear()); });
  bindContacts();
  captureOriginals();
  setLang(lang, { persist: new URLSearchParams(location.search).has('lang') });
  setupReveal();
  setupCounters();
  setupTilt();
  onScroll();
  if (location.hash === '#book') {
    history.replaceState(null, '', location.pathname + location.search);
    booking.open();
  }
})();
