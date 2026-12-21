/* ============================================================
   PRINCEWORDHUB — LANDING PAGE JS
   Reads settings.landing_content and renders the public landing page.
   Shown to visitors who are not logged in.
   ============================================================ */

const LANDING_SUPABASE_URL = "https://eapqhsewqefusmefezvb.supabase.co";
const LANDING_SUPABASE_ANON_KEY = "sb_publishable_r579OoDM_3o29UumPSoihw_JEo3niob";
const landingClient = supabase.createClient(LANDING_SUPABASE_URL, LANDING_SUPABASE_ANON_KEY);

function lescape(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ---------- Fetch stats for social proof ---------- */
async function loadLandingStats() {
  const [usersRes, productsRes, galaxiesRes] = await Promise.all([
    landingClient.from('users').select('id', { count: 'exact', head: true }),
    landingClient.from('products').select('id', { count: 'exact', head: true }).eq('is_active', true),
    landingClient.from('galaxies').select('id', { count: 'exact', head: true }).eq('status', 'active')
  ]);
  return {
    members: usersRes.count || 0,
    products: productsRes.count || 0,
    galaxies: galaxiesRes.count || 0
  };
}

/* ---------- Render the landing page ---------- */
async function renderLanding() {
  const root = document.getElementById('landingScreen');
  if (!root) return;

  const { data: row } = await landingClient
    .from('settings').select('value').eq('key', 'landing_content').single();

  const c = (row && row.value) || {};

  if (c.enabled === false) {
    /* Admin turned landing off → go straight to auth */
    document.getElementById('landingScreen').classList.add('hidden');
    document.getElementById('authScreen').classList.remove('hidden');
    return;
  }

  const stats = c.show_stats ? await loadLandingStats() : null;

  /* --- Build sections --- */
  const hero = `
    <section class="lp-hero">
      <div class="lp-badge">P</div>
      <h1 class="lp-headline">${lescape(c.headline || 'PrinceWordHub — Learn. Grow. Earn.')}</h1>
      <p class="lp-sub">${lescape(c.subheadline || '')}</p>
      <button class="lp-cta" onclick="landingGoSignup()">${lescape(c.hero_cta_text || 'Create Free Account')} →</button>
      <div class="lp-signin-row">
        Already have an account?
        <a href="#" onclick="landingGoLogin(); return false;">Sign in</a>
      </div>
    </section>
  `;

  const statsBlock = stats ? `
    <section class="lp-section lp-stats">
      <div class="lp-stat"><strong>${stats.members}</strong><span>Members</span></div>
      <div class="lp-stat"><strong>${stats.products}</strong><span>Products</span></div>
      <div class="lp-stat"><strong>${stats.galaxies}</strong><span>Active Galaxies</span></div>
      <div class="lp-stat"><strong>100%</strong><span>Transparent</span></div>
    </section>
  ` : '';

  const benefits = (c.show_benefits && Array.isArray(c.benefits)) ? `
    <section class="lp-section">
      <h2 class="lp-h2">Why members love PrinceWordHub</h2>
      <div class="lp-grid">
        ${c.benefits.map(b => `
          <div class="lp-card">
            <div class="lp-card-icon">${lescape(b.icon || '✨')}</div>
            <div class="lp-card-title">${lescape(b.title || '')}</div>
            <div class="lp-card-text">${lescape(b.text || '')}</div>
          </div>
        `).join('')}
      </div>
    </section>
  ` : '';

  const how = (c.show_how && Array.isArray(c.how_steps)) ? `
    <section class="lp-section">
      <h2 class="lp-h2">How it works</h2>
      <div class="lp-steps">
        ${c.how_steps.map((s, i) => `
          <div class="lp-step">
            <div class="lp-step-num">${i + 1}</div>
            <div>
              <div class="lp-card-title">${lescape(s.title || '')}</div>
              <div class="lp-card-text">${lescape(s.text || '')}</div>
            </div>
          </div>
        `).join('')}
      </div>
    </section>
  ` : '';

  const tiers = c.show_tiers ? `
    <section class="lp-section">
      <h2 class="lp-h2">Choose your plan</h2>
      <div class="lp-tiers">
        <div class="lp-tier">
          <div class="lp-tier-name">Starter (Bronze)</div>
          <div class="lp-tier-price">₦20,000</div>
          <div class="lp-tier-meta">Cycle ceiling ~₦160,000</div>
          <button class="lp-tier-btn" onclick="landingGoSignup()">Join Starter</button>
        </div>
        <div class="lp-tier lp-tier-featured">
          <div class="lp-tier-name">Silver</div>
          <div class="lp-tier-price">₦30,000</div>
          <div class="lp-tier-meta">Cycle ceiling ~₦240,000</div>
          <button class="lp-tier-btn" onclick="landingGoSignup()">Join Silver</button>
        </div>
        <div class="lp-tier">
          <div class="lp-tier-name">Gold</div>
          <div class="lp-tier-price">₦50,000</div>
          <div class="lp-tier-meta">Cycle ceiling ~₦400,000</div>
          <button class="lp-tier-btn" onclick="landingGoSignup()">Join Gold</button>
        </div>
      </div>
      <p class="lp-footnote">You can upgrade at any time by paying the difference.</p>
    </section>
  ` : '';

  const expect = c.show_expect ? `
    <section class="lp-section">
      <h2 class="lp-h2">What to expect — and what we don't promise</h2>
      <div class="lp-expect">
        <div class="lp-expect-col lp-expect-yes">
          <h3>✅ What we DO guarantee</h3>
          <ul>
            <li>Every payout backed by a real registration or real sale</li>
            <li>Full ledger transparency</li>
            <li>Admin approval on every payment</li>
            <li>Real payment proof for every withdrawal</li>
          </ul>
        </div>
        <div class="lp-expect-col lp-expect-no">
          <h3>❌ What we DON'T promise</h3>
          <ul>
            <li>Fixed income or guaranteed returns</li>
            <li>"Get rich quick"</li>
            <li>Anything beyond real registrations + real sales</li>
          </ul>
        </div>
      </div>
      <p class="lp-footnote">Your earnings depend on your activity and your team's activity. This is not a get-rich-quick scheme.</p>
    </section>
  ` : '';

  const community = (c.show_community && (c.telegram_link || c.whatsapp_link)) ? `
    <section class="lp-section lp-community">
      <h2 class="lp-h2">Join our community</h2>
      ${c.telegram_link ? `<a class="lp-social-btn" href="${lescape(c.telegram_link)}" target="_blank" rel="noopener">📲 Join Telegram</a>` : ''}
      ${c.whatsapp_link ? `<a class="lp-social-btn" href="${lescape(c.whatsapp_link)}" target="_blank" rel="noopener">💬 Join WhatsApp</a>` : ''}
    </section>
  ` : '';

  const founder = (c.show_founder && c.founder_name) ? `
    <section class="lp-section lp-founder">
      <h2 class="lp-h2">A message from the founder</h2>
      <div class="lp-founder-card">
        ${c.founder_photo ? `<img src="${lescape(c.founder_photo)}" class="lp-founder-photo" alt="Founder">` : ''}
        <div>
          <div class="lp-founder-name">${lescape(c.founder_name)}</div>
          <div class="lp-founder-msg">${lescape(c.founder_message || '')}</div>
        </div>
      </div>
    </section>
  ` : '';

  const faq = (c.show_faq && Array.isArray(c.faq)) ? `
    <section class="lp-section">
      <h2 class="lp-h2">Frequently asked questions</h2>
      <div class="lp-faq">
        ${c.faq.map(f => `
          <details class="lp-faq-item">
            <summary>${lescape(f.q || '')}</summary>
            <p>${lescape(f.a || '')}</p>
          </details>
        `).join('')}
      </div>
    </section>
  ` : '';

  const finalCta = `
    <section class="lp-section lp-final">
      <h2 class="lp-h2">Ready to start?</h2>
      <button class="lp-cta" onclick="landingGoSignup()">${lescape(c.hero_cta_text || 'Create Free Account')} →</button>
      <p class="lp-footnote">Takes 30 seconds. No card needed to sign up — pay after admin confirms.</p>
    </section>
  `;

  const footer = c.show_footer ? `
    <footer class="lp-footer">
      <div class="lp-footer-brand">PrinceWordHub</div>
      <div class="lp-footer-links">
        <a href="#" onclick="landingGoLegal('terms'); return false;">Terms</a> ·
        <a href="#" onclick="landingGoLegal('privacy'); return false;">Privacy</a> ·
        <a href="#" onclick="landingGoLegal('how'); return false;">How It Works</a>
      </div>
      <div class="lp-footer-contact">
        ${c.contact_email ? `<a href="mailto:${lescape(c.contact_email)}">${lescape(c.contact_email)}</a>` : ''}
        ${c.contact_whatsapp ? `<span> · ${lescape(c.contact_whatsapp)}</span>` : ''}
      </div>
      <div class="lp-footer-copy">${lescape(c.copyright_text || '© 2026 PrinceWordHub')}</div>
    </footer>
  ` : '';

  root.innerHTML = `
    <div class="lp-container">
      ${hero}
      ${statsBlock}
      ${benefits}
      ${how}
      ${tiers}
      ${expect}
      ${community}
      ${founder}
      ${faq}
      ${finalCta}
      ${footer}
    </div>
  `;

  root.classList.remove('hidden');
  document.getElementById('authScreen').classList.add('hidden');
}

/* ---------- Navigation helpers ---------- */
function landingGoSignup() {
  document.getElementById('landingScreen').classList.add('hidden');
  document.getElementById('authScreen').classList.remove('hidden');
  if (typeof showTab === 'function') showTab('signup');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function landingGoLogin() {
  document.getElementById('landingScreen').classList.add('hidden');
  document.getElementById('authScreen').classList.remove('hidden');
  if (typeof showTab === 'function') showTab('login');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function landingGoLegal(tab) {
  /* Show landing but scroll to footer; legal pages are inside the app after login.
     For now we just scroll to footer. */
  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
}

/* ---------- Auto-run on page load ---------- */
/* Wait a tick so boot() in app.js has a chance to check the session first.
   If boot() finds a logged-in user, it will hide the landing. */
setTimeout(() => {
  renderLanding();
}, 50);