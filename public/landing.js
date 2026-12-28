/* ============================================================
   PRINCEWORDHUB — LANDING PAGE JS  (v5)
   - Live stats under Home (no separate Live page)
   - Modern SVG icons (Why cards, gallery, buttons, footer)
   - FAQ + How It Works aligned to multi-tier platform
   ============================================================ */

const LANDING_SUPABASE_URL = "https://eapqhsewqefusmefezvb.supabase.co";
const LANDING_SUPABASE_ANON_KEY = "sb_publishable_r579OoDM_3o29UumPSoihw_JEo3niob";
const landingClient = supabase.createClient(LANDING_SUPABASE_URL, LANDING_SUPABASE_ANON_KEY);

/* ---------- Helpers ---------- */
function lescape(s) {
  return String(s || '')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/* ---------- SVG icon system (stroke icons, currentColor) ---------- */
const LP_SVG_PATHS = {
  wallet:   '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  book:     '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  zap:      '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  chart:    '<line x1="6" y1="20" x2="6" y2="16"/><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/>',
  award:    '<circle cx="12" cy="8" r="6"/><path d="M15.5 12.9 17 22l-5-3-5 3 1.5-9.1"/>',
  users:    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  bag:      '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  bell:     '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  send:     '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  message:  '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  mail:     '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  lock:     '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  sparkles: '<path d="M12 3l1.9 5.8L20 10l-6.1 1.2L12 17l-1.9-5.8L4 10l6.1-1.2L12 3z"/>'
};

const LP_EMOJI_TO_ICON = {
  '💰':'wallet','💵':'wallet','💸':'wallet','🪙':'wallet',
  '📚':'book','📖':'book','🎓':'book',
  '⚡':'zap','🔔':'bell',
  '📊':'chart','📈':'chart',
  '🏆':'award','🥇':'award','🎯':'award',
  '🤝':'users','👥':'users','👤':'users',
  '🛍️':'bag','🛒':'bag','📦':'bag',
  '📲':'send','✈️':'send',
  '💬':'message','💭':'message',
  '✉️':'mail','📧':'mail',
  '🔒':'lock','🔐':'lock',
  '✨':'sparkles'
};

function lpIcon(name, size = 22) {
  const p = LP_SVG_PATHS[name] || LP_SVG_PATHS.sparkles;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

function lpIconForEmoji(emoji, fallbackIdx = 0, size = 26) {
  const key = String(emoji || '').trim();
  const mapped = LP_EMOJI_TO_ICON[key];
  const fallback = ['wallet','book','zap','chart','award','users'][fallbackIdx % 6];
  return lpIcon(mapped || fallback, size);
}

/* ---------- Tier metadata ---------- */
const LP_TIER_LABELS = {
  starter:'Starter (Bronze)', silver:'Silver', gold:'Gold',
  platinum:'Platinum', diamond:'Diamond', sovereign:'Sovereign'
};
const LP_TIER_CEILINGS = {
  starter:284000, silver:426000, gold:710000,
  platinum:1420000, diamond:3550000, sovereign:7100000
};
const LP_TIER_JACKPOTS = {
  starter:180000, silver:270000, gold:450000,
  platinum:900000, diamond:2250000, sovereign:4500000
};
const LP_TIER_CLASS = { starter:1, silver:2, gold:3, platinum:4, diamond:5, sovereign:6 };
const LP_TIER_CLASS_TITLE = { starter:'Fundamentals', silver:'Building', gold:'Growth', platinum:'Pro', diamond:'Expert', sovereign:'Master' };
const LP_TIER_TOPICS = {
  starter:   ['Money mindset','Networking basics','How the platform works','Goal setting','Community awareness'],
  silver:    ['Build your team','Sales fundamentals','Communication skills','Referral mastery','1-on-1 outreach'],
  gold:      ['Advanced networking','Leadership basics','Marketing fundamentals','Content creation','Building a movement'],
  platinum:  ['Advanced sales','AI analytics & automation','Team management','Delegation strategies','Scaling systems'],
  diamond:   ['Multi-tier leadership','Teaching to teach','Systems design','Large team operations','Advanced delegation'],
  sovereign: ['Mentorship at scale','Platform strategy','Curriculum design','Legacy building','Global leadership']
};

function lp_tierLabel(t) { return LP_TIER_LABELS[t] || t; }
function lp_ceiling(t) { return LP_TIER_CEILINGS[t] || 0; }
function lp_jackpot(t) { return LP_TIER_JACKPOTS[t] || 0; }

/* ---------- Page registry (Live moved under Home) ---------- */
const LP_PAGES = [
  { id:'hero',    label:'Home' },
  { id:'why',     label:'Why Join' },
  { id:'plans',   label:'Plans' },
  { id:'classes', label:'Classes' },
  { id:'how',     label:'How It Works' },
  { id:'results', label:'Results' },
  { id:'faq',     label:'FAQ' },
  { id:'start',   label:'Get Started' }
];

let _lpCurrentPage = 'hero';
let _lpContent = null;
let _lpLiveInterval = null;

/* ---------- Fetch live stats ---------- */
async function lpStats() {
  const { data, error } = await landingClient.rpc('public_landing_stats');
  if (error || !data) {
    return { members:0, active_users:0, galaxies:0, products:0, rush_hours_done:0, total_paid_out:0, week_joins:0, tier_counts:{} };
  }
  return data;
}

/* ---------- Pills / page switching ---------- */
function lpRenderPills() {
  const pills = document.getElementById('lpPills');
  if (!pills) return;
  pills.innerHTML = LP_PAGES.map(s => `
    <button class="lp-pill" type="button" data-target="${s.id}" onclick="lpShowPage('${s.id}', true)">
      ${lescape(s.label)}
    </button>
  `).join('');
}
function lpUpdateActivePill(id) {
  document.querySelectorAll('.lp-pill').forEach(p =>
    p.classList.toggle('active', p.dataset.target === id)
  );
}
function lpShowPage(id, pushHistory) {
  if (!LP_PAGES.find(p => p.id === id)) id = 'hero';
  _lpCurrentPage = id;
  document.querySelectorAll('.lp-sec').forEach(s => {
    s.classList.toggle('lp-sec-active', s.dataset.page === id);
  });
  lpUpdateActivePill(id);
  if (pushHistory && location.hash !== '#' + id) {
    history.pushState({ page: id }, '', '#' + id);
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}
window.addEventListener('popstate', () => {
  const id = (location.hash || '#hero').replace('#', '');
  lpShowPage(LP_PAGES.find(p => p.id === id) ? id : 'hero', false);
});

/* ---------- Common builders ---------- */
function lpPrevNext(currentId) {
  const idx = LP_PAGES.findIndex(s => s.id === currentId);
  const prev = idx > 0 ? LP_PAGES[idx - 1] : null;
  const next = idx < LP_PAGES.length - 1 ? LP_PAGES[idx + 1] : null;
  return `
    <div class="lp-prevnext">
      ${prev ? `<button class="lp-prevnext-btn" type="button" onclick="lpShowPage('${prev.id}', true)">← ${lescape(prev.label)}</button>` : '<span></span>'}
      ${next ? `<button class="lp-prevnext-btn lp-prevnext-next" type="button" onclick="lpShowPage('${next.id}', true)">Next: ${lescape(next.label)} →</button>` : '<span></span>'}
    </div>
  `;
}

function lpSectionHeader(kicker, title) {
  return `
    <div class="lp-sec-head">
      <div class="lp-kicker">${lescape(kicker)}</div>
      <h2 class="lp-sec-title">${lescape(title)}</h2>
    </div>
  `;
}

function lpGalleryTiles(gallery) {
  const tiles = [
    { key:'academy',  icon:'book',    title:'Academy',       text:'AI, sales & marketing training' },
    { key:'products', icon:'bag',     title:'Products',      text:'Sell ebooks & courses' },
    { key:'team',     icon:'users',   title:'Team Tree',     text:'See your downline live' },
    { key:'rush',     icon:'zap',     title:'Rush Hour',      text:'Cycle reset & repeat' },
    { key:'withdraw', icon:'wallet',  title:'Withdrawals',   text:'Fast bank payouts' },
    { key:'notify',   icon:'bell',    title:'Notifications', text:'Instant earnings alerts' }
  ];
  return `
    <div class="lp-gallery">
      ${tiles.map(t => {
        const custom = gallery && gallery[t.key];
        if (custom) return `<div class="lp-tile lp-tile-image"><img src="${lescape(custom)}" alt="${lescape(t.title)}" /><div class="lp-tile-label">${lescape(t.title)}</div></div>`;
        return `<div class="lp-tile">
          <div class="lp-tile-icon" style="color:var(--lp-green);display:flex;justify-content:center;margin-bottom:8px">${lpIcon(t.icon, 32)}</div>
          <div class="lp-tile-title">${lescape(t.title)}</div>
          <div class="lp-tile-text">${lescape(t.text)}</div>
        </div>`;
      }).join('')}
    </div>
  `;
}

function lpLadderChart() {
  const ladder = [
    { label:'L1', pct:27.7778 }, { label:'L2', pct:22.2222 }, { label:'L3', pct:13.8889 },
    { label:'L4', pct:9.7222 },  { label:'L5', pct:5.2083 },  { label:'L6', pct:15.625 }
  ];
  const max = 27.7778;
  return `
    <div class="lp-chart">
      <div class="lp-chart-title">Payout ladder — 90% of every registration split across 6 uplines</div>
      <div class="lp-chart-bars">
        ${ladder.map(r => `
          <div class="lp-chart-row">
            <div class="lp-chart-label">${r.label}</div>
            <div class="lp-chart-track"><div class="lp-chart-fill" style="width:${(r.pct / max * 100).toFixed(1)}%"></div></div>
            <div class="lp-chart-val">${r.pct.toFixed(2)}%</div>
          </div>
        `).join('')}
      </div>
      <div class="lp-chart-note">Sum = 94.44% of pool · 5.56% → platform. L6 is the jackpot level.</div>
    </div>
  `;
}

function lpFooter(c) {
  return `
    <footer class="lp-footer">
      <div class="lp-container">
        <div class="lp-footer-grid">
          <div>
            <div class="lp-footer-brand">
              <span class="lp-brand-badge" style="width:36px;height:36px;font-size:16px">P</span>
              <span>PrinceWordHub</span>
            </div>
            <p class="lp-footer-desc">${lescape(c.footer_text || 'Learn. Grow. Earn. A community-driven academy where members build teams, sell real products, and get paid.')}</p>
          </div>
          <div>
            <div class="lp-footer-h">Navigation</div>
            <ul class="lp-footer-links">
              <li><a href="#hero" onclick="lpShowPage('hero', true); return false;">Home</a></li>
              <li><a href="#plans" onclick="lpShowPage('plans', true); return false;">Plans</a></li>
              <li><a href="#classes" onclick="lpShowPage('classes', true); return false;">Classes</a></li>
              <li><a href="#how" onclick="lpShowPage('how', true); return false;">How It Works</a></li>
              <li><a href="#faq" onclick="lpShowPage('faq', true); return false;">FAQ</a></li>
            </ul>
          </div>
          <div>
            <div class="lp-footer-h">Start a conversation</div>
            <p class="lp-footer-desc">Reach us directly for support, questions, or onboarding.</p>
            ${c.telegram_link ? `<a class="lp-footer-cta" href="${lescape(c.telegram_link)}" target="_blank" rel="noopener"><span style="display:inline-flex;align-items:center;gap:6px">${lpIcon('send',16)}<span>Chat on Telegram</span></span></a>` : ''}
            ${c.whatsapp_link ? `<a class="lp-footer-cta lp-footer-cta-2" href="${lescape(c.whatsapp_link)}" target="_blank" rel="noopener"><span style="display:inline-flex;align-items:center;gap:6px">${lpIcon('message',16)}<span>Chat on WhatsApp</span></span></a>` : ''}
            ${c.contact_email ? `<a class="lp-footer-cta lp-footer-cta-3" href="mailto:${lescape(c.contact_email)}"><span style="display:inline-flex;align-items:center;gap:6px">${lpIcon('mail',16)}<span>${lescape(c.contact_email)}</span></span></a>` : ''}
          </div>
        </div>
        <div class="lp-footer-bottom">
          <span>${lescape(c.copyright_text || '© 2026 PrinceWordHub. All rights reserved.')}</span>
          <span class="lp-footer-links-inline">
            <a href="#" onclick="landingGoLegal('terms'); return false;">Terms</a> ·
            <a href="#" onclick="landingGoLegal('privacy'); return false;">Privacy</a> ·
            <a href="#" onclick="landingGoLegal('how'); return false;">How It Works</a>
          </span>
        </div>
      </div>
    </footer>
  `;
}

/* ---------- Live stats updater ---------- */
function updateLiveStats(s) {
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  set('live-members', s.members);
  set('live-active', s.active_users);
  set('live-galaxies', s.galaxies);
  set('live-products', s.products);
  set('live-rush', s.rush_hours_done);
  set('live-paid', '₦' + Number(s.total_paid_out).toLocaleString());
}

/* ============================================================
   RENDER
   ============================================================ */
async function renderLanding() {
  const root = document.getElementById('lpSections');
  if (!root) return;

  const [rowRes, tierRes] = await Promise.all([
    landingClient.from('settings').select('value').eq('key','landing_content').single(),
    landingClient.from('settings').select('value').eq('key','tier_amounts').single()
  ]);
  const c = (rowRes && rowRes.data && rowRes.data.value) || {};
  const tierAmounts = (tierRes && tierRes.data && tierRes.data.value) || {
    starter:20000, silver:30000, gold:50000, platinum:100000, diamond:250000, sovereign:500000
  };
  _lpContent = c;

  if (c.enabled === false) {
    document.getElementById('landingScreen').classList.add('hidden');
    document.getElementById('authScreen').classList.remove('hidden');
    return;
  }

  /* Branding */
  if (c.logo_url) {
    const badge = document.getElementById('lpBrandBadge');
    if (badge) badge.innerHTML = `<img src="${lescape(c.logo_url)}" alt="Logo" style="width:100%;height:100%;object-fit:cover;border-radius:inherit" />`;
  }

  const strip = document.getElementById('lpTaglineStrip');
  if (strip) {
    const lines = (Array.isArray(c.tagline_strip) && c.tagline_strip.length)
      ? c.tagline_strip : ['Learn. Grow. Earn.'];
    strip.textContent = lines[0];
  }

  const bubble = document.getElementById('lpChatBubble');
  if (bubble) {
    const link = c.telegram_link || c.whatsapp_link || '';
    if (!link) bubble.style.display = 'none';
    else {
      bubble.href = link;
      bubble.innerHTML = lpIcon(c.telegram_link ? 'message' : 'send', 26);
    }
  }

  const stats = await lpStats();

  /* Shared live pieces */
  const weekCard = stats.week_joins > 0 ? `
    <div class="lp-stat-box" style="margin-top:16px;text-align:center;border-color:rgba(34,197,94,.35);background:rgba(34,197,94,.06)">
      <div class="lp-stat-num" style="color:var(--lp-green)">+${stats.week_joins}</div>
      <div class="lp-stat-lbl">${stats.week_joins === 1 ? 'new member this week' : 'new members this week'}</div>
    </div>
  ` : '';

  const tierBreakdown = (stats.tier_counts && Object.keys(stats.tier_counts).length > 0)
    ? `<div style="margin-top:20px;text-align:center">
         <div class="lp-kicker" style="margin-bottom:12px">TIER BREAKDOWN</div>
         <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px">
           ${Object.entries(stats.tier_counts).filter(([k,v]) => v > 0).map(([tier, cnt]) => `
             <span style="padding:6px 14px;border-radius:999px;background:#ffffff;border:1px solid var(--lp-border);font-size:12px;font-weight:700;color:var(--lp-text)">
               ${lescape(lp_tierLabel(tier))}: ${cnt}
             </span>
           `).join('')}
         </div>
       </div>` : '';

  /* ---------- HERO + LIVE (combined Home page) ---------- */
  const heroSection = `
    <section class="lp-sec lp-sec-hero" data-page="hero">
      <div class="lp-container">
        <div class="lp-hero-split">
          <div class="lp-hero-left">
            <div class="lp-kicker">${lescape(c.kicker || 'YOUR DIGITAL ACADEMY + COMMUNITY')}</div>
            <h1 class="lp-headline">${lescape(c.headline || 'PrinceWordHub — Learn. Grow. Earn.')}</h1>
            <p class="lp-sub">${lescape(c.subheadline || 'Turn your network into daily income. Build a team, sell real products, get paid.')}</p>
            <div class="lp-hero-btns">
              <button class="lp-cta" type="button" onclick="landingGoSignup()">${lescape(c.hero_cta_text || 'Create Free Account')} →</button>
              <button class="lp-cta-ghost" type="button" onclick="landingGoLogin()">Sign In</button>
            </div>
            ${Array.isArray(c.platforms) && c.platforms.length ? `
              <div class="lp-platforms">
                <span class="lp-platforms-label">Active on:</span>
                ${c.platforms.map(p => `<span class="lp-platform-pill">${lescape(p)}</span>`).join('')}
              </div>
            ` : `
              <div class="lp-platforms">
                <span class="lp-platforms-label">Find us on:</span>
                <span class="lp-platform-pill">Telegram</span>
                <span class="lp-platform-pill">WhatsApp</span>
                <span class="lp-platform-pill">Instagram</span>
              </div>
            `}
          </div>
          <div class="lp-hero-right">
            <div class="lp-hero-visual">
              <div class="lp-hero-visual-top">
                <div class="lp-hero-visual-dot"></div>
                <div class="lp-hero-visual-dot"></div>
                <div class="lp-hero-visual-dot"></div>
              </div>
              <div class="lp-hero-visual-body">
                <div class="lp-hero-visual-bar" style="width:75%"></div>
                <div class="lp-hero-visual-bar" style="width:50%"></div>
                <div class="lp-hero-visual-bar" style="width:88%"></div>
                <div class="lp-hero-visual-card">
                  <div class="lp-hero-visual-k">Wallet</div>
                  <div class="lp-hero-visual-v">₦48,000</div>
                </div>
                <div class="lp-hero-visual-card lp-hero-visual-card-2">
                  <div class="lp-hero-visual-k">Direct Team</div>
                  <div class="lp-hero-visual-v">6</div>
                </div>
              </div>
              ${c.hero_image ? `<img src="${lescape(c.hero_image)}" class="lp-hero-visual-img" alt="" />` : ''}
            </div>
          </div>
        </div>

        <!-- LIVE PLATFORM — moved under Home -->
        <div style="margin-top:56px;padding-top:36px;border-top:1px solid var(--lp-border)">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px">
            <span style="width:10px;height:10px;border-radius:50%;background:#22c55e;display:inline-block"></span>
            <div class="lp-kicker" style="margin-bottom:0">LIVE PLATFORM</div>
          </div>
          <h2 class="lp-sec-title" style="font-size:24px">Platform in Motion</h2>
          <p style="font-size:14px;color:var(--lp-muted);margin-bottom:20px;line-height:1.6;max-width:640px">
            Real numbers — updated live as members join and Galaxies fill.
          </p>

          <div class="lp-stats-row">
            <div class="lp-stat-box"><div class="lp-stat-num" id="live-members">${stats.members}</div><div class="lp-stat-lbl">Members</div></div>
            <div class="lp-stat-box"><div class="lp-stat-num" id="live-active">${stats.active_users}</div><div class="lp-stat-lbl">Active Users</div></div>
            <div class="lp-stat-box"><div class="lp-stat-num" id="live-galaxies">${stats.galaxies}</div><div class="lp-stat-lbl">Active Galaxies</div></div>
            <div class="lp-stat-box"><div class="lp-stat-num" id="live-products">${stats.products}</div><div class="lp-stat-lbl">Products</div></div>
            <div class="lp-stat-box"><div class="lp-stat-num" id="live-rush">${stats.rush_hours_done}</div><div class="lp-stat-lbl">Rush Hours Done</div></div>
            <div class="lp-stat-box"><div class="lp-stat-num" id="live-paid">₦${Number(stats.total_paid_out).toLocaleString()}</div><div class="lp-stat-lbl">Paid to Members</div></div>
          </div>

          ${weekCard}
          ${tierBreakdown}

          <div style="text-align:center;margin-top:20px">
            <button class="lp-cta" type="button" onclick="landingGoSignup()">Join Now →</button>
          </div>
        </div>

        ${lpPrevNext('hero')}
      </div>
    </section>
  `;

  /* ---------- WHY JOIN ---------- */
  const whyCards = (Array.isArray(c.benefits) && c.benefits.length)
    ? c.benefits
    : [
        { icon:'💰', title:'Two income streams', text:'Earn from network overrides + product sales.' },
        { icon:'📚', title:'Real academy', text:'AI training, sales skills, ebooks, webinars.' },
        { icon:'⚡', title:'Rush Hour cycles', text:'Complete your Galaxy, reset, earn again.' },
        { icon:'📊', title:'Transparent ledger', text:'Every naira tracked and visible.' },
        { icon:'🏆', title:'Multiple tiers', text:'Own Bronze + Silver + Gold — earn from all of them at once.' },
        { icon:'🤝', title:'Own your community', text:'Your team stays with you as you grow across tiers.' }
      ];

  const whySection = c.show_benefits !== false ? `
    <section class="lp-sec" data-page="why">
      <div class="lp-container">
        ${lpSectionHeader('WHY JOIN', 'Why members love PrinceWordHub')}
        <div class="lp-why-grid">
          ${whyCards.map((b, i) => `
            <div class="lp-why-card">
              <div class="lp-why-num">0${i + 1}</div>
              <div class="lp-why-icon" style="color:var(--lp-green);display:flex;align-items:center">${lpIconForEmoji(b.icon, i, 28)}</div>
              <div class="lp-why-title">${lescape(b.title || '')}</div>
              <div class="lp-why-text">${lescape(b.text || '')}</div>
            </div>
          `).join('')}
        </div>
        ${lpPrevNext('why')}
      </div>
    </section>
  ` : '';

  /* ---------- PLANS ---------- */
  const publicTiers = ['starter', 'silver', 'gold'];
  const gatedTiers  = ['platinum', 'diamond', 'sovereign'];

  const buildPlanCard = (t, isPublic) => {
    const price = Number(tierAmounts[t] || 0);
    const clsNum = LP_TIER_CLASS[t];
    const clsTitle = LP_TIER_CLASS_TITLE[t];
    const featured = (t === 'gold');

    return `
      <div class="lp-plan ${featured ? 'lp-plan-featured' : ''}" style="${isPublic ? '' : 'opacity:.92'}">
        ${featured ? '<div class="lp-plan-badge">Popular</div>' : ''}
        ${!isPublic ? `<div class="lp-plan-badge" style="background:linear-gradient(135deg,#6b7280,#4b5563);display:inline-flex;align-items:center;gap:4px">${lpIcon('lock',12)} Locked</div>` : ''}
        <div class="lp-plan-name">CLASS ${clsNum} · ${lescape(lp_tierLabel(t)).toUpperCase()}</div>
        <div class="lp-plan-price">₦${price.toLocaleString()}</div>
        <div class="lp-plan-meta">${isPublic ? `Full cycle ceiling ₦${lp_ceiling(t).toLocaleString()}` : 'Unlock after completing Gold Rush Hour'}</div>
        <ul class="lp-plan-list">
          <li><b>${lescape(clsTitle)}</b> — Class ${clsNum} curriculum</li>
          <li>L6 jackpot: ₦${lp_jackpot(t).toLocaleString()}</li>
          <li>Network overrides L1–L6</li>
          <li>${isPublic ? 'Registration renewal at Rush Hour' : 'Full amount + renewal at upgrade'}</li>
        </ul>
        ${isPublic
          ? `<button class="lp-plan-btn" type="button" onclick="landingGoSignup()">Join ${lescape(lp_tierLabel(t))}</button>`
          : `<button class="lp-plan-btn" type="button" style="background:#6b7280;cursor:not-allowed" disabled>Complete Gold to Unlock</button>`}
      </div>
    `;
  };

  const plansSection = c.show_tiers !== false ? `
    <section class="lp-sec lp-sec-alt" data-page="plans">
      <div class="lp-container">
        ${lpSectionHeader('MEMBERSHIP PLANS', 'Six classes. One earning structure.')}
        <p style="font-size:15px;color:var(--lp-muted);margin-bottom:20px;line-height:1.6;max-width:640px">
          Start with any of the <b>three public tiers</b> — join today, earn from day one.
        </p>
        <div class="lp-plans">
          ${publicTiers.map(t => buildPlanCard(t, true)).join('')}
        </div>

        <div style="margin-top:40px;padding-top:32px;border-top:1px solid var(--lp-border)">
          <div class="lp-kicker">ADVANCED TIERS</div>
          <h3 class="lp-sec-title" style="font-size:22px">The Elite Classes</h3>
          <p style="font-size:14px;color:var(--lp-muted);margin-bottom:20px;line-height:1.6;max-width:640px">
            Locked tiers unlock after completing your Gold Rush Hour. Pay the full amount at upgrade + registration renewal to enter.
          </p>
          <div class="lp-plans">
            ${gatedTiers.map(t => buildPlanCard(t, false)).join('')}
          </div>
        </div>

        <div style="margin-top:40px;padding-top:32px;border-top:1px solid var(--lp-border)">
          <div class="lp-kicker">EARNINGS BY LEVEL</div>
          <h3 class="lp-sec-title" style="font-size:22px">How the earnings add up — Starter example</h3>
          <div class="lp-chart">
            <div class="lp-chart-row"><div class="lp-chart-label">L1</div><div style="font-size:12px;color:var(--lp-muted)">2 people × ₦5,000</div><div class="lp-chart-val">₦10,000</div></div>
            <div class="lp-chart-row"><div class="lp-chart-label">L2</div><div style="font-size:12px;color:var(--lp-muted)">4 people × ₦4,000</div><div class="lp-chart-val">₦16,000</div></div>
            <div class="lp-chart-row"><div class="lp-chart-label">L3</div><div style="font-size:12px;color:var(--lp-muted)">8 people × ₦2,500</div><div class="lp-chart-val">₦20,000</div></div>
            <div class="lp-chart-row"><div class="lp-chart-label">L4</div><div style="font-size:12px;color:var(--lp-muted)">16 people × ₦1,750</div><div class="lp-chart-val">₦28,000</div></div>
            <div class="lp-chart-row"><div class="lp-chart-label">L5</div><div style="font-size:12px;color:var(--lp-muted)">32 people × ₦937.50</div><div class="lp-chart-val">₦30,000</div></div>
            <div class="lp-chart-row"><div class="lp-chart-label">L6</div><div style="font-size:12px;color:var(--lp-muted)">64 people × ₦2,812.50</div><div class="lp-chart-val" style="color:var(--lp-green);font-weight:800">₦180,000</div></div>
            <div class="lp-chart-note" style="font-weight:800;color:var(--lp-green);font-size:13px;margin-top:12px">Full cycle total: ₦284,000 · Other tiers scale proportionally</div>
          </div>
        </div>

        <div class="lp-footnote">You can upgrade only at Rush Hour — pay the full amount of the next tier + registration renewal. Your old tier stays active and keeps earning.</div>
        ${lpPrevNext('plans')}
      </div>
    </section>
  ` : '';

  /* ---------- CLASSES ---------- */
  const classesSection = `
    <section class="lp-sec" data-page="classes">
      <div class="lp-container">
        ${lpSectionHeader('THE CURRICULUM', 'Six classes. One path from beginner to master.')}
        <p style="font-size:15px;color:var(--lp-muted);margin-bottom:28px;line-height:1.6;max-width:680px">
          Each tier is a class. Start with Class 1 and progress through the levels — every class covers specific skills that take you from beginner to expert. Higher tiers unlock after completing lower classes and Rush Hours.
        </p>
        <div class="lp-plans">
          ${['starter','silver','gold','platinum','diamond','sovereign'].map(t => {
            const isPublic = ['starter','silver','gold'].includes(t);
            return `
              <div class="lp-plan" style="${isPublic ? '' : 'opacity:.9'}">
                <div class="lp-plan-name">CLASS ${LP_TIER_CLASS[t]} · ${lescape(lp_tierLabel(t)).toUpperCase()}</div>
                <div class="lp-plan-price" style="font-size:22px">${lescape(LP_TIER_CLASS_TITLE[t])}</div>
                <div class="lp-plan-meta">${isPublic ? `Join for ₦${Number(tierAmounts[t]||0).toLocaleString()}` : 'Locked · Unlock after Gold Rush Hour'}</div>
                <ul class="lp-plan-list">
                  ${LP_TIER_TOPICS[t].map(topic => `<li>${lescape(topic)}</li>`).join('')}
                </ul>
              </div>
            `;
          }).join('')}
        </div>
        <div style="margin-top:32px;text-align:center">
          <button class="lp-cta" type="button" onclick="landingGoSignup()">Start with Class 1 →</button>
        </div>
        ${lpPrevNext('classes')}
      </div>
    </section>
  `;

  /* ---------- HOW IT WORKS ---------- */
  const howSteps = (Array.isArray(c.how_steps) && c.how_steps.length)
    ? c.how_steps
    : [
        { title:'Register', text:'Pick a public tier — Starter ₦20,000, Silver ₦30,000, or Gold ₦50,000. Pay, upload proof.' },
        { title:'Get activated', text:'Admin confirms within minutes — your dashboard unlocks.' },
        { title:'Grow your network', text:'Share your referral link. Bring 2 direct to unlock L1 earnings and grow your team.' },
        { title:'Reach Rush Hour', text:'Fill all 127 slots in your Galaxy. At Rush Hour, registration renewal is deducted and your cycle resets.' },
        { title:'Add another tier', text:'At Rush Hour — optionally upgrade to a higher class. Pay full amount + renewal. Keep your old tier earning.' }
      ];

  const howSection = c.show_how !== false ? `
    <section class="lp-sec lp-sec-alt" data-page="how">
      <div class="lp-container">
        ${lpSectionHeader('HOW IT WORKS', 'From signup to payout in 5 steps')}
        <div class="lp-how-grid">
          ${howSteps.map((s, i) => `
            <div class="lp-how-card">
              <div class="lp-how-num">${i + 1}</div>
              <div class="lp-how-title">${lescape(s.title || '')}</div>
              <div class="lp-how-text">${lescape(s.text || '')}</div>
            </div>
          `).join('')}
        </div>
        <div class="lp-gallery-wrap">
          <div class="lp-kicker">WHAT'S INSIDE</div>
          <h3 class="lp-sec-title" style="font-size:20px">The PrinceWordHub platform</h3>
          ${lpGalleryTiles(c.gallery)}
        </div>
        ${lpPrevNext('how')}
      </div>
    </section>
  ` : '';

  /* ---------- RESULTS ---------- */
  const founderBlock = (c.show_founder && c.founder_name) ? `
    <div style="margin-top:40px;padding-top:32px;border-top:1px solid var(--lp-border)">
      <div class="lp-kicker">FROM THE FOUNDER</div>
      <h3 class="lp-sec-title" style="font-size:24px">A message from the founder</h3>
      <div class="lp-founder-card">
        ${c.founder_photo ? `<img src="${lescape(c.founder_photo)}" class="lp-founder-photo" alt="">` : ''}
        <div>
          <div class="lp-founder-name">${lescape(c.founder_name)}</div>
          <div class="lp-founder-msg">${lescape(c.founder_message || '')}</div>
        </div>
      </div>
    </div>
  ` : '';

  const communityBlock = (c.show_community && (c.telegram_link || c.whatsapp_link)) ? `
    <div style="margin-top:32px;padding-top:24px;border-top:1px solid var(--lp-border)">
      <div class="lp-kicker">JOIN OUR COMMUNITY</div>
      <h3 class="lp-sec-title" style="font-size:24px">Connect with PrinceWordHub</h3>
      <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:16px">
        ${c.telegram_link ? `<a class="lp-cta" style="gap:6px" href="${lescape(c.telegram_link)}" target="_blank" rel="noopener">${lpIcon('send',18)}<span>Join Telegram</span></a>` : ''}
        ${c.whatsapp_link ? `<a class="lp-cta-ghost" style="gap:6px" href="${lescape(c.whatsapp_link)}" target="_blank" rel="noopener">${lpIcon('message',18)}<span>Join WhatsApp</span></a>` : ''}
      </div>
    </div>
  ` : '';

  const resultsSection = c.show_expect !== false ? `
    <section class="lp-sec" data-page="results">
      <div class="lp-container">
        ${lpSectionHeader('WHAT TO EXPECT', 'Honest results — and honest limits')}
        <div class="lp-expect-grid">
          <div class="lp-expect lp-expect-yes">
            <h3>✅ What we DO guarantee</h3>
            <ul>
              <li>Every payout backed by a real registration or real sale</li>
              <li>Full ledger transparency</li>
              <li>Admin approval on every payment</li>
              <li>Real payment proof for every withdrawal</li>
              <li>Every tier earns independently — you keep what you have built</li>
            </ul>
          </div>
          <div class="lp-expect lp-expect-no">
            <h3>❌ What we DON'T promise</h3>
            <ul>
              <li>Fixed income or guaranteed returns</li>
              <li>"Get rich quick"</li>
              <li>Anything beyond real registrations + real sales</li>
              <li>Auto-upgrades from uplines — every upgrade is self-paid</li>
            </ul>
          </div>
        </div>
        ${lpLadderChart()}
        <div class="lp-footnote">Your earnings depend on your activity and your team's activity. This is not a get-rich-quick scheme.</div>
        ${founderBlock}
        ${communityBlock}
        ${lpPrevNext('results')}
      </div>
    </section>
  ` : '';

  /* ---------- FAQ (new defaults) ---------- */
  const faqItems = (Array.isArray(c.faq) && c.faq.length)
    ? c.faq
    : [
        { q:'What is PrinceWordHub?', a:'PrinceWordHub is a community-driven academy and network platform. Members learn in six classes (Class 1 to Class 6), build teams across tiers, sell products, and earn from network overrides and sales commissions.' },
        { q:'Is this legit?', a:'Yes. Every payout is backed by real registrations or real product sales. 10% of each registration is the platform fee and 90% goes to the payout pool. Every movement is recorded in the wallet ledger and platform ledger.' },
        { q:'How do I earn?', a:'Two income streams. (1) Network overrides — when someone registers in a tier you own, you earn at your level position (L1 to L6). (2) Product commission — sell products from the marketplace and earn your seller share on each sale.' },
        { q:'What are the tiers and classes?', a:'Six classes: Class 1 Starter (Bronze) — ₦20,000. Class 2 Silver — ₦30,000. Class 3 Gold — ₦50,000 — all three public. Class 4 Platinum — ₦100,000. Class 5 Diamond — ₦250,000. Class 6 Sovereign — ₦500,000 — unlock after completing Gold Rush Hour.' },
        { q:'Can I own more than one tier?', a:'Yes. You can add any public tier at any time by paying the full registration amount. Each tier is its own Galaxy with its own team and earnings. Your old tier stays active — you keep earning from all of them.' },
        { q:'How do higher-tier upgrades work?', a:'Higher tiers (Platinum, Diamond, Sovereign) can only be added at Rush Hour — after your current Galaxy completes. You pay the full amount for the new tier plus the registration renewal. Nothing is deleted — you keep your previous tier and team.' },
        { q:'How does Rush Hour work?', a:'A Galaxy holds 127 slots: 1 root plus 126 downline across 6 levels (2, 4, 8, 16, 32, 64). When all 127 are filled, Rush Hour triggers. The registration renewal is deducted from the root wallet. The Galaxy resets — last member becomes new root, old root moves to slot 2, new cycle starts.' },
        { q:'Why are my earnings locked?', a:'Overrides for each level stay locked in that level bucket until the level is full. At Level 1 you also need the activation task — bring 2 direct referrals or earn points. When the level is full and the task is done, the locked amount is released to your wallet automatically. Locked amounts show in the Boss Tree with a lock icon.' },
        { q:'What if I do not bring referrals?', a:'You can still sell products for commission. To unlock Level 1 earnings you can earn points through sales and activity instead of referrals. Network overrides grow as your team grows — that is the core of the platform.' },
        { q:'How do withdrawals work?', a:'Tap Withdraw in your dashboard. Minimum ₦1,000, flat ₦50 fee. Admin processes the payout manually and you receive a notification with proof once paid. If a request is rejected, the amount is refunded to your wallet automatically.' },
        { q:'How do I reach my team?', a:'The Boss Tree shows your downline per tier — tap any member to see Call, WhatsApp and Telegram buttons (when they have shared contact details). Only your downline is visible from the tree.' },
        { q:'Do uplines pay for my upgrades?', a:'No. Every tier and every upgrade is paid by you — from your wallet or a fresh bank transfer. Uplines only earn overrides from registrations made in tiers they own using their referral link.' }
      ];

  const faqSection = c.show_faq !== false ? `
    <section class="lp-sec lp-sec-alt" data-page="faq">
      <div class="lp-container">
        ${lpSectionHeader('FREQUENTLY ASKED QUESTIONS', 'Answers before you join')}
        <div class="lp-faq">
          ${faqItems.map(f => `
            <details class="lp-faq-item">
              <summary>${lescape(f.q || '')}</summary>
              <p>${lescape(f.a || '')}</p>
            </details>
          `).join('')}
        </div>
        ${lpPrevNext('faq')}
      </div>
    </section>
  ` : '';

  /* ---------- START ---------- */
  const startSection = `
    <section class="lp-sec" data-page="start">
      <div class="lp-container">
        ${lpSectionHeader('GET STARTED', 'Start with PrinceWordHub')}
        <div class="lp-start-card">
          <div class="lp-start-title">Choose your starting class</div>
          <div class="lp-start-chips">
            <button class="lp-chip" type="button" onclick="landingGoSignup()">Class 1 · Starter · ₦${Number(tierAmounts.starter||20000).toLocaleString()}</button>
            <button class="lp-chip" type="button" onclick="landingGoSignup()">Class 2 · Silver · ₦${Number(tierAmounts.silver||30000).toLocaleString()}</button>
            <button class="lp-chip lp-chip-active" type="button" onclick="landingGoSignup()">Class 3 · Gold · ₦${Number(tierAmounts.gold||50000).toLocaleString()}</button>
          </div>
          <div class="lp-start-title" style="margin-top:16px">Ready to create your account?</div>
          <p class="lp-start-text">Takes 30 seconds. No card needed to sign up — pay after admin confirms. Advanced classes unlock later at Rush Hour.</p>
          <div class="lp-start-btns">
            <button class="lp-cta" type="button" onclick="landingGoSignup()">${lescape(c.hero_cta_text || 'Create Free Account')} →</button>
            ${c.telegram_link ? `<a class="lp-cta-ghost" style="gap:6px" href="${lescape(c.telegram_link)}" target="_blank" rel="noopener">${lpIcon('send',18)}<span>Join Telegram</span></a>` : ''}
            ${c.whatsapp_link ? `<a class="lp-cta-ghost" style="gap:6px" href="${lescape(c.whatsapp_link)}" target="_blank" rel="noopener">${lpIcon('message',18)}<span>Chat on WhatsApp</span></a>` : ''}
          </div>
        </div>
        ${lpPrevNext('start')}
      </div>
    </section>
  `;

  /* ---------- INJECT ---------- */
  root.innerHTML = [
    heroSection, whySection, plansSection, classesSection,
    howSection, resultsSection, faqSection, startSection
  ].join('');

  const footerWrap = document.createElement('div');
  footerWrap.id = 'lpFooterWrap';
  footerWrap.innerHTML = lpFooter(c);
  root.appendChild(footerWrap);

  lpRenderPills();

  const startId = (location.hash || '#hero').replace('#', '');
  lpShowPage(LP_PAGES.find(p => p.id === startId) ? startId : 'hero', false);

  /* Live stats refresh every 60s while landing visible */
  if (_lpLiveInterval) clearInterval(_lpLiveInterval);
  _lpLiveInterval = setInterval(async () => {
    const landing = document.getElementById('landingScreen');
    if (!landing || landing.classList.contains('hidden')) {
      clearInterval(_lpLiveInterval);
      _lpLiveInterval = null;
      return;
    }
    const fresh = await lpStats();
    updateLiveStats(fresh);
  }, 60000);
}

/* ---------- Navigation helpers ---------- */
function landingGoSignup() {
  document.getElementById('landingScreen').classList.add('hidden');
  document.getElementById('authScreen').classList.remove('hidden');
  document.getElementById('appScreen').classList.add('hidden');
  if (typeof showTab === 'function') showTab('signup');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function landingGoLogin() {
  document.getElementById('landingScreen').classList.add('hidden');
  document.getElementById('authScreen').classList.remove('hidden');
  document.getElementById('appScreen').classList.add('hidden');
  if (typeof showTab === 'function') showTab('login');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function landingGoLegal(tab) {
  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
}
function backToLanding() {
  document.getElementById('authScreen').classList.add('hidden');
  document.getElementById('appScreen').classList.add('hidden');
  document.getElementById('landingScreen').classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}