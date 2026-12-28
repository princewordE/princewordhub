/* ============================================================
   PRINCEWORDHUB — LANDING PAGE JS  (v4 — multi-tier + live stats)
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

const LP_TIER_LABELS = {
  starter: 'Starter (Bronze)', silver: 'Silver', gold: 'Gold',
  platinum: 'Platinum', diamond: 'Diamond', sovereign: 'Sovereign'
};
const LP_TIER_CEILINGS = {
  starter: 284000, silver: 426000, gold: 710000,
  platinum: 1420000, diamond: 3550000, sovereign: 7100000
};
const LP_TIER_JACKPOTS = {
  starter: 180000, silver: 270000, gold: 450000,
  platinum: 900000, diamond: 2250000, sovereign: 4500000
};
const LP_TIER_CLASS = {
  starter: 1, silver: 2, gold: 3, platinum: 4, diamond: 5, sovereign: 6
};
const LP_TIER_CLASS_TITLE = {
  starter: 'Fundamentals', silver: 'Building', gold: 'Growth',
  platinum: 'Pro', diamond: 'Expert', sovereign: 'Master'
};
const LP_TIER_TOPICS = {
  starter:   ['Money mindset', 'Networking basics', 'How the platform works', 'Goal setting', 'Community awareness'],
  silver:    ['Build your team', 'Sales fundamentals', 'Communication skills', 'Referral mastery', '1-on-1 outreach'],
  gold:      ['Advanced networking', 'Leadership basics', 'Marketing fundamentals', 'Content creation', 'Building a movement'],
  platinum:  ['Advanced sales', 'AI analytics & automation', 'Team management', 'Delegation strategies', 'Scaling systems'],
  diamond:   ['Multi-tier leadership', 'Teaching to teach', 'Systems design', 'Large team operations', 'Advanced delegation'],
  sovereign: ['Mentorship at scale', 'Platform strategy', 'Curriculum design', 'Legacy building', 'Global leadership']
};

function lp_tierLabel(t) { return LP_TIER_LABELS[t] || t; }
function lp_ceiling(t) { return LP_TIER_CEILINGS[t] || 0; }
function lp_jackpot(t) { return LP_TIER_JACKPOTS[t] || 0; }

/* ---------- Page registry ---------- */
const LP_PAGES = [
  { id: 'hero',    label: 'Home' },
  { id: 'live',    label: 'Live' },
  { id: 'why',     label: 'Why Join' },
  { id: 'plans',   label: 'Plans' },
  { id: 'classes', label: 'Classes' },
  { id: 'how',     label: 'How It Works' },
  { id: 'results', label: 'Results' },
  { id: 'faq',     label: 'FAQ' },
  { id: 'start',   label: 'Get Started' }
];

let _lpCurrentPage = 'hero';
let _lpContent = null;
let _lpLiveInterval = null;

/* ---------- Fetch live stats via RPC ---------- */
async function lpStats() {
  const { data, error } = await landingClient.rpc('public_landing_stats');
  if (error || !data) {
    return { members:0, active_users:0, galaxies:0, products:0, rush_hours_done:0, total_paid_out:0, week_joins:0, tier_counts:{} };
  }
  return data;
}

/* ---------- Pills ---------- */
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
    { key:'academy',  icon:'📚', title:'Academy',       text:'AI, sales & marketing training' },
    { key:'products', icon:'🛍️', title:'Products',      text:'Sell ebooks & courses' },
    { key:'team',     icon:'👥', title:'Team Tree',     text:'See your downline live' },
    { key:'rush',     icon:'⚡', title:'Rush Hour',      text:'Cycle reset & repeat' },
    { key:'withdraw', icon:'💰', title:'Withdrawals',   text:'Fast bank payouts' },
    { key:'notify',   icon:'🔔', title:'Notifications', text:'Instant earnings alerts' }
  ];
  return `
    <div class="lp-gallery">
      ${tiles.map(t => {
        const custom = gallery && gallery[t.key];
        if (custom) return `<div class="lp-tile lp-tile-image"><img src="${lescape(custom)}" alt="${lescape(t.title)}" /><div class="lp-tile-label">${lescape(t.title)}</div></div>`;
        return `<div class="lp-tile"><div class="lp-tile-icon">${lescape(t.icon)}</div><div class="lp-tile-title">${lescape(t.title)}</div><div class="lp-tile-text">${lescape(t.text)}</div></div>`;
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
              <li><a href="#live" onclick="lpShowPage('live', true); return false;">Live</a></li>
              <li><a href="#plans" onclick="lpShowPage('plans', true); return false;">Plans</a></li>
              <li><a href="#classes" onclick="lpShowPage('classes', true); return false;">Classes</a></li>
              <li><a href="#faq" onclick="lpShowPage('faq', true); return false;">FAQ</a></li>
            </ul>
          </div>
          <div>
            <div class="lp-footer-h">Start a conversation</div>
            <p class="lp-footer-desc">Reach us directly for support, questions, or onboarding.</p>
            ${c.telegram_link ? `<a class="lp-footer-cta" href="${lescape(c.telegram_link)}" target="_blank" rel="noopener">📲 Chat on Telegram</a>` : ''}
            ${c.whatsapp_link ? `<a class="lp-footer-cta lp-footer-cta-2" href="${lescape(c.whatsapp_link)}" target="_blank" rel="noopener">💬 Chat on WhatsApp</a>` : ''}
            ${c.contact_email ? `<a class="lp-footer-cta lp-footer-cta-3" href="mailto:${lescape(c.contact_email)}">✉️ ${lescape(c.contact_email)}</a>` : ''}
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
  const set = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };
  set('live-members', s.members);
  set('live-active', s.active_users);
  set('live-galaxies', s.galaxies);
  set('live-products', s.products);
  set('live-rush', s.rush_hours_done);
  set('live-paid', '₦' + Number(s.total_paid_out).toLocaleString());
}

/* ============================================================
   RENDER — build all pages
   ============================================================ */
async function renderLanding() {
  const root = document.getElementById('lpSections');
  if (!root) return;

  /* Fetch landing content + tier amounts */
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
    else { bubble.href = link; bubble.textContent = c.telegram_link ? '💬' : '📱'; }
  }

  const stats = await lpStats();

  /* ---------- HERO ---------- */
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
        ${lpPrevNext('hero')}
      </div>
    </section>
  `;

  /* ---------- LIVE — platform stats ---------- */
  const tierBreakdown = (stats.tier_counts && Object.keys(stats.tier_counts).length > 0)
    ? `<div style="margin-top:24px;text-align:center">
         <div class="lp-kicker" style="margin-bottom:12px">TIER BREAKDOWN</div>
         <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px">
           ${Object.entries(stats.tier_counts).filter(([k,v]) => v > 0).map(([tier, cnt]) => `
             <span style="padding:6px 14px;border-radius:999px;background:#ffffff;border:1px solid var(--lp-border);font-size:12px;font-weight:700;color:var(--lp-text)">
               ${lescape(lp_tierLabel(tier))}: ${cnt}
             </span>
           `).join('')}
         </div>
       </div>` : '';

  const weekCard = stats.week_joins > 0 ? `
    <div class="lp-stat-box" style="margin-top:16px;text-align:center;border-color:rgba(34,197,94,.35);background:rgba(34,197,94,.06)">
      <div class="lp-stat-num" style="color:var(--lp-green)">+${stats.week_joins}</div>
      <div class="lp-stat-lbl">${stats.week_joins === 1 ? 'new member this week' : 'new members this week'}</div>
    </div>
  ` : '';

  const liveSection = `
    <section class="lp-sec" data-page="live">
      <div class="lp-container">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px">
          <span style="width:10px;height:10px;border-radius:50%;background:#22c55e;display:inline-block"></span>
          <div class="lp-kicker" style="margin-bottom:0">LIVE PLATFORM</div>
        </div>
        <h2 class="lp-sec-title">Platform in Motion</h2>
        <p style="font-size:15px;color:var(--lp-muted);margin-bottom:28px;line-height:1.6;max-width:640px">
          Real numbers. Real members. Real earnings. These update live as our community grows — every join is a real account, every rupee is real income.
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

        <div style="text-align:center;margin-top:24px">
          <button class="lp-cta" type="button" onclick="landingGoSignup()">Join Now →</button>
        </div>

        ${lpPrevNext('live')}
      </div>
    </section>
  `;

  /* ---------- WHY JOIN — 6 benefits ---------- */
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
              <div class="lp-why-icon">${lescape(b.icon || '✨')}</div>
              <div class="lp-why-title">${lescape(b.title || '')}</div>
              <div class="lp-why-text">${lescape(b.text || '')}</div>
            </div>
          `).join('')}
        </div>
        ${lpPrevNext('why')}
      </div>
    </section>
  ` : '';

  /* ---------- PLANS — 3 public + 3 gated ---------- */
  const publicTiers = ['starter', 'silver', 'gold'];
  const gatedTiers  = ['platinum', 'diamond', 'sovereign'];

  const buildPlanCard = (t, isPublic) => {
    const price = Number(tierAmounts[t] || 0);
    const clsNum = LP_TIER_CLASS[t];
    const clsTitle = LP_TIER_CLASS_TITLE[t];
    const featured = (t === 'gold');

    return `
      <div class="lp-plan ${featured ? 'lp-plan-featured' : ''}" style="${isPublic ? '' : 'opacity:.9'}">
        ${featured ? '<div class="lp-plan-badge">Popular</div>' : ''}
        ${!isPublic ? '<div class="lp-plan-badge" style="background:linear-gradient(135deg,#6b7280,#4b5563)">🔒 Locked</div>' : ''}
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

  /* ---------- CLASSES — curriculum catalog ---------- */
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
              <div class="lp-plan" style="${isPublic ? '' : 'opacity:.88'}">
                <div class="lp-plan-name">CLASS ${LP_TIER_CLASS[t]} · ${lescape(lp_tierLabel(t)).toUpperCase()}</div>
                <div class="lp-plan-price" style="font-size:22px">${lescape(LP_TIER_CLASS_TITLE[t])}</div>
                <div class="lp-plan-meta">${isPublic ? `Join for ₦${Number(tierAmounts[t]||0).toLocaleString()}` : '🔒 Unlock after Gold Rush Hour'}</div>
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

  /* ---------- HOW IT WORKS — 5 steps ---------- */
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

  /* ---------- RESULTS — guarantees + ladder + founder + community ---------- */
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
        ${c.telegram_link ? `<a class="lp-cta" href="${lescape(c.telegram_link)}" target="_blank" rel="noopener">📲 Join Telegram</a>` : ''}
        ${c.whatsapp_link ? `<a class="lp-cta-ghost" href="${lescape(c.whatsapp_link)}" target="_blank" rel="noopener">💬 Join WhatsApp</a>` : ''}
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
              <li>Every tier earns independently — you keep what you've built</li>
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

  /* ---------- FAQ — expanded ---------- */
  const faqItems = (Array.isArray(c.faq) && c.faq.length)
    ? c.faq
    : [
        { q:'Is this legit?', a:'Yes — every payout is backed by real registrations or real product sales. Every movement is recorded in the wallet ledger.' },
        { q:'How do I earn?', a:'Two ways: network overrides (L1–L6) from registrations in your downline + commission from selling products.' },
        { q:'How do I withdraw?', a:'Tap Withdraw on your dashboard → admin pays to your bank within 24–48h. Flat ₦50 fee, minimum ₦1,000.' },
        { q:'Can I be in multiple tiers?', a:'Yes. You can own Bronze + Silver + Gold + more. Each tier is its own Galaxy with its own downline and earnings. You keep all of them.' },
        { q:'How do I upgrade to Platinum / Diamond / Sovereign?', a:'Complete your Gold Rush Hour first. At Rush Hour, you can upgrade — pay the full amount of the next tier + registration renewal. Locked tiers unlock only this way.' },
        { q:'What are the 6 classes?', a:'Each tier = one class. Class 1 (Starter) = Fundamentals. Class 2 (Silver) = Building. Class 3 (Gold) = Growth. Class 4 (Platinum) = Pro. Class 5 (Diamond) = Expert. Class 6 (Sovereign) = Master. Each covers specific skills.' },
        { q:'What happens at Rush Hour?', a:'When your Galaxy fills all 127 slots, your cycle completes. Registration renewal is deducted from your wallet, and the Galaxy resets — new root, new cycle. You can optionally add another tier.' },
        { q:'What if I don\'t refer anyone?', a:'You can still earn from product sales. But at Level 1 you need either 2 own referrals or points earned from activity to unlock your locked earnings.' }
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

  /* ---------- START — 3 chips only ---------- */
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
            ${c.telegram_link ? `<a class="lp-cta-ghost" href="${lescape(c.telegram_link)}" target="_blank" rel="noopener">📲 Join Telegram</a>` : ''}
            ${c.whatsapp_link ? `<a class="lp-cta-ghost" href="${lescape(c.whatsapp_link)}" target="_blank" rel="noopener">💬 Chat on WhatsApp</a>` : ''}
          </div>
        </div>
        ${lpPrevNext('start')}
      </div>
    </section>
  `;

  /* ---------- INJECT ---------- */
  root.innerHTML = [
    heroSection, liveSection, whySection, plansSection,
    classesSection, howSection, resultsSection, faqSection, startSection
  ].join('');

  const footerWrap = document.createElement('div');
  footerWrap.id = 'lpFooterWrap';
  footerWrap.innerHTML = lpFooter(c);
  root.appendChild(footerWrap);

  lpRenderPills();

  /* Show the page from URL hash (or hero by default) */
  const startId = (location.hash || '#hero').replace('#', '');
  lpShowPage(LP_PAGES.find(p => p.id === startId) ? startId : 'hero', false);

  /* Live stats — refresh every 60s while landing is visible */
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