/* ============================================================
   AURA CAFÉ & RESTAURANT — Customer Menu App
   3-Level navigation: Sections → Categories → Items
   ============================================================ */

'use strict';

/* ── Helpers ── */
const $ = id => document.getElementById(id);

/* ── State ── */
let menu       = null;   // full parsed menu.json
let lang       = localStorage.getItem('aura-lang') || 'en';
let currentSec = null;   // active section id
let currentCat = null;   // active category id
let searchQ    = '';
let navLevel   = 0;      // 0=sections, 1=categories, 2=items

/* ── i18n helper ── */
const t = (obj, key) => obj[key + '_' + lang] || obj[key + '_en'] || '';

/* ── Image URL helper ── */
function imgSrc(url) {
  return url || '';
}

/* A category may belong to several sections.
   `sections` is the list. `section` is the original single value, still read
   so menus saved before this change keep working. */
function categoryInSection(cat, secId) {
  const ids = Array.isArray(cat.sections) && cat.sections.length
    ? cat.sections
    : (cat.section ? [cat.section] : []);
  return ids.includes(secId);
}

/* An item with no section list is shown in every section its category belongs to.
   A list means it is shown only in those sections. */
function itemInSection(item, secId) {
  if (!secId) return true;
  const picked = Array.isArray(item.sections) ? item.sections.filter(Boolean) : [];
  if (!picked.length) return true;
  return picked.includes(secId);
}

function sectionIdForCategory(catId) {
  const cat = (menu.categories || []).find(c => c.id === catId);
  if (!cat) return null;
  if (Array.isArray(cat.sections) && cat.sections.length) return cat.sections[0];
  return cat.section || null;
}

/* ============================================================
   BOOT
   ============================================================ */
document.addEventListener('DOMContentLoaded', async () => {
  applyLang();
  await loadMenu();
  bindEvents();
  routeFromLocation();
});

/* Open the section or category named in the URL, so a QR code can land
   directly on Delivery:  /?s=delivery  */
function routeFromLocation() {
  if (!menu) return;
  const q = new URLSearchParams(location.search);
  const secId = q.get('s');
  const catId = q.get('c');
  if (catId) {
    currentSec = secId || sectionIdForCategory(catId);
    history.replaceState({ view: 'items', catId, secId: currentSec }, '', location.pathname + location.search);
    showItems(catId, true);
    return;
  }
  if (secId && (menu.sections || []).some(s => s.id === secId)) {
    history.replaceState({ view: 'categories', secId }, '', location.pathname + location.search);
    showCategories(secId, true);
    return;
  }
  showSections(true);
}

/* ── Load menu.json ── */
async function loadMenu() {
  try {
    const res = await fetch('/menu.json?v=' + Date.now());
    if (!res.ok) throw new Error('HTTP ' + res.status);
    menu = await res.json();
    renderFooter();
    renderBranding();
  } catch (err) {
    console.error('Failed to load menu.json:', err);
    $('sec-grid').innerHTML = '<div class="empty"><div class="empty-icon">⚠️</div><p>Could not load menu. Please try again.</p></div>';
  }
}

/* ============================================================
   LANGUAGE
   ============================================================ */
function applyLang() {
  document.documentElement.lang = lang;
  document.body.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === lang);
  });
  const si = $('search-input');
  if (si) si.placeholder = lang === 'ar' ? 'بحث…' : 'Search…';
  const al = $('about-link');
  if (al) al.textContent = lang === 'ar' ? 'من نحن' : 'About';
}

function setLang(newLang) {
  lang = newLang;
  localStorage.setItem('aura-lang', lang);
  applyLang();
  if (navLevel === 0) renderSections();
  else if (navLevel === 1 && currentSec) renderCategories(currentSec);
  else if (navLevel === 2 && currentCat) renderItems(currentCat);
  renderBranding();
  renderFooter();
}

/* ============================================================
   BRANDING
   ============================================================ */
function renderBranding() {
  if (!menu) return;
  const r = menu.restaurant;
  // Navbar brand text (small, alongside logo SVG)
  const bn = $('brand-name'); if (bn) bn.textContent = t(r, 'name');
  const bt = $('brand-tag');  if (bt) bt.textContent = t(r, 'tagline');
  // Footer
  const fb = $('footer-brand'); if (fb) fb.textContent = t(r, 'name');
  // Hero uses the static SVG logo — no text elements to update
}

/* ============================================================
   FOOTER
   ============================================================ */
function renderFooter() {
  if (!menu) return;
  const c = menu.restaurant.contact;
  const items = [];
  if (c.phone)     items.push(`<a class="footer-link" href="tel:${c.phone}"><span>📞</span>${c.phone}</a>`);
  if (c.whatsapp)  items.push(`<a class="footer-link" href="https://wa.me/${c.whatsapp.replace(/\D/g,'')}" target="_blank" rel="noopener"><span>💬</span>WhatsApp</a>`);
  if (c.instagram) items.push(`<a class="footer-link" href="${c.instagram}" target="_blank" rel="noopener"><span>📸</span>Instagram</a>`);
  if (c.facebook)  items.push(`<a class="footer-link" href="${c.facebook}"  target="_blank" rel="noopener"><span>👥</span>Facebook</a>`);
  if (c.tiktok)    items.push(`<a class="footer-link" href="${c.tiktok}"    target="_blank" rel="noopener"><span>🎵</span>TikTok</a>`);
  if (c.maps_url)  items.push(`<a class="footer-link" href="${c.maps_url}"  target="_blank" rel="noopener"><span>📍</span>${t(c,'address')}</a>`);
  else if (t(c,'address')) items.push(`<span class="footer-link"><span>📍</span>${t(c,'address')}</span>`);
  $('footer-contact').innerHTML = items.join('');
}

/* ============================================================
   VIEW SWITCHER
   ============================================================ */
function showView(viewId) {
  ['view-sections','view-categories','view-items'].forEach(id => {
    $(id).style.display = id === viewId ? '' : 'none';
  });
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function updateBackBtn() {
  $('back-btn').classList.toggle('show', navLevel > 0);
}

/* ============================================================
   LEVEL 1 — SECTIONS
   ============================================================ */
function showSections(skipPush) {
  navLevel   = 0;
  currentSec = null;
  currentCat = null;
  updateBackBtn();
  showView('view-sections');
  renderSections();
  if (!skipPush) history.pushState({ view: 'sections' }, '', '/');
}

function renderSections() {
  if (!menu) return;
  const grid    = $('sec-grid');
  const visible = (menu.sections || []).filter(s => s.visible !== false);

  if (!visible.length) {
    grid.innerHTML = '<div class="empty"><div class="empty-icon">📋</div><p>No sections available.</p></div>';
    return;
  }

  const emojis = { 'main-menu': '🍽️', 'delivery': '🛵', 'breakfast': '🌅' };

  grid.innerHTML = visible.map((sec, i) => {
    const name = t(sec, 'name');
    const desc = t(sec, 'description');
    const bg   = sec.image
      ? `<img class="sec-card-bg" src="${imgSrc(sec.image)}" alt="${name}" loading="lazy">`
      : `<div class="sec-card-ph">${emojis[sec.id] || '📋'}</div>`;

    return `
      <div class="sec-card" data-sec="${sec.id}" role="button" tabindex="0"
           aria-label="${name}" style="animation-delay:${i * .07}s">
        ${bg}
        <div class="sec-card-overlay">
          <div class="sec-card-name">${name}</div>
          ${desc ? `<div class="sec-card-desc">${desc}</div>` : ''}
        </div>
        <div class="sec-card-arrow">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </div>
      </div>`;
  }).join('');

  grid.querySelectorAll('.sec-card').forEach(card => {
    card.addEventListener('click', () => showCategories(card.dataset.sec));
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') showCategories(card.dataset.sec);
    });
  });
}

/* ============================================================
   LEVEL 2 — CATEGORIES
   ============================================================ */
function showCategories(secId, skipPush) {
  navLevel   = 1;
  currentSec = secId;
  currentCat = null;
  updateBackBtn();
  showView('view-categories');
  renderCategories(secId);
  if (!skipPush) history.pushState({ view: 'categories', secId }, '', '/?s=' + secId);
}

function renderCategories(secId) {
  if (!menu) return;

  // Section header
  const sec = (menu.sections || []).find(s => s.id === secId);
  if (sec) {
    const icon = $('section-header-icon');
    const emojis = { 'main-menu': '🍽️', 'delivery': '🛵', 'breakfast': '🌅' };
    icon.innerHTML = sec.image
      ? `<img src="${imgSrc(sec.image)}" alt="${t(sec,'name')}" loading="lazy">`
      : emojis[secId] || '📋';
    $('section-header-name').textContent = t(sec, 'name');
    $('section-header-desc').textContent = t(sec, 'description');
  }

  const grid = $('cat-grid');
  const cats = (menu.categories || []).filter(c => categoryInSection(c, secId) && c.visible !== false);

  if (!cats.length) {
    grid.innerHTML = '<div class="empty"><div class="empty-icon">📂</div><p>No categories yet.</p></div>';
    return;
  }

  grid.innerHTML = cats.map((cat, i) => {
    const name  = t(cat, 'name');
    const count = (menu.items || []).filter(it => it.category === cat.id && it.visible !== false && itemInSection(it, secId)).length;
    const img   = cat.image
      ? `<img class="cat-card-bg" src="${imgSrc(cat.image)}" alt="${name}" loading="lazy">`
      : `<div class="cat-card-ph">🍽️</div>`;

    return `
      <div class="cat-card" data-cat="${cat.id}" role="button" tabindex="0"
           aria-label="${name}" style="animation-delay:${i * .06}s">
        ${img}
        <div class="cat-card-overlay">
          <div class="cat-card-name">${name}</div>
          <div class="cat-card-count">${count} ${lang === 'ar' ? 'صنف' : 'item' + (count !== 1 ? 's' : '')}</div>
        </div>
      </div>`;
  }).join('');

  grid.querySelectorAll('.cat-card').forEach(card => {
    card.addEventListener('click', () => showItems(card.dataset.cat));
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') showItems(card.dataset.cat);
    });
  });
}

/* ============================================================
   LEVEL 3 — ITEMS
   ============================================================ */
function showItems(catId, skipPush) {
  navLevel   = 2;
  currentCat = catId;
  updateBackBtn();
  showView('view-items');
  searchQ = '';
  $('search-input').value = '';
  renderItems(catId);
  if (!skipPush) history.pushState({ view: 'items', catId, secId: currentSec }, '', '/?s=' + encodeURIComponent(currentSec || '') + '&c=' + encodeURIComponent(catId));
}

function renderItems(catId) {
  if (!menu) return;
  const cat = (menu.categories || []).find(c => c.id === catId);

  // Category header
  const catImg  = $('items-cat-img');
  const catName = $('items-cat-name');
  if (cat) {
    catName.textContent = t(cat, 'name');
    catImg.innerHTML = cat.image
      ? `<img src="${imgSrc(cat.image)}" alt="${t(cat,'name')}" loading="lazy">`
      : '🍽️';
  }

  const items = (menu.items || []).filter(it => it.category === catId && it.visible !== false && itemInSection(it, currentSec));
  renderItemCards(items);
}

function renderItemCards(items) {
  const grid = $('items-grid');
  const q    = searchQ.toLowerCase().trim();
  const list = q
    ? items.filter(it => t(it,'name').toLowerCase().includes(q) || t(it,'description').toLowerCase().includes(q))
    : items;

  if (!list.length) {
    grid.innerHTML = `<div class="empty"><div class="empty-icon">${q ? '🔍' : '🍽️'}</div><p>${q ? 'No results for "' + q + '"' : (lang === 'ar' ? 'لا توجد أصناف بعد.' : 'No items yet.')}</p></div>`;
    return;
  }

  const cur = lang === 'ar' ? (menu.restaurant.currency_ar || 'ج.م') : (menu.restaurant.currency_en || 'EGP');

  grid.innerHTML = list.map((item, i) => {
    const name   = t(item, 'name');
    const desc   = t(item, 'description');
    const hasVid = item.video_url && item.video_url.trim();

    const imgStyles = [];
    if (item.image_position) imgStyles.push(`object-position:${item.image_position}`);
    if (item.image_zoom && parseFloat(item.image_zoom) !== 1) imgStyles.push(`transform:scale(${item.image_zoom});transform-origin:center`);
    const imgHtml = item.image
      ? `<img src="${imgSrc(item.image)}" alt="${name}" loading="lazy" style="${imgStyles.join(';')}">`
      : `<div class="item-card-img-ph">🍽️</div>`;

    // Centered play button — visual indicator only
    const playBtn = hasVid
      ? `<div class="item-card-video-btn">
           <div class="item-card-play-circle">
             <svg width="14" height="14" viewBox="0 0 24 24" fill="white">
               <polygon points="5,3 19,12 5,21"/>
             </svg>
           </div>
         </div>`
      : '';

    const badges = [];
    if (item.featured) badges.push('<span class="badge badge-featured">★ Featured</span>');

    return `
      <div class="item-card" data-id="${item.id}"
           style="animation-delay:${i * .05}s"
           role="button" tabindex="0" aria-label="${name}">
        <div class="item-card-img">
          ${imgHtml}${playBtn}
        </div>
        <div class="item-card-body">
          <div>
            <div class="item-card-name">${name}</div>
            ${desc ? `<div class="item-card-desc">${desc}</div>` : ''}
          </div>
          <div class="item-card-footer">
            <span class="item-card-price">${item.price} <span class="item-card-price-cur">${cur}</span></span>
            <div style="display:flex;gap:4px;flex-wrap:wrap">${badges.join('')}</div>
          </div>
        </div>
      </div>`;
  }).join('');

  grid.querySelectorAll('.item-card').forEach(card => {
    card.addEventListener('click', () => openDetail(card.dataset.id));
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') openDetail(card.dataset.id);
    });
  });
}

/* ============================================================
   ITEM DETAIL — bottom sheet
   ============================================================ */
function openDetail(itemId) {
  if (!menu) return;
  const item = menu.items.find(i => i.id === itemId);
  if (!item) return;

  const name = t(item, 'name');
  const desc = t(item, 'description');
  const cur  = lang === 'ar' ? (menu.restaurant.currency_ar || 'ج.م') : (menu.restaurant.currency_en || 'EGP');

  // Image
  const detailStyles = [];
  if (item.image_position) detailStyles.push(`object-position:${item.image_position}`);
  if (item.image_zoom && parseFloat(item.image_zoom) !== 1) detailStyles.push(`transform:scale(${item.image_zoom});transform-origin:center`);
  $('detail-img-wrap').innerHTML = item.image
    ? `<img src="${imgSrc(item.image)}" alt="${name}" style="${detailStyles.join(';')}">`
    : `<div class="detail-img-ph">🍽️</div>`;

  // Badges
  const badges = [];
  if (item.featured) badges.push('<span class="badge badge-featured">★ Featured</span>');
  if (item.video_url && item.video_url.trim()) badges.push('<span class="badge badge-video">▶ Video</span>');
  $('detail-badges').innerHTML = badges.join('');

  $('detail-name').textContent  = name;
  $('detail-desc').textContent  = desc;
  $('detail-price').textContent = item.price + ' ' + cur;

  // Video (lazy embed)
  const vidEl = $('detail-video');
  if (item.video_url && item.video_url.trim()) {
    vidEl.style.display = '';
    const ytId = extractYouTubeId(item.video_url);
    if (ytId) {
      const thumb = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
      vidEl.innerHTML = `
        <div class="detail-video-thumb" id="vid-thumb">
          <img src="${thumb}" alt="Video thumbnail">
          <div class="detail-video-play" id="vid-play">
            <div class="detail-video-play-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="#0D1B2A">
                <polygon points="5,3 19,12 5,21"/>
              </svg>
            </div>
          </div>
        </div>
        <p class="detail-video-label">${lang === 'ar' ? 'اضغط لمشاهدة الفيديو' : 'Tap to watch video'}</p>`;
      $('vid-thumb').addEventListener('click', () => {
        vidEl.innerHTML = `<iframe src="https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0" allowfullscreen allow="autoplay; encrypted-media"></iframe>`;
      });
    } else {
      vidEl.innerHTML = `<a class="footer-link" href="${item.video_url}" target="_blank" rel="noopener">▶ Watch Video</a>`;
    }
  } else {
    vidEl.style.display = 'none';
    vidEl.innerHTML = '';
  }

  // Open
  const overlay = $('detail-overlay');
  overlay.style.display = 'flex';
  requestAnimationFrame(() => overlay.classList.add('open'));
  document.body.style.overflow = 'hidden';
}

function closeDetail() {
  const overlay = $('detail-overlay');
  overlay.classList.remove('open');
  setTimeout(() => {
    overlay.style.display = 'none';
    document.body.style.overflow = '';
    // Stop video playback
    const vidEl = $('detail-video');
    if (vidEl) vidEl.innerHTML = '';
  }, 260);
}

function extractYouTubeId(url) {
  if (!url) return null;
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

/* ============================================================
   BACK NAVIGATION
   ============================================================ */
function goBack() {
  if (navLevel === 2) showCategories(currentSec);
  else if (navLevel === 1) showSections();
}

window.addEventListener('popstate', e => {
  const s = e.state;
  if (!s || s.view === 'sections') {
    showSections(true);
  } else if (s.view === 'categories') {
    currentSec = s.secId;
    showCategories(s.secId, true);
  } else if (s.view === 'items') {
    currentSec = s.secId;
    showItems(s.catId, true);
  }
});

/* ============================================================
   EVENTS
   ============================================================ */
function bindEvents() {
  // Language
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => setLang(btn.dataset.lang));
  });

  // Back
  $('back-btn').addEventListener('click', goBack);

  // Detail close (X button)
  $('detail-close').addEventListener('click', closeDetail);

  // Backdrop click closes detail — stop propagation inside sheet
  $('detail-overlay').addEventListener('click', e => {
    if (e.target === $('detail-overlay')) closeDetail();
  });
  $('detail-sheet').addEventListener('click', e => e.stopPropagation());

  // Escape key
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeDetail();
  });

  // Search
  $('search-input').addEventListener('input', e => {
    searchQ = e.target.value;
    if (currentCat && menu) {
      const items = menu.items.filter(it => it.category === currentCat && it.visible !== false && itemInSection(it, currentSec));
      renderItemCards(items);
    }
  });
}
