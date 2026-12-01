/* FranchiseDukan front-end */
(function () {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  // ---------- Preloader ----------
  const pl = $('#preloader');
  const start = performance.now();
  function hidePreloader() {
    if (!pl || pl.classList.contains('skip')) { document.body.classList.remove('loading'); return; }
    const wait = Math.max(0, 1300 - (performance.now() - start));
    setTimeout(() => { pl.classList.add('done'); document.body.classList.remove('loading'); try { sessionStorage.setItem('fd_seen', '1'); } catch (e) {} setTimeout(() => pl.remove(), 1100); }, wait);
  }
  if (document.readyState === 'complete') hidePreloader(); else window.addEventListener('load', hidePreloader);
  setTimeout(hidePreloader, 3000); // safety

  // ---------- Header ----------
  const header = $('#siteHeader'), toTop = $('#toTop');
  const onScroll = () => { const y = scrollY; header && header.classList.toggle('scrolled', y > 10); toTop && toTop.classList.toggle('show', y > 700); };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  toTop && toTop.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));
  const burger = $('#burger');
  burger && burger.addEventListener('click', () => {
    const top = Math.max(0, header.getBoundingClientRect().bottom);
    document.documentElement.style.setProperty('--menu-top', top + 'px');
    document.body.classList.toggle('menu-open');
  });
  $$('.menu a[href^="/"]').forEach(a => a.addEventListener('click', () => { const li = a.parentElement; if (li && li.parentElement && li.parentElement.classList.contains('menu') && $('.dropdown', li)) return; document.body.classList.remove('menu-open'); }));
  $$('.menu > li').forEach(li => { const dd = $('.dropdown', li); if (dd) li.firstElementChild.addEventListener('click', e => { if (innerWidth <= 1080) { e.preventDefault(); li.classList.toggle('open'); } }); });

  // ---------- Accessibility: connect every form label to its field ----------
  let fid = 0;
  $$('.field').forEach(f => {
    const l = $(':scope > label', f), i = $('input:not([type=hidden]):not([type=checkbox]):not([type=radio]),select,textarea', f);
    if (l && i && !l.htmlFor) { if (!i.id) i.id = 'f' + (++fid); l.htmlFor = i.id; }
  });
  $$('input[placeholder]:not([id]):not([aria-label])').forEach(i => i.setAttribute('aria-label', i.placeholder));
  $$('.toolbar select:not([aria-label]),.newsletter input').forEach(i => i.setAttribute('aria-label', i.getAttribute('aria-label') || i.name || 'Select'));

  // ---------- Reveal on scroll ----------
  const io = new IntersectionObserver(entries => entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  $$('.reveal, .stagger, .bcard, .bar, .chart-wrap, .ring-wrap, .lb-row').forEach(el => io.observe(el));

  if (location.hash === '#nofx') $$('.reveal,.stagger,.bcard,.bar,.lb-row,.chart-wrap').forEach(e => e.classList.add('in'));
  // ---------- Counters ----------
  const cio = new IntersectionObserver(entries => entries.forEach(en => {
    if (!en.isIntersecting) return; cio.unobserve(en.target);
    const el = en.target, end = parseFloat(el.dataset.count) || 0, dec = (el.dataset.count.split('.')[1] || '').length, dur = 1800, t0 = performance.now();
    const tick = t => { const p = Math.min(1, (t - t0) / dur), v = end * (1 - Math.pow(1 - p, 3)); el.textContent = dec ? v.toFixed(dec) : Math.round(v).toLocaleString('en-IN'); if (p < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }), { threshold: 0.5 });
  $$('[data-count]').forEach(el => cio.observe(el));

  // Success-rate rings
  const rio = new IntersectionObserver(entries => entries.forEach(en => {
    if (!en.isIntersecting) return; rio.unobserve(en.target);
    const r = en.target, end = Number(r.dataset.ring) || 0, t0 = performance.now();
    const tick = t => { const p = Math.min(1, (t - t0) / 1500), v = end * (1 - Math.pow(1 - p, 3)); r.style.setProperty('--p', v); if (p < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }), { threshold: 0.4 });
  $$('[data-ring]').forEach(el => rio.observe(el));

  // ---------- Tabs ----------
  $$('[data-tabs]').forEach(group => {
    const btns = $$('button', group);
    btns.forEach(b => b.addEventListener('click', () => {
      btns.forEach(x => x.classList.toggle('on', x === b));
      $$('.tab-pane[data-group="' + group.dataset.tabs + '"]').forEach(p => p.classList.toggle('on', p.id === b.dataset.tab));
    }));
  });

  // partner dashboard: category card buttons pick the matching referral tab
  $$('[data-pick-tab]').forEach(a => a.addEventListener('click', () => { const b = $('[data-tab="' + a.dataset.pickTab + '"]'); b && b.click(); }));

  // ---------- Lead source tracking (first touch stored, last touch for referrer) ----------
  const params = new URLSearchParams(location.search);
  let ft = {};
  try { ft = JSON.parse(localStorage.getItem('fd_ft') || '{}'); } catch (e) {}
  const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'];
  if (keys.some(k => params.get(k))) { ft = {}; keys.forEach(k => { if (params.get(k)) ft[k] = params.get(k); }); }
  if (!ft.landing_page) ft.landing_page = location.pathname + location.search;
  if (!ft.referrer && document.referrer && !document.referrer.includes(location.host)) {
    ft.referrer = document.referrer;
    if (!ft.utm_source) { const h = new URL(document.referrer).hostname; ft.utm_source = /google/.test(h) ? 'google' : /facebook|fb\./.test(h) ? 'facebook' : /instagram/.test(h) ? 'instagram' : /bing/.test(h) ? 'bing' : /youtube/.test(h) ? 'youtube' : h; ft.utm_medium = ft.utm_medium || 'organic/referral'; }
  }
  try { localStorage.setItem('fd_ft', JSON.stringify(ft)); } catch (e) {}
  function fillTracking(root = document) { $$('[data-track]', root).forEach(i => { const k = i.dataset.track; i.value = k === 'page_url' ? location.href : (ft[k] || ''); }); }
  fillTracking();

  // ---------- Enquiry modal ----------
  const modal = $('#enquiryModal');
  function openModal(o = {}) {
    if (!modal) return;
    $('#emTitle').textContent = o.title || 'Enquire Now';
    $('#emSub').textContent = o.sub || 'Our franchise expert will call you within 24 hours.';
    $('#emType').value = o.type || 'brand_enquiry';
    $('#emBrand').value = o.brand || ''; $('#emProperty').value = o.property || ''; $('#emResale').value = o.resale || '';
    $('#emInvWrap').style.display = ['property_enquiry', 'resale_enquiry'].includes(o.type) ? 'none' : '';
    modal.classList.add('open'); fillTracking(modal);
    setTimeout(() => { const f = $('input[name=name]', modal); f && f.focus(); }, 300);
    track('open_enquiry', { type: o.type });
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-enquire]');
    if (t) { e.preventDefault(); openModal({ title: t.dataset.title, sub: t.dataset.sub, type: t.dataset.type, brand: t.dataset.brand, property: t.dataset.property, resale: t.dataset.resale }); }
    if (e.target.matches('[data-close]') || e.target.classList.contains('modal')) { const m = e.target.closest('.modal'); m && m.classList.remove('open'); document.body.classList.remove('modal-open'); }
    if (e.target.closest('[data-wa]')) track('whatsapp_click', {});
    if (e.target.closest('a[href^="tel:"]')) track('call_click', {});
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') { $$('.modal.open').forEach(m => m.classList.remove('open')); document.body.classList.remove('modal-open'); } });

  // ---------- Refer & Earn popup ----------
  const rModal = $('#referModal');
  function openRefer(tab, auto) {
    if (!rModal) return;
    tab = tab === 'prop' ? 'prop' : 'inv';
    $$('[data-rm-tab]', rModal).forEach(b => b.classList.toggle('on', b.dataset.rmTab === tab));
    $$('[data-rm-pane]', rModal).forEach(p => p.classList.toggle('on', p.dataset.rmPane === tab));
    $$('.modal.open').forEach(m => m.classList.remove('open'));
    rModal.classList.add('open'); document.body.classList.add('modal-open'); fillTracking(rModal);
    if (!auto && matchMedia('(hover:hover)').matches) setTimeout(() => { const f = $('.rm-pane.on input[name=referrer_name]', rModal); f && f.focus({ preventScroll: true }); }, 300);
    try { localStorage.setItem('fd_refer_seen', '1'); } catch (e) {}
    track('open_referral', { tab });
  }
  window.openRefer = openRefer;
  if (rModal) {
    $$('[data-rm-tab]', rModal).forEach(b => b.addEventListener('click', () => openRefer(b.dataset.rmTab, true)));
    document.addEventListener('click', e => {
      const t = e.target.closest('[data-refer], a[href="#refer"], a[href="#refer-property"], a[href$="#refer"], a[href$="#refer-property"]');
      if (!t) return;
      const href = t.getAttribute('href') || '';
      if (href && !href.startsWith('#') && !href.startsWith(location.pathname + '#') && !t.dataset.refer) return;
      e.preventDefault();
      openRefer(t.dataset.refer || (/property/.test(href) ? 'prop' : 'inv'));
    });
    if (location.hash === '#refer' || location.hash === '#refer-property') setTimeout(() => openRefer(location.hash === '#refer-property' ? 'prop' : 'inv'), 600);
    // Show once per visitor after 20 seconds (not on form/thank-you pages)
    else if (!/thank-you|earn-commission|list-your-brand|contact|admin|partner/.test(location.pathname)) {
      try { if (!localStorage.getItem('fd_refer_seen')) setTimeout(() => { if (!document.querySelector('.modal.open') && !document.body.classList.contains('menu-open')) openRefer('inv', true); }, 20000); } catch (e) {}
    }
  }

  // ---------- Banner carousel ----------
  $$('[data-carousel]').forEach(car => {
    const track = $('.car-track', car), slides = $$('.car-slide', car), dots = $$('.car-dots button', car), bar = $('.car-progress i', car);
    if (slides.length < 2) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const interval = Number(car.dataset.interval) || 5500;
    let i = 0, timer = null, paused = false, startX = 0, dx = 0, dragging = false;
    const go = n => {
      i = (n + slides.length) % slides.length;
      track.style.transform = `translateX(${-i * 100}%)`;
      dots.forEach((d, k) => { d.classList.toggle('on', k === i); d.setAttribute('aria-selected', k === i); });
      slides.forEach((sl, k) => { sl.classList.toggle('active', k === i); sl.setAttribute('aria-hidden', k !== i); $$('a,button', sl).forEach(el => el.tabIndex = k === i ? 0 : -1); });
      restart();
    };
    const restart = () => {
      clearTimeout(timer);
      if (bar) { bar.style.transition = 'none'; bar.style.width = '0'; }
      if (reduce || paused) return;
      requestAnimationFrame(() => requestAnimationFrame(() => { if (bar) { bar.style.transition = `width ${interval}ms linear`; bar.style.width = '100%'; } }));
      timer = setTimeout(() => go(i + 1), interval);
    };
    $('.prev', car).addEventListener('click', () => go(i - 1));
    $('.next', car).addEventListener('click', () => go(i + 1));
    dots.forEach((d, k) => d.addEventListener('click', () => go(k)));
    car.addEventListener('mouseenter', () => { paused = true; restart(); });
    car.addEventListener('mouseleave', () => { paused = false; restart(); });
    car.addEventListener('focusin', () => { paused = true; restart(); });
    car.addEventListener('focusout', () => { paused = false; restart(); });
    car.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') go(i - 1); if (e.key === 'ArrowRight') go(i + 1); });
    car.addEventListener('touchstart', e => { startX = e.touches[0].clientX; dx = 0; dragging = true; paused = true; clearTimeout(timer); track.style.transition = 'none'; }, { passive: true });
    car.addEventListener('touchmove', e => { if (!dragging) return; dx = e.touches[0].clientX - startX; track.style.transform = `translateX(calc(${-i * 100}% + ${dx}px))`; }, { passive: true });
    car.addEventListener('touchend', () => { dragging = false; paused = false; track.style.transition = ''; if (Math.abs(dx) > 50) go(dx < 0 ? i + 1 : i - 1); else go(i); });
    document.addEventListener('visibilitychange', () => { paused = document.hidden; restart(); });
    new IntersectionObserver(es => es.forEach(en => { paused = !en.isIntersecting; restart(); })).observe(car);
    go(0);
  });

  // ---------- Compare brands ----------
  const CMP_MAX = 4;
  let cmp = [];
  try { cmp = JSON.parse(localStorage.getItem('fd_cmp') || '[]'); } catch (e) {}
  const tray = $('#cmpTray');
  const saveCmp = () => { try { localStorage.setItem('fd_cmp', JSON.stringify(cmp)); } catch (e) {} renderCmp(); };
  function renderCmp() {
    $$('[data-compare]').forEach(c => { const on = cmp.some(x => x.id == c.dataset.compare); c.checked = on; const w = c.closest('.cmp-check'); if (w) { w.classList.toggle('on', on); const sp = w.querySelector('span'); if (!sp.dataset.off) sp.dataset.off = sp.textContent; sp.textContent = on ? '✓ Added to compare' : sp.dataset.off; } });
    if (!tray) return;
    const onCmpPage = location.pathname === '/compare';
    tray.classList.toggle('show', cmp.length > 0 && !onCmpPage);
    document.body.classList.toggle('has-cmp', cmp.length > 0 && !onCmpPage);
    $('#cmpChips').innerHTML = cmp.map(x => `<span class="cmp-chip">${x.name.replace(/[<>&]/g, '')}<button type="button" data-cmp-remove="${x.id}" aria-label="Remove">×</button></span>`).join('') + (cmp.length < 2 ? '<span class="cmp-hint">Add 1 more brand</span>' : '');
    const go = $('#cmpGo'); go.href = '/compare?ids=' + cmp.map(x => x.id).join(','); go.classList.toggle('disabled', cmp.length < 2);
  }
  function toast(msg) { let t = $('#fdToast'); if (!t) { t = document.createElement('div'); t.id = 'fdToast'; t.className = 'toast'; document.body.appendChild(t); } t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2600); }
  document.addEventListener('change', e => {
    const c = e.target.closest('[data-compare]'); if (!c) return;
    const id = Number(c.dataset.compare);
    if (c.checked) {
      if (cmp.length >= CMP_MAX) { c.checked = false; toast('You can compare up to 4 brands. Remove one first.'); return; }
      if (!cmp.some(x => x.id === id)) cmp.push({ id, name: c.dataset.name });
      track('add_to_compare', { brand_id: id });
    } else cmp = cmp.filter(x => x.id !== id);
    saveCmp();
  });
  document.addEventListener('click', e => {
    const r = e.target.closest('[data-cmp-remove]'); if (r) { cmp = cmp.filter(x => x.id != r.dataset.cmpRemove); saveCmp(); }
    if (e.target.closest('#cmpClear')) { cmp = []; saveCmp(); }
    const g = e.target.closest('#cmpGo.disabled'); if (g) { e.preventDefault(); toast('Select at least 2 brands to compare.'); }
  });
  // Compare page: picker builds the ids; keep the tray list in sync with what is shown
  const picker = $('#cmpPicker');
  if (picker) {
    picker.addEventListener('submit', e => {
      const ids = [...new Set($$('[data-cmp-slot]', picker).map(s => s.value).filter(Boolean))];
      $('#cmpIds', picker).value = ids.join(',');
      if (ids.length < 2) { e.preventDefault(); toast('Select at least 2 brands to compare.'); }
    });
    $$('[data-cmp-slot]', picker).forEach(s => s.addEventListener('change', () => { if ($$('[data-cmp-slot]', picker).filter(x => x.value).length >= 2) picker.requestSubmit(); }));
    document.body.classList.add('pg-compare');
    const box = picker.closest('details');
    if (box && box.hasAttribute('data-collapse') && innerWidth <= 680) box.open = false;
    const setHdr = () => { const h = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0; document.documentElement.style.setProperty('--hdr-h', h + 'px'); };
    const stick = $('.cmp-stick'), thd = $('.cmp-table thead'), tbd = $('.cmp-table tbody');
    const setStick = () => { if (!stick || !thd) return; const h = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0; stick.classList.toggle('on', innerWidth <= 680 && thd.getBoundingClientRect().bottom < h + 10 && tbd.getBoundingClientRect().bottom > h + 120); };
    addEventListener('scroll', () => { setHdr(); setStick(); }, { passive: true }); addEventListener('resize', () => { setHdr(); setStick(); }); setHdr(); setStick();
    const shown = $$('[data-cmp-slot]', picker).filter(s => s.value).map(s => ({ id: Number(s.value), name: s.options[s.selectedIndex].text }));
    if (shown.length) { cmp = shown; saveCmp(); }
  }
  renderCmp();

  // ---------- Analytics events ----------
  function track(name, data) {
    try { window.gtag && gtag('event', name, data); } catch (e) {}
    try { window.dataLayer && dataLayer.push(Object.assign({ event: name }, data)); } catch (e) {}
    try { if (window.fbq) { if (name === 'generate_lead') fbq('track', 'Lead', data); else if (name === 'whatsapp_click' || name === 'call_click') fbq('track', 'Contact'); } } catch (e) {}
  }
  window.fdTrack = track;

  // ---------- AJAX forms ----------
  $$('form[data-ajax]').forEach(form => form.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = $('button[type=submit], button:not([type])', form); const txt = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = 'Sending…'; }
    fillTracking(form);
    try {
      const hasFile = !!$('input[type=file]', form);
      const body = hasFile ? new FormData(form) : new URLSearchParams(new FormData(form));
      const r = await fetch(form.action, { method: 'POST', body, headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json' } });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) { location.href = j.redirect || '/thank-you'; return; }
      alert(j.error || 'Please check the form and try again.');
    } catch (err) { form.submit(); return; }
    if (btn) { btn.disabled = false; btn.innerHTML = txt; }
  }));

  // ---------- EMI calculator ----------
  $$('[data-emi]').forEach(w => {
    const a = $('[name=emi_amount]', w), r = $('[name=emi_rate]', w), n = $('[name=emi_years]', w);
    const fmt = v => '₹' + Math.round(v).toLocaleString('en-IN');
    const calc = () => {
      const P = +a.value * 100000, R = +r.value / 1200, N = +n.value * 12;
      const emi = R ? P * R * Math.pow(1 + R, N) / (Math.pow(1 + R, N) - 1) : P / N;
      $('[data-o=amount]', w).textContent = a.value + ' L'; $('[data-o=rate]', w).textContent = r.value + '%'; $('[data-o=years]', w).textContent = n.value + ' yrs';
      $('[data-o=emi]', w).textContent = fmt(emi); $('[data-o=interest]', w).textContent = fmt(emi * N - P); $('[data-o=total]', w).textContent = fmt(emi * N);
    };
    [a, r, n].forEach(i => i.addEventListener('input', calc)); calc();
  });

  // ---------- Mascot speech bubble typing ----------
  $$('[data-typed]').forEach(el => {
    let msgs; try { msgs = JSON.parse(el.dataset.typed); } catch (e) { return; }
    let m = 0, i = 0, del = false;
    const step = () => {
      const t = msgs[m];
      el.textContent = t.slice(0, i);
      if (!del && i < t.length) { i++; setTimeout(step, 45); }
      else if (!del) { del = true; setTimeout(step, 2200); }
      else if (i > 0) { i--; setTimeout(step, 18); }
      else { del = false; m = (m + 1) % msgs.length; setTimeout(step, 300); }
    };
    setTimeout(step, document.getElementById('preloader') && !document.getElementById('preloader').classList.contains('skip') ? 3300 : 1400);
  });
  // Peeking helper mascot on inner pages
  const peek = $('#mascotPeek');
  if (peek) setTimeout(() => peek.classList.add('show'), 6000);

  // ---------- Referral earnings calculator ----------
  $$('[data-refcalc]').forEach(w => {
    const n = $('[name=ref_n]', w), f = $('[name=ref_fee]', w);
    const calc = () => {
      $('[data-r=n]', w).textContent = n.value;
      $('[data-r=fee]', w).textContent = '₹' + f.value + ' L';
      const yr = n.value * f.value * 100000 * 0.05 * 12;
      $('[data-r=out]', w).textContent = '₹' + Math.round(yr).toLocaleString('en-IN');
    };
    [n, f].forEach(i => i.addEventListener('input', calc)); calc();
  });

  // ---------- Animated guide video (lazy: only loads on tablet/desktop when visible) ----------
  const isSafari = /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent);
  const saveData = navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || ''));
  $$('.mv').forEach(box => {
    const v = $('video', box); if (!v) return;
    const off = () => box.classList.add('no-video');
    if (isSafari || saveData || !v.canPlayType('video/webm; codecs="vp9"')) return off();
    v.addEventListener('error', off);
    new IntersectionObserver(es => es.forEach(en => {
      if (box.classList.contains('no-video')) return;
      if (en.isIntersecting && box.offsetWidth > 0) {
        if (!v.src) { v.src = v.dataset.src; v.preload = 'auto'; }
        v.play().catch(() => {});
      } else if (v.src) v.pause();
    }), { rootMargin: '200px' }).observe(box);
  });

  // ---------- Thank you page conversion ----------
  if (document.body.dataset.conversion) track('generate_lead', { lead_type: document.body.dataset.conversion });
})();
