/* ============================================================
   PRINCEWORDHUB — LANDING PAGE JS  (v2 — light, page-by-page)
   Reads settings.landing_content and builds:
   - Header + tagline strip + sticky pill nav
   - Sections: Hero · Why · Plans · How · Results · FAQ · Start
   - Prev / Next buttons for page-by-page feel
   - CSS mockup gallery (Academy · Products · Team · Rush Hour …)
   - Floating "Chat on Telegram" bubble
   ============================================================ */

const LANDING_SUPABASE_URL = "https://eapqhsewqefusmefezvb.supabase.co";
const LANDING_SUPABASE_ANON_KEY = "sb_publishable_r579OoDM_3o29UumPSoihw_JEo3niob";
const landingClient = supabase.createClient(LANDING_SUPABASE_URL, LANDING_SUPABASE_ANON_KEY);

/* ---------- Safe HTML escape ---------- */
function lescape(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ---------- Fetch live stats (members / products / galaxies) ---------- */
async function lpStats() {
  const [u, p, g] = await Promise.all([
    landingClient.from('users').select('id', { count: 'exact', head: true }),
    landingClient.from('products').select('id', { count: 'exact', head: true }).eq('is_active', true),
    landingClient.from('galaxies').select('id', { count: 'exact', head: true }).eq('status', 'active')
  ]);
  return {
    members: u.count || 0,
    products: p.count || 0,
    galaxies: g.count || 0
  };
}

/* ---------- Section registry (drives pills + prev/next) ---------- */
const LP_SECTIONS = [
  { id: 'hero',    label: 'Home' },
  { id: 'why',     label: 'Why Join' },
  { id: 'plans',   label: 'Plans' },
  { id: 'how',     label: 'How It Works' },
  { id: 'results', label: 'Results' },
  { id: 'faq',     label: 'FAQ' },
  { id: 'start',   label: 'Get Started' }
];

/* ---------- Build the sticky nav pills ---------- */
function lpRenderPills() {
  const pills = document.getElementById('lpPills');
  if (!pills) return;

  pills.innerHTML = LP_SECTIONS.map(s => `
    <button class="lp-pill" type="button" data-target="${s.id}" onclick="lpScrollTo('${s.id}')">
      ${lescape(s.label)}
    </button>
  `).join('');

  /* Highlight active pill on scroll */
  window.addEventListener('scroll', lpUpdateActivePill, { passive: true });
  lpUpdateActivePill();
}

/* ---------- Scroll to section ---------- */
function lpScrollTo(id) {
  const el = document.getElementById('sec-' + id);
  if (!el) return;
  const y = el.getBoundingClientRect().top + window.scrollY - 90; /* offset for sticky header */
  window.scrollTo({ top: y, behavior: 'smooth' });
}

/* ---------- Update active pill on scroll ---------- */
function lpUpdateActivePill() {
  const pills = document.querySelectorAll('.lp-pill');
  if (!pills.length) return;

  let current = 'hero';
  LP_SECTIONS.forEach(s => {
    const el = document.getElementById('sec-' + s.id);
    if (!el) return;
    const top = el.getBoundingClientRect().top;
    if (top <= 140) current = s.id;
  });

  pills.forEach(p => p.classList.toggle('active', p.dataset.target === current));
}

/* ---------- Prev / Next bar at section end ---------- */
function lpPrevNext(currentId) {
  const idx = LP_SECTIONS.findIndex(s => s.id === currentId);
  const prev = idx > 0 ? LP_SECTIONS[idx - 1] : null;
  const next = idx < LP_SECTIONS.length - 1 ? LP_SECTIONS[idx + 1] : null;

  return `
    <div class="lp-prevnext">
      ${prev
        ? `<button class="lp-prevnext-btn" type="button" onclick="lpScrollTo('${prev.id}')">← ${lescape(prev.label)}</button>`
        : `<span></span>`}
      ${next
        ? `<button class="lp-prevnext-btn lp-prevnext-next" type="button" onclick="lpScrollTo('${next.id}')">Next: ${lescape(next.label)} →</button>`
        : `<span></span>`}
    </div>
  `;
}

/* ---------- Section header ---------- */
function lpSectionHeader(id, kicker, title) {
  return `
    <div class="lp-sec-head">
      <div class="lp-kicker">${lescape(kicker)}</div>
      <h2 class="lp-sec-title">${lescape(title)}</h2>
    </div>
  `;
}

/* ---------- Mockup gallery tiles (CSS only, no images) ---------- */
function lpGalleryTiles(gallery) {
  const tiles = [
    { key: 'academy',  icon: '📚', title: 'Academy',        text: 'AI, sales & marketing training' },
    { key: 'products', icon: '🛍️', title: 'Products',       text: 'Sell ebooks & courses' },
    { key: 'team',     icon: '👥', title: 'Team Tree',      text: 'See your downline live' },
    { key: 'rush',     icon: '⚡', title: 'Rush Hour',       text: 'Cycle reset & repeat' },
    { key: 'withdraw', icon: '💰', title: 'Withdrawals',    text: 'Fast bank payouts' },
    { key: 'notify',   icon: '🔔', title: 'Notifications',  text: 'Instant earnings alerts' }
  ];

  return `
    <div class="lp-gallery">
      ${tiles.map(t => {
        const custom = gallery && gallery[t.key];
        if (custom) {
          return `
            <div class="lp-tile lp-tile-image">
              <img src="${lescape(custom)}" alt="${lescape(t.title)}" />
              <div class="lp-tile-label">${lescape(t.title)}</div>
            </div>
          `;
        }
        return `
          <div class="lp-tile">
            <div class="lp-tile-icon">${lescape(t.icon)}</div>
            <div class="lp-tile-title">${lescape(t.title)}</div>
            <div class="lp-tile-text">${lescape(t.text)}</div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

/* ---------- Bar chart of the payout ladder ---------- */
function lpLadderChart() {
  const ladder = [
    { label: 'L1', pct: 41.2 },
    { label: 'L2', pct: 20.6 },
    { label: 'L3', pct: 14.7 },
    { label: 'L4', pct: 10.6 },
    { label: 'L5', pct: 7.1 },
    { label: 'L6', pct: 4.1 },
    { label: 'L7', pct: 1.8 }
  ];
  const max = 41.2;

  return `
    <div class="lp-chart">
      <div class="lp-chart-title">Payout ladder — 85% of every registration split across 7 uplines</div>
      <div class="lp-chart-bars">
        ${ladder.map(r => `
          <div class="lp-chart-row">
            <div class="lp-chart-label">${r.label}</div>
            <div class="lp-chart-track">
              <div class="lp-chart-fill" style="width:${(r.pct / max * 100).toFixed(1)}%"></div>
            </div>
            <div class="lp-chart-val">${r.pct}%</div>
          </div>
        `).join('')}
      </div>
      <div class="lp-chart-note">Sum = 100% of the 85% pool. Every payout backed by a real registration.</div>
    </div>
  `;
}

/* ============================================================
   RENDER — the whole landing page
   ============================================================ */
async function renderLanding() {
  const root = document.getElementById('lpSections');
  if (!root) return;

  /* Load landing content from settings */
  const { data: row } = await landingClient
    .from('settings').select('value').eq('key', 'landing_content').single();
  const c = (row && row.value) || {};

  /* If admin disabled landing → go straight to auth */
  if (c.enabled === false) {
    document.getElementById('landingScreen').classList.add('hidden');
    document.getElementById('authScreen').classList.remove('hidden');
    return;
  }

  /* Apply brand logo if set */
  if (c.logo_url) {
    const badge = document.getElementById('lpBrandBadge');
    if (badge) badge.innerHTML = `<img src="${lescape(c.logo_url)}" alt="Logo" style="width:100%;height:100%;object-fit:cover;border-radius:inherit" />`;
  }

  /* Tagline strip (first line or rotating) */
  const strip = document.getElementById('lpTaglineStrip');
  if (strip) {
    const lines = (Array.isArray(c.tagline_strip) && c.tagline_strip.length)
      ? c.tagline_strip
      : [c.subheadline || 'Learn. Grow. Earn.'];
    strip.textContent = lines[0];
  }

  /* Hide chat bubble if no contact link */
  const bubble = document.getElementById('lpChatBubble');
  if (bubble) {
    const link = c.telegram_link || c.whatsapp_link || '';
    if (!link) bubble.style.display = 'none';
    else { bubble.href = link; bubble.textContent = c.telegram_link ? '💬' : '📱'; }
  }

  /* Stats */
  const stats = c.show_stats ? await lpStats() : null;

  /* ---------- SECTION 1 — HERO ---------- */
  const heroSection = `
    <section class="lp-sec lp-sec-hero" id="sec-hero">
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

  /* ---------- SECTION 2 — WHY ---------- */
  const whyCards = (Array.isArray(c.benefits) && c.benefits.length)
    ? c.benefits
    : [
        { icon: '💰', title: 'Two income streams', text: 'Earn from network overrides + product sales.' },
        { icon: '📚', title: 'Real academy',       text: 'AI training, sales skills, ebooks, webinars.' },
        { icon: '⚡', title: 'Rush Hour cycles',   text: 'Complete your Galaxy, reset, earn again.' },
        { icon: '📊', title: 'Transparent ledger', text: 'Every naira tracked and visible.' }
      ];

  const whySection = c.show_benefits !== false ? `
    <section class="lp-sec" id="sec-why">
      <div class="lp-container">
        ${lpSectionHeader('why', 'WHY JOIN', 'Why members love PrinceWordHub')}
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

  /* ---------- SECTION 3 — PLANS ---------- */
  const plansSection = c.show_tiers !== false ? `
    <section class="lp-sec lp-sec-alt" id="sec-plans">
      <div class="lp-container">
        ${lpSectionHeader('plans', 'MEMBERSHIP PLANS', 'Choose your plan')}
        <div class="lp-plans">
          <div class="lp-plan">
            <div class="lp-plan-name">STARTER (BRONZE)</div>
            <div class="lp-plan-price">₦20,000</div>
            <div class="lp-plan-meta">Cycle ceiling ~₦160,000</div>
            <ul class="lp-plan-list">
              <li>Access to all core products</li>
              <li>Network overrides L1–L7</li>
              <li>Standard Rush Hour ceiling</li>
            </ul>
            <button class="lp-plan-btn" type="button" onclick="landingGoSignup()">Join Starter</button>
          </div>
          <div class="lp-plan lp-plan-featured">
            <div class="lp-plan-badge">Popular</div>
            <div class="lp-plan-name">SILVER</div>
            <div class="lp-plan-price">₦30,000</div>
            <div class="lp-plan-meta">Cycle ceiling ~₦240,000</div>
            <ul class="lp-plan-list">
              <li>Everything in Starter</li>
              <li>Silver-tier products</li>
              <li>Higher cycle ceiling</li>
            </ul>
            <button class="lp-plan-btn" type="button" onclick="landingGoSignup()">Join Silver</button>
          </div>
          <div class="lp-plan">
            <div class="lp-plan-name">GOLD</div>
            <div class="lp-plan-price">₦50,000</div>
            <div class="lp-plan-meta">Cycle ceiling ~₦400,000</div>
            <ul class="lp-plan-list">
              <li>Everything in Silver</li>
              <li>Gold-only products</li>
              <li>Top cycle ceiling</li>
            </ul>
            <button class="lp-plan-btn" type="button" onclick="landingGoSignup()">Join Gold</button>
          </div>
        </div>
        <div class="lp-footnote">You can upgrade at any time by paying the difference.</div>
        ${lpPrevNext('plans')}
      </div>
    </section>
  ` : '';

  /* ---------- SECTION 4 — HOW ---------- */
  const howSteps = (Array.isArray(c.how_steps) && c.how_steps.length)
    ? c.how_steps
    : [
        { title: 'Register',         text: 'Pick a tier, pay, upload proof.' },
        { title: 'Get activated',    text: 'Admin confirms within minutes.' },
        { title: 'Grow your network', text: 'Share your referral link. Bring 2 direct → unlock Level 2.' },
        { title: 'Earn & withdraw',  text: 'Overrides credited instantly, withdraw anytime.' }
      ];

  const howSection = c.show_how !== false ? `
    <section class="lp-sec" id="sec-how">
      <div class="lp-container">
        ${lpSectionHeader('how', 'HOW IT WORKS', 'From signup to payout in 4 steps')}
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

  /* ---------- SECTION 5 — RESULTS ---------- */
  const resultsSection = c.show_expect !== false ? `
    <section class="lp-sec lp-sec-alt" id="sec-results">
      <div class="lp-container">
        ${lpSectionHeader('results', 'WHAT TO EXPECT', 'Honest results — and honest limits')}

        ${stats ? `
          <div class="lp-stats-row">
            <div class="lp-stat-box"><div class="lp-stat-num">${stats.members}</div><div class="lp-stat-lbl">Members</div></div>
            <div class="lp-stat-box"><div class="lp-stat-num">${stats.products}</div><div class="lp-stat-lbl">Products</div></div>
            <div class="lp-stat-box"><div class="lp-stat-num">${stats.galaxies}</div><div class="lp-stat-lbl">Active Galaxies</div></div>
            <div class="lp-stat-box"><div class="lp-stat-num">100%</div><div class="lp-stat-lbl">Transparent</div></div>
          </div>
        ` : ''}

        <div class="lp-expect-grid">
          <div class="lp-expect lp-expect-yes">
            <h3>✅ What we DO guarantee</h3>
            <ul>
              <li>Every payout backed by a real registration or real sale</li>
              <li>Full ledger transparency</li>
              <li>Admin approval on every payment</li>
              <li>Real payment proof for every withdrawal</li>
            </ul>
          </div>
          <div class="lp-expect lp-expect-no">
            <h3>❌ What we DON'T promise</h3>
            <ul>
              <li>Fixed income or guaranteed returns</li>
              <li>"Get rich quick"</li>
              <li>Anything beyond real registrations + real sales</li>
            </ul>
          </div>
        </div>

        ${lpLadderChart()}

        <div class="lp-footnote">Your earnings depend on your activity and your team's activity. This is not a get-rich-quick scheme.</div>
        ${lpPrevNext('results')}
      </div>
    </section>
  ` : '';

  /* ---------- SECTION 6 — FAQ ---------- */
  const faqItems = (Array.isArray(c.faq) && c.faq.length)
    ? c.faq
    : [
        { q: 'Is this legit?', a: 'Yes — every payout is backed by real registrations or real product sales.' },
        { q: 'How do I earn?', a: 'Two ways: network overrides (L1–L7) + product sales commission.' },
        { q: 'How do I withdraw?', a: 'Tap Withdraw on your dashboard → admin pays within 24–48h. Flat ₦50 fee.' }
      ];

  const faqSection = c.show_faq !== false ? `
    <section class="lp-sec" id="sec-faq">
      <div class="lp-container">
        ${lpSectionHeader('faq', 'FREQUENTLY ASKED QUESTIONS', 'Answers before you join')}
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

  /* ---------- SECTION 7 — START ---------- */
  const startSection = `
    <section class="lp-sec lp-sec-alt" id="sec-start">
      <div class="lp-container">
        ${lpSectionHeader('start', 'GET STARTED', 'Start with PrinceWordHub')}
        <div class="lp-start-card">
          <div class="lp-start-title">Choose your focus</div>
          <div class="lp-start-chips">
            <button class="lp-chip" type="button" onclick="landingGoSignup()">Starter · ₦20,000</button>
            <button class="lp-chip lp-chip-active" type="button" onclick="landingGoSignup()">Silver · ₦30,000</button>
            <button class="lp-chip" type="button" onclick="landingGoSignup()">Gold · ₦50,000</button>
          </div>

          <div class="lp-start-title" style="margin-top:16px">Ready to create your account?</div>
          <p class="lp-start-text">Takes 30 seconds. No card needed to sign up — pay after admin confirms.</p>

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

  /* ---------- FOOTER ---------- */
  const footer = c.show_footer !== false ? `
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
              <li><a href="#sec-hero" onclick="lpScrollTo('hero'); return false;">Home</a></li>
              <li><a href="#sec-why" onclick="lpScrollTo('why'); return false;">Why Join</a></li>
              <li><a href="#sec-plans" onclick="lpScrollTo('plans'); return false;">Plans</a></li>
              <li><a href="#sec-how" onclick="lpScrollTo('how'); return false;">How It Works</a></li>
              <li><a href="#sec-faq" onclick="lpScrollTo('faq'); return false;">FAQ</a></li>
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
  ` : '';

  /* ---------- Inject everything ---------- */
  root.innerHTML = [
    heroSection,
    whySection,
    plansSection,
    howSection,
    resultsSection,
    faqSection,
    startSection,
    footer
  ].join('');

  lpRenderPills();
}

/* ============================================================
   Navigation helpers (called from landing buttons)
   ============================================================ */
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