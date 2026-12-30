/* ============================================================
   PRINCEWORDHUB — APP JS
   ============================================================ */


/* ============================================================
   1. SUPABASE CONFIG + GLOBALS
   ============================================================ */
const SUPABASE_URL = "https://eapqhsewqefusmefezvb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_r579OoDM_3o29UumPSoihw_JEo3niob";
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const TIER_LABELS = {
  starter: 'Starter (Bronze)',
  silver: 'Silver',
  gold: 'Gold',
  platinum: 'Platinum',
  diamond: 'Diamond',
  sovereign: 'Sovereign'
};

const TIER_CEILINGS = {
  starter: 284000,
  silver: 426000,
  gold: 710000,
  platinum: 1420000,
  diamond: 3550000,
  sovereign: 7100000
};

let currentUser = null;
let currentProfile = null;
let currentSection = 'home';
let legalTab = 'how';
let adminSubTab = 'payments';
let appLogoUrl = '';   /* loaded once on boot — used in auth badge + topbar */
let selectedProofFile = null;
let productFileToUpload = null;


/* ============================================================
   2. HELPERS
   ============================================================ */
function showTab(which) {
  const isLogin = which === 'login';
  document.getElementById('loginForm').classList.toggle('hidden', !isLogin);
  document.getElementById('signupForm').classList.toggle('hidden', isLogin);
  document.getElementById('tabLogin').classList.toggle('active', isLogin);
  document.getElementById('tabSignup').classList.toggle('active', !isLogin);
}

function setMsg(id, text, type) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.className = 'msg ' + (type || '');
}

function tierLabel(t) { return TIER_LABELS[t] || t || 'Starter (Bronze)'; }
function tierClass(t) {
  const tier = Object.prototype.hasOwnProperty.call(TIER_LABELS, t) ? t : 'starter';
  return 'tier-badge tier-' + tier;
}
function tierCeiling(t) { return TIER_CEILINGS[t] || TIER_CEILINGS.starter; }

function normalizeRef(raw) {
  let v = (raw || '').trim().toUpperCase();
  if (!v) return '';
  if (!v.startsWith('PWA-')) {
    if (/^\d+$/.test(v)) v = 'PWA-' + v.padStart(6, '0');
  } else {
    const num = v.replace('PWA-', '').replace(/\D/g, '');
    if (num) v = 'PWA-' + num.padStart(6, '0');
  }
  return v;
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
/* ---------- 2.6 Apply the uploaded logo to auth + topbar ---------- */
function applyLogoToAuthAndTopbar() {
  /* --- Auth screen brand badge --- */
  const authBadge = document.querySelector('#authScreen .brand-badge');
  if (authBadge) {
    if (appLogoUrl) {
      authBadge.innerHTML = `<img src="${escapeHtml(appLogoUrl)}" alt="Logo" style="width:100%;height:100%;object-fit:cover;border-radius:inherit" />`;
    } else {
      authBadge.textContent = 'P';
    }
  }

  /* --- App topbar brand title --- */
  const topbarTitle = document.querySelector('.topbar .brand-title');
  if (topbarTitle) {
    if (appLogoUrl) {
      topbarTitle.innerHTML = `<span style="display:inline-flex;align-items:center;gap:8px;justify-content:center">
        <span style="width:28px;height:28px;border-radius:8px;overflow:hidden;display:inline-flex;flex-shrink:0">
          <img src="${escapeHtml(appLogoUrl)}" alt="Logo" style="width:100%;height:100%;object-fit:cover" />
        </span>
        <span>PrinceWordHub</span>
      </span>`;
    } else {
      topbarTitle.textContent = 'PrinceWordHub';
    }
  }
}

/* ============================================================
   3. AUTH
   ============================================================ */
async function doSignup(e) {
  e.preventDefault();
  const btn = document.getElementById('signupBtn');
  btn.disabled = true;
  setMsg('signupMsg', 'Creating account...', '');

  const fullName = document.getElementById('signupName').value.trim();
  const email = document.getElementById('signupEmail').value.trim();
  const phone = document.getElementById('signupPhone').value.trim();
  const password = document.getElementById('signupPassword').value;
  const refCode = normalizeRef(document.getElementById('signupRef').value);

  const { error } = await supabaseClient.auth.signUp({
    email, password,
    options: { data: { full_name: fullName, phone, referred_by_code: refCode || null } }
  });

  btn.disabled = false;
  if (error) { setMsg('signupMsg', error.message, 'error'); return; }
  setMsg('signupMsg', 'Account created! Check your email to confirm, then sign in.', 'success');
}

async function doLogin(e) {
  e.preventDefault();
  const btn = document.getElementById('loginBtn');
  btn.disabled = true;
  setMsg('loginMsg', 'Signing in...', '');

  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;

  const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
  btn.disabled = false;
  if (error) { setMsg('loginMsg', error.message, 'error'); return; }

  loadApp(data.user);
}

/* ---------- 3.3 Logout ---------- */
async function doLogout() {
  await supabaseClient.auth.signOut();
  currentUser = null;
  currentProfile = null;

  document.getElementById('appScreen').classList.add('hidden');
  document.getElementById('bottomNav').classList.add('hidden');
  document.getElementById('menuBackdrop').classList.remove('active');
  document.getElementById('menuToggle').classList.remove('hidden');
  document.getElementById('menuToggle').setAttribute('aria-expanded', 'false');

  document.getElementById('authScreen').classList.add('hidden');
  document.getElementById('landingScreen').classList.remove('hidden');
  if (typeof renderLanding === 'function') {
    renderLanding();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
applyTheme('dark'); /* reset when logged out */
  window.scrollTo({ top: 0, behavior: 'smooth' });
  applyTheme('dark');
  bossStopRealtime();

  /* Clear saved section on logout */
  try { localStorage.removeItem('pwh_current_section'); } catch (e) {}
}

/* ---------- 3.4 Boot — strict single source of truth ---------- */
async function boot() {
  /* Load logo from landing_content once — used in auth + topbar + footer */
  try {
    const { data: logoRow } = await supabaseClient
      .from('settings').select('value').eq('key', 'landing_content').single();
    appLogoUrl = (logoRow && logoRow.value && logoRow.value.logo_url) || '';
    applyLogoToAuthAndTopbar();
  } catch (e) { /* ignore — logo is optional */ }

  const { data } = await supabaseClient.auth.getUser();
  

  document.getElementById('landingScreen').classList.add('hidden');
  document.getElementById('authScreen').classList.add('hidden');
  document.getElementById('appScreen').classList.add('hidden');

  if (data && data.user) {
    loadApp(data.user);
  } else {
    document.getElementById('landingScreen').classList.remove('hidden');
    if (typeof renderLanding === 'function') {
      renderLanding();
    }
  }
}


/* ============================================================
   4. APP BOOTSTRAP
   ============================================================ */
async function loadApp(user) {
  currentUser = user;
  applyLogoToAuthAndTopbar();   /* ensure logo applied on every screen switch */
  document.getElementById('landingScreen').classList.add('hidden');
  document.getElementById('authScreen').classList.add('hidden');
  document.getElementById('appScreen').classList.remove('hidden');
  document.getElementById('whoEmail').textContent = user.email;

  const { data: profile, error } = await supabaseClient
    .from('users').select('*').eq('id', user.id).single();

  if (error || !profile) {
    document.getElementById('contentCard').innerHTML =
      `<p class="msg error">Profile not found. (${error ? error.message : 'no row'})</p>`;
    return;
  }
  currentProfile = profile;

/* Apply saved theme */
applyTheme(profile.theme || 'dark');

const adminNav = document.getElementById('adminNavItem');
  if (adminNav) adminNav.classList.toggle('hidden', profile.role !== 'admin');

  const productsNav = document.getElementById('productsNavItem');
  if (productsNav) productsNav.classList.toggle('hidden', profile.role !== 'admin');

  if (profile.status === 'pending') {
    document.getElementById('bottomNav').classList.add('hidden');
    document.getElementById('menuBackdrop').classList.remove('active');
    document.getElementById('menuToggle').classList.add('hidden');
    await renderPaymentPage(profile);
  } else if (profile.status === 'active') {
    document.getElementById('menuToggle').classList.remove('hidden');
    document.getElementById('bottomNav').classList.add('hidden');

    /* Restore last section from localStorage (fallback to Home) */
    let savedSec = 'home';
    try {
      const stored = localStorage.getItem('pwh_current_section');
      if (stored) {
        /* Valid sections — anything showSection knows how to handle */
        const validSections = ['home','boss','team','marketplace','products','upgrade','withdraw','history','rushhour','profile','legal','notifications','bonuses','points','admin'];
        if (validSections.includes(stored)) {
          /* If saved section is admin → only restore if user is admin */
          if (stored === 'admin' && profile.role !== 'admin') {
            savedSec = 'home';
          } else {
            savedSec = stored;
          }
        }
      }
    } catch (e) {}

    showSection(savedSec);
  } else {
    document.getElementById('contentCard').innerHTML =
      `<p class="msg error">Account status: ${profile.status}</p>`;
  }

    loadNotificationCount();

  /* Send 24h-gated Boss reminder (no-op if already sent today) */
  if (profile.status === 'active') {
    supabaseClient.rpc('boss_send_reminder').then(() => loadNotificationCount()).catch(() => {});
  }
}
async function refreshProfile() {
  const { data } = await supabaseClient.from('users').select('*').eq('id', currentUser.id).single();
  if (data) currentProfile = data;
  return currentProfile;
}


/* ============================================================
   5. PAYMENT PAGE (pending users)
   ============================================================ */
async function renderPaymentPage(profile) {
  const { data: settingsRows } = await supabaseClient
    .from('settings').select('key,value').in('key', ['bank_details', 'tier_amounts']);
  const map = {};
  (settingsRows || []).forEach(r => map[r.key] = r.value);
  const bank = map.bank_details || {};
  const tierAmounts = map.tier_amounts || {};
  const amount = tierAmounts[profile.tier] || tierAmounts.starter || 20000;

  const { data: payments } = await supabaseClient
    .from('payments').select('*').eq('user_id', profile.id)
    .order('created_at', { ascending: false }).limit(1);
  const latest = payments && payments[0];

  let html = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
      <div style="font-weight:700;font-size:16px">Complete Registration</div>
      <span class="status-pill status-pending">Pending</span>
    </div>
    <p class="small-note">Hi ${profile.full_name || 'there'} — pay the registration fee and upload proof to activate.</p>
    <div class="section-title">Pay ₦${Number(amount).toLocaleString()}</div>
    <div style="margin-bottom:8px">
      <span class="${tierClass(profile.tier)}">${tierLabel(profile.tier)}</span>
    </div>
    <div class="bank-box">
      <span>Bank</span><strong>${bank.bank_name || '—'}</strong>
      <div class="copy-row" style="margin-top:8px">
        <div><span>Account Number</span><strong id="acctNo">${bank.account_number || '—'}</strong></div>
        <button class="copy-btn" onclick="copyAcct()">Copy</button>
      </div>
      <span style="margin-top:8px">Account Name</span><strong>${bank.account_name || '—'}</strong>
    </div>
  `;

  if (latest && latest.status === 'pending') {
    html += `<p class="msg success" style="margin-top:14px">Your payment proof was submitted. Waiting for admin approval.</p>`;
  } else {
    html += `
      <div class="section-title">Upload Proof of Payment</div>
      <label class="upload-box" for="proofInput" id="uploadBox">
        <i data-lucide="paperclip" class="pw-icon"></i> Tap to select screenshot / receipt
        <input type="file" id="proofInput" accept="image/*" onchange="onProofSelected()" />
      </label>
      <div class="msg" id="payMsg"></div>
      <button onclick="submitPayment('${profile.id}', ${amount})">Submit Payment Proof</button>
    `;
  }

  document.getElementById('contentCard').innerHTML = html;
}

function copyAcct() {
  const el = document.getElementById('acctNo');
  if (el) navigator.clipboard?.writeText(el.textContent.trim());
}

function onProofSelected() {
  const f = document.getElementById('proofInput').files[0];
  if (!f) return;
  selectedProofFile = f;
  document.getElementById('uploadBox').innerHTML =
    `✅ Selected: <b>${f.name}</b> <span style="color:#22d3a7">(tap to change)</span>
     <input type="file" id="proofInput" accept="image/*" onchange="onProofSelected()" />`;
}

async function submitPayment(userId, amount) {
  if (!selectedProofFile) { setMsg('payMsg', 'Select your payment proof first.', 'error'); return; }
  setMsg('payMsg', 'Uploading proof...', '');

  const filePath = `${userId}/${Date.now()}-${selectedProofFile.name}`;
  const { error: upErr } = await supabaseClient.storage
    .from('payment-proofs').upload(filePath, selectedProofFile, { upsert: false });
  if (upErr) { setMsg('payMsg', 'Upload failed: ' + upErr.message, 'error'); return; }

  const { error: payErr } = await supabaseClient.from('payments').insert({
    user_id: userId,
    tier: currentProfile.tier || 'starter',
    amount,
    payment_method: 'bank_transfer',
    proof_url: filePath,
    status: 'pending'
  });
  if (payErr) { setMsg('payMsg', 'Could not save: ' + payErr.message, 'error'); return; }

  setMsg('payMsg', 'Payment proof submitted! Waiting for admin approval.', 'success');
  setTimeout(() => loadApp(currentUser), 1200);
}


/* ============================================================
   6. MENU + SECTION ROUTER
   ============================================================ */
function toggleMenu() {
  const menu = document.getElementById('bottomNav');
  const backdrop = document.getElementById('menuBackdrop');
  const toggle = document.getElementById('menuToggle');
  const isClosed = menu.classList.contains('hidden');

  if (isClosed) {
    menu.classList.remove('hidden');
    backdrop.classList.add('active');
    toggle.setAttribute('aria-expanded', 'true');
  } else {
    menu.classList.add('hidden');
    backdrop.classList.remove('active');
    toggle.setAttribute('aria-expanded', 'false');
  }
}

function showSection(sec) {
  const prevSection = currentSection;
  currentSection = sec;

  /* Save current section to localStorage so refresh stays on same page */
  try { localStorage.setItem('pwh_current_section', sec); } catch (e) {}

  /* Stop Boss realtime when leaving the Boss page */
  if (prevSection === 'boss' && sec !== 'boss') {
    bossStopRealtime();
  }

  document.querySelectorAll('.nav-item').forEach(n =>
    n.classList.toggle('active', n.dataset.sec === sec)
  );

  document.getElementById('bottomNav').classList.add('hidden');
  document.getElementById('menuBackdrop').classList.remove('active');
  document.getElementById('menuToggle').setAttribute('aria-expanded', 'false');

  if (sec === 'home') renderHome();
  else if (sec === 'boss') renderBoss();
  else if (sec === 'marketplace') renderMarketplace();
else if (sec === 'team') renderTeam();
  else if (sec === 'rushhour') renderRushHour();
  else if (sec === 'bonuses') renderBonuses();
  else if (sec === 'points') renderPoints();
  else if (sec === 'products') renderProducts();
  else if (sec === 'upgrade') renderUpgrade();
  else if (sec === 'withdraw') renderWithdraw();
  else if (sec === 'history') renderHistory();
  else if (sec === 'notifications') renderNotifications();
  else if (sec === 'admin') renderAdmin();
  else if (sec === 'profile') renderProfile();
  else if (sec === 'legal') renderLegal();
}


/* ============================================================
   7. MEMBER: HOME
   ============================================================ */
async function renderHome() {
  const profile = await refreshProfile();
  const referralLink = `${location.origin}/?ref=${profile.referral_code}`;

  const { count: teamCount } = await supabaseClient
    .from('users').select('id', { count: 'exact', head: true })
    .eq('referred_by', profile.id);

  const { data: rhNotif, error: rhNotifError } = await supabaseClient
    .from('notifications').select('*')
    .eq('user_id', currentUser.id)
    .eq('notification_type', 'rush_hour_ready')
    .eq('is_read', false)
    .order('created_at', { ascending: false }).limit(1);

  let rushHourBanner = '';
  if (rhNotifError) {
    rushHourBanner = `<p class="msg error">${escapeHtml(rhNotifError.message)}</p>`;
  } else if (rhNotif && rhNotif[0]) {
    rushHourBanner = `
      <div class="bank-box" style="border-style:solid;border-color:rgba(34,211,167,.5);background:rgba(34,211,167,.08);margin-bottom:10px">
        <strong style="color:var(--accent);font-size:14px">🎉 Rush Hour Ready!</strong>
        <div style="font-size:12.5px;color:var(--muted);margin-top:4px">${escapeHtml(rhNotif[0].message)}</div>
        <button class="small" style="margin-top:8px" onclick="showSection('rushhour')">View Rush Hour</button>
      </div>
    `;
  }

/* Fetch points + bonuses summary for Home */
let pointsSummary = { points: 0 };
try {
  const { data: ptsData } = await supabaseClient.rpc('get_user_points');
  if (ptsData) pointsSummary = ptsData;
} catch (e) {}

let bonusCount = 0;
try {
  const { data: bonData } = await supabaseClient.rpc('get_user_bonuses');
  if (Array.isArray(bonData)) {
    bonusCount = bonData.filter(b => !b.claimed).length;
  }
} catch (e) {}

/* Boss next-unlock banner */
let bossBanner = '';
try { bossBanner = await bossRenderHomeBanner(); } catch (e) {}
/* Demo mode indicator */
let demoBanner = '';
if (currentProfile && currentProfile.role === 'admin') {
  try {
    const { data: ds } = await supabaseClient.rpc('demo_status');
    const hasDemo = ds && ((ds.users||0) + (ds.payments||0) + (ds.sales||0) + (ds.withdrawals||0)) > 0;
    if (hasDemo) {
      demoBanner = `<div style="background:rgba(251,191,36,.12);border:1px solid rgba(251,191,36,.35);color:var(--warn);padding:8px 12px;border-radius:10px;font-size:12px;font-weight:700;text-align:center;margin-bottom:10px">🎮 Demo data active (${ds.users||0} users) — <span style="text-decoration:underline;cursor:pointer" onclick="showSection('admin')">manage in Admin → Demo</span></div>`;
    }
  } catch (e) {}
}

document.getElementById('contentCard').innerHTML = `
  ${demoBanner}
  ${rushHourBanner}
  ${bossBanner}
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
      <div style="font-weight:700;font-size:16px">Welcome, ${profile.full_name || 'Member'}</div>
      <span class="status-pill status-active">Active</span>
    </div>
    <div class="dash-grid">
      <div class="stat"><span>Wallet</span><strong>₦${Number(profile.wallet_balance || 0).toLocaleString()}</strong></div>
      <div class="stat"><span>Level</span><strong>L${profile.level || 1}</strong></div>
      <div class="stat" style="cursor:pointer" onclick="showSection('points')"><span>Points</span><strong>${pointsSummary.points || 0}</strong></div>
      <div class="stat" style="cursor:pointer" onclick="showSection('bonuses')"><span>Bonuses${bonusCount > 0 ? ` <span style="color:var(--accent);font-size:10px">● ${bonusCount} new</span>` : ''}</span><strong>🎁</strong></div>
    </div>
    <div class="section-title">Your ID & Referral Link</div>
    <div class="bank-box" style="border-style:solid">
      <span>Your ID / Referral Code</span><strong>${profile.referral_code}</strong>
    </div>
    <div class="ref-link" id="refLink">${referralLink}</div>
    <button class="copy-btn" style="width:100%;margin-top:8px;padding:10px" onclick="copyRef()">Copy Referral Link</button>
    ${await renderHomeTierCards()}
  `;
}

/* ---------- 7.x Home: "My Tiers" cards with earnings ---------- */
async function renderHomeTierCards() {
  try {
    const [{ data: tiersData }, { data: summaryData }] = await Promise.all([
      supabaseClient.rpc('get_user_tiers', { p_user_id: currentUser.id }),
      supabaseClient.rpc('get_user_tier_summary', { p_user_id: currentUser.id })
    ]);

    if (!Array.isArray(tiersData) || tiersData.length === 0) return '';

    return `
      <div class="section-title">My Tiers (${tiersData.length})</div>
      ${tiersData.map(t => {
        const sum = (summaryData && summaryData[t.tier]) || { locked: 0, earned: 0, withdrawn: 0 };
        return `
          <div class="stat" style="margin-bottom:8px;cursor:pointer" onclick="_bossCurrentTier='${t.tier}'; showSection('boss');">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <span class="${tierClass(t.tier)}">${tierLabel(t.tier)}</span>
              <span style="font-size:11px;color:var(--accent)">View tree →</span>
            </div>
            <div class="dash-grid" style="margin-top:0">
              <div class="stat" style="margin:0"><span>Earned</span><strong>₦${Number(sum.earned).toLocaleString()}</strong></div>
              <div class="stat" style="margin:0"><span>Locked</span><strong>₦${Number(sum.locked).toLocaleString()}</strong></div>
            </div>
            <div style="font-size:11.5px;color:var(--muted);margin-top:6px">
              ${t.galaxy_id ? 'Active in Galaxy' : 'Not placed yet'}
              ${t.task_done ? ' · ✓ Task done' : ''}
            </div>
          </div>
        `;
      }).join('')}
      <button type="button" class="small" style="width:100%;margin-top:6px" onclick="showSection('upgrade')">+ Add another tier</button>
    `;
  } catch (e) {
    return '';
  }
}

function copyRef() {
  const el = document.getElementById('refLink');
  if (el) navigator.clipboard?.writeText(el.textContent.trim());
}


/* ============================================================
   8. MEMBER: TEAM
   ============================================================ */
async function renderTeam() {
  document.getElementById('contentCard').innerHTML = '<p class="small-note">Loading team...</p>';

  const { data, error } = await supabaseClient
    .from('users').select('id, full_name, email, referral_code, referred_by, level, status, created_at')
    .order('created_at', { ascending: true });

  if (error) {
    document.getElementById('contentCard').innerHTML = `<p class="msg error">${escapeHtml(error.message)}</p>`;
    return;
  }

  const users = data || [];
  const childrenMap = Object.create(null);
  users.forEach(user => {
    if (!user.referred_by) return;
    if (!childrenMap[user.referred_by]) childrenMap[user.referred_by] = [];
    childrenMap[user.referred_by].push(user);
  });

  function countDownline(userId, ancestors = new Set()) {
    if (ancestors.has(userId)) return 0;
    const nextAncestors = new Set(ancestors);
    nextAncestors.add(userId);
    return (childrenMap[userId] || []).reduce(
      (count, child) => count + 1 + countDownline(child.id, nextAncestors), 0
    );
  }

  function renderTree(userId, depth, maxDepth) {
    if (depth > maxDepth) return '';
    const children = childrenMap[userId] || [];
    return children.map(child => {
      const subCount = countDownline(child.id);
      const status = child.status || 'pending';
      return `
        <div class="stat" style="margin-bottom:8px; margin-left:${Math.min(depth * 14, 56)}px; border-left: 2px solid rgba(34,211,167,.3);">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <div>
              <strong style="font-size:13.5px">${escapeHtml(child.full_name || '—')}</strong>
              <div style="font-size:11.5px;color:var(--muted)">
                ${escapeHtml(child.email)} · ${escapeHtml(child.referral_code)} · L${escapeHtml(child.level || 1)}
              </div>
              ${subCount > 0 ? `<div style="font-size:11.5px;color:var(--accent)">↓ ${subCount} in downline</div>` : ''}
            </div>
            <span class="status-pill ${status === 'active' ? 'status-active' : 'status-pending'}">${escapeHtml(status)}</span>
          </div>
        </div>
        ${renderTree(child.id, depth + 1, maxDepth)}
      `;
    }).join('');
  }

  const directCount = (childrenMap[currentUser.id] || []).length;
  const totalDownline = countDownline(currentUser.id);

  if (directCount === 0) {
    document.getElementById('contentCard').innerHTML = `
      <div class="section-title">My Team</div>
      <div class="dash-grid">
        <div class="stat"><span>Direct</span><strong>0</strong></div>
        <div class="stat"><span>Total Downline</span><strong>0</strong></div>
      </div>
      <p class="small-note">No referrals yet. Share your referral link to build your team.</p>
    `;
    return;
  }

  document.getElementById('contentCard').innerHTML = `
    <div class="section-title">My Team</div>
    <div class="dash-grid">
      <div class="stat"><span>Direct</span><strong>${directCount}</strong></div>
      <div class="stat"><span>Total Downline</span><strong>${totalDownline}</strong></div>
    </div>
    <div class="section-title">Team Tree</div>
    ${renderTree(currentUser.id, 0, 7)}
  `;
}


/* ============================================================
   9. MEMBER: PRODUCTS
   ============================================================ */
async function renderProducts() {
  document.getElementById('contentCard').innerHTML = '<p class="small-note">Loading products...</p>';
  const isAdmin = currentProfile && currentProfile.role === 'admin';

  let productsQuery = supabaseClient
    .from('products').select('*').order('created_at', { ascending: false });
  if (!isAdmin) productsQuery = productsQuery.eq('is_active', true);

  const { data, error } = await productsQuery;
  if (error) {
    document.getElementById('contentCard').innerHTML = `<p class="msg error">${error.message}</p>`;
    return;
  }
  const products = data || [];
  let html = '';

  if (isAdmin) {
    html += `
      <div class="section-title">Add New Product</div>
      <div class="field"><label>Title</label><input type="text" id="pTitle" placeholder="e.g. AI Sales Ebook" /></div>
      <div class="field"><label>Description</label><input type="text" id="pDesc" placeholder="Short description" /></div>
      <div class="field"><label>Price (₦)</label><input type="number" id="pPrice" placeholder="20000" min="0" step="0.01" /></div>
      <div class="field"><label>Seller %</label><input type="number" id="pSeller" placeholder="10" min="0" max="100" /></div>
      <div class="field"><label>Platform %</label><input type="number" id="pPlatform" placeholder="90" min="0" max="100" /></div>
      <div class="field">
        <label>Access Rule</label>
        <select id="pAccess">
          <option value="all">All members</option>
          <option value="level_2">Level 2+</option>
          <option value="level_3">Level 3+</option>
          <option value="silver">Silver tier+</option>
          <option value="gold">Gold tier only</option>
        </select>
      </div>
      <div class="field">
        <label>Content Type</label>
        <select id="pContentType" onchange="onContentTypeChange()">
          <option value="product">Product (sellable)</option>
          <option value="lesson">Lesson (single video — free learn)</option>
          <option value="class">Class (video series — free learn)</option>
        </select>
      </div>

      <div id="pProductFields">
        <div class="field">
          <label>Delivery — upload a file OR paste a link</label>
          <input type="file" id="pFile" accept="*/*" onchange="onProductFileSelected()" />
          <div class="small-note" id="pFileName"></div>
          <input type="text" id="pUrl" placeholder="…or paste a download link" style="margin-top:6px" />
        </div>
      </div>

      <div id="pLessonFields" style="display:none">
        <div class="field">
          <label>YouTube URL</label>
          <input type="text" id="pYoutubeUrl" placeholder="https://youtube.com/watch?v=..." />
        </div>
        <div class="field">
          <label>Duration (e.g. 12:30)</label>
          <input type="text" id="pDuration" placeholder="12:30" />
        </div>
      </div>

      <div id="pClassFields" style="display:none">
        <div class="field">
          <label>Video series — add each lesson</label>
          <div id="pSeriesList"></div>
          <button type="button" class="small" onclick="pAddSeriesRow()" style="margin-top:6px">＋ Add lesson video</button>
        </div>
      </div>
      <button type="button" onclick="adminAddProduct()">Add Product</button>
      <div class="msg" id="pMsg"></div>
      <div class="section-title">Existing Products (${products.length})</div>
    `;
  } else {
    html += `<div class="section-title">Available Products (${products.length})</div>`;
  }

  if (products.length === 0) {
    html += '<p class="small-note">No products available yet. Admin will add them soon.</p>';
  } else {
    html += products.map(product => `
      <div class="stat" style="margin-bottom:10px">
        <div style="display:flex;justify-content:space-between;align-items:flex-start">
          <div>
            <strong style="font-size:14px">${product.title}</strong>
            <div style="font-size:12px;color:var(--muted);margin-top:2px">${product.description || ''}</div>
            <div style="font-size:12px;color:var(--muted);margin-top:4px">
              Seller earns ${product.seller_percent}% · ${product.access_rule === 'all' ? 'All members' : product.access_rule}
            </div>
            ${!product.is_active ? '<div class="msg error">Inactive</div>' : ''}
          </div>
          <strong style="color:var(--accent)">₦${Number(product.price).toLocaleString()}</strong>
        </div>
        ${isAdmin ? `
          <div style="display:flex;gap:8px;margin-top:8px">
            <button class="small" style="flex:1" onclick="adminToggleProduct('${product.id}', ${Boolean(product.is_active)})">
              ${product.is_active ? 'Deactivate' : 'Activate'}
            </button>
            <button class="small danger" style="flex:1" onclick="adminDeleteProduct('${product.id}')">Delete</button>
          </div>
        ` : `
          <button class="small" style="margin-top:10px;width:100%" onclick="openSalePrompt('${product.id}', '${encodeURIComponent(product.title || '').replace(/'/g, '%27')}', ${Number(product.price)})">
            Sell This Product
          </button>
        `}
      </div>
    `).join('');
  }

  document.getElementById('contentCard').innerHTML = html;
}

function onProductFileSelected() {
  const input = document.getElementById('pFile');
  const file = input && input.files && input.files[0];
  if (!file) { productFileToUpload = null; document.getElementById('pFileName').textContent = ''; return; }
  if (file.size > 50 * 1024 * 1024) {
    productFileToUpload = null; input.value = '';
    document.getElementById('pFileName').textContent = 'File must be 50 MB or smaller.';
    return;
  }
  productFileToUpload = file;
  document.getElementById('pFileName').textContent = `Selected: ${file.name} (${(file.size/1024/1024).toFixed(2)} MB)`;
}

/* ---------- 9.1b Content type toggle ---------- */
function onContentTypeChange() {
  const type = document.getElementById('pContentType').value;
  document.getElementById('pProductFields').style.display = (type === 'product') ? 'block' : 'none';
  document.getElementById('pLessonFields').style.display = (type === 'lesson') ? 'block' : 'none';
  document.getElementById('pClassFields').style.display = (type === 'class') ? 'block' : 'none';
}

/* ---------- 9.1c Extract YouTube ID ---------- */
function extractYouTubeId(url) {
  if (!url) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /^([a-zA-Z0-9_-]{11})$/
  ];
  for (const p of patterns) {
    const m = url.match(p);
    if (m) return m[1];
  }
  return null;
}

/* ---------- 9.1d Class series editor ---------- */
let _pSeriesRows = 0;
function pAddSeriesRow() {
  const list = document.getElementById('pSeriesList');
  const idx = _pSeriesRows++;
  const row = document.createElement('div');
  row.style.cssText = 'background:rgba(4,9,20,.5);border:1px solid rgba(148,163,184,.15);border-radius:8px;padding:8px;margin-bottom:6px';
  row.dataset.seriesRow = '1';
  row.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
      <strong style="font-size:12px">Lesson ${idx + 1}</strong>
      <button type="button" class="small danger" onclick="this.parentElement.parentElement.remove()" style="padding:4px 8px;font-size:11px">Remove</button>
    </div>
    <input type="text" class="p-series-url" placeholder="YouTube URL" style="margin-bottom:4px" />
    <input type="text" class="p-series-title" placeholder="Title (e.g. Lesson 1 — Introduction)" style="margin-bottom:4px" />
    <input type="text" class="p-series-duration" placeholder="Duration (e.g. 12:30)" />
  `;
  list.appendChild(row);
}

async function adminAddProduct() {
  if (!currentProfile || currentProfile.role !== 'admin') {
    setMsg('pMsg', 'Admin access only.', 'error'); return;
  }

  const title = document.getElementById('pTitle').value.trim();
  const desc = document.getElementById('pDesc').value.trim();
  const contentType = document.getElementById('pContentType').value;
  const access = document.getElementById('pAccess').value;

  if (!title) { setMsg('pMsg', 'Title is required.', 'error'); return; }

  let price = 0;
  let sellerPct = 0;
  let platformPct = 100;
  let fileUrl = null;
  let youtubeUrl = null;
  let youtubeVideoId = null;
  let youtubeSeries = [];
  let duration = null;

  if (contentType === 'product') {
    price = Number(document.getElementById('pPrice').value);
    sellerPct = Number(document.getElementById('pSeller').value);
    platformPct = Number(document.getElementById('pPlatform').value);
    const urlInput = document.getElementById('pUrl').value.trim();

    if (!price) { setMsg('pMsg', 'Price is required for products.', 'error'); return; }
    if (!sellerPct || !platformPct || sellerPct + platformPct !== 100) {
      setMsg('pMsg', 'Seller % + Platform % must equal 100.', 'error'); return;
    }
    if (!productFileToUpload && !urlInput) {
      setMsg('pMsg', 'Provide a file to upload OR paste a delivery link.', 'error'); return;
    }

    fileUrl = urlInput || null;
    if (productFileToUpload) {
      const safeName = productFileToUpload.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${Date.now()}-${safeName}`;
      const { error: upErr } = await supabaseClient.storage
        .from('product-files').upload(path, productFileToUpload, { upsert: false });
      if (upErr) { setMsg('pMsg', 'Upload failed: ' + upErr.message, 'error'); return; }
      const { data: publicUrl } = supabaseClient.storage.from('product-files').getPublicUrl(path);
      fileUrl = publicUrl.publicUrl;
    }
  } else if (contentType === 'lesson') {
    youtubeUrl = document.getElementById('pYoutubeUrl').value.trim();
    duration = document.getElementById('pDuration').value.trim() || null;
    if (!youtubeUrl) { setMsg('pMsg', 'YouTube URL is required for lessons.', 'error'); return; }
    youtubeVideoId = extractYouTubeId(youtubeUrl);
    if (!youtubeVideoId) { setMsg('pMsg', 'Could not extract YouTube video ID from URL.', 'error'); return; }
  } else if (contentType === 'class') {
    const rows = document.querySelectorAll('[data-series-row]');
    if (rows.length === 0) { setMsg('pMsg', 'Add at least one lesson video for a class.', 'error'); return; }
    for (const row of rows) {
      const url = row.querySelector('.p-series-url').value.trim();
      const t = row.querySelector('.p-series-title').value.trim();
      const d = row.querySelector('.p-series-duration').value.trim();
      const vid = extractYouTubeId(url);
      if (!vid) { setMsg('pMsg', 'Invalid YouTube URL in one of the lessons.', 'error'); return; }
      youtubeSeries.push({ video_id: vid, title: t || 'Untitled', duration: d || null });
    }
    if (youtubeSeries.length > 0) {
      youtubeVideoId = youtubeSeries[0].video_id;
      youtubeUrl = 'https://www.youtube.com/watch?v=' + youtubeVideoId;
    }
  }

  setMsg('pMsg', 'Saving...', '');

  const { error } = await supabaseClient.from('products').insert({
    title, description: desc, price,
    seller_percent: sellerPct, platform_percent: platformPct,
    access_rule: access, is_active: true,
    content_type: contentType,
    file_url: fileUrl,
    youtube_url: youtubeUrl,
    youtube_video_id: youtubeVideoId,
    youtube_series: youtubeSeries,
    duration: duration,
    created_by: currentUser.id
  });

  if (error) { setMsg('pMsg', error.message, 'error'); return; }

  setMsg('pMsg', 'Product added successfully!', 'success');
  productFileToUpload = null;
  setTimeout(renderProducts, 900);
}

async function adminToggleProduct(id, currentlyActive) {
  if (!currentProfile || currentProfile.role !== 'admin') { alert('Admin access only.'); return; }
  const { error } = await supabaseClient
    .from('products').update({ is_active: !currentlyActive }).eq('id', id);
  if (error) { alert('Error: ' + error.message); return; }
  await renderProducts();
}

async function adminDeleteProduct(id) {
  if (!currentProfile || currentProfile.role !== 'admin') { alert('Admin access only.'); return; }
  if (!confirm('Delete this product? This cannot be undone.')) return;
  const { error } = await supabaseClient.from('products').delete().eq('id', id);
  if (error) { alert('Error: ' + error.message); return; }
  await renderProducts();
}

async function openSalePrompt(productId, title, price) {
  title = decodeURIComponent(title);
  const buyerName = prompt(`Selling: ${title} (₦${price})\n\nBuyer's name:`) || '';
  if (!buyerName) return;
  const buyerContact = prompt('Buyer contact (phone/email, optional):') || '';

  const { data, error } = await supabaseClient.rpc('record_sale', {
    p_product_id: productId,
    p_sale_amount: price,
    p_buyer_name: buyerName,
    p_buyer_contact: buyerContact
  });

  if (error) { alert('Error: ' + error.message); return; }

  const saleId = data && data.sale_id;
  const deliveryLink = saleId ? `${location.origin}/deliver.html?sale=${saleId}` : null;

  if (deliveryLink) {
    prompt('Sale recorded ✅. Copy and send this link to the buyer:', deliveryLink);
  } else {
    alert('Sale recorded! ' + JSON.stringify(data));
  }

  renderProducts();
  loadNotificationCount();
}


/* ============================================================
   10. MEMBER: WITHDRAW
   ============================================================ */
async function renderWithdraw() {
  const profile = await refreshProfile();

  const { data: settingsRows } = await supabaseClient
    .from('settings').select('key,value').in('key', ['withdrawal_fee', 'min_withdrawal']);
  const map = {};
  (settingsRows || []).forEach(r => map[r.key] = r.value);
  const fee = Number(map.withdrawal_fee || 50);
  const min = Number(map.min_withdrawal || 1000);

  const { data: history } = await supabaseClient
    .from('withdrawals').select('*').eq('user_id', profile.id)
    .order('created_at', { ascending: false }).limit(20);

  const savedBank = profile.bank_name || '';
  const savedAcct = profile.account_number || '';
  const savedName = profile.account_name || '';

  document.getElementById('contentCard').innerHTML = `
    <div class="section-title">Request Withdrawal</div>
    <div class="dash-grid">
      <div class="stat"><span>Wallet Balance</span><strong>₦${Number(profile.wallet_balance || 0).toLocaleString()}</strong></div>
      <div class="stat"><span>Fee</span><strong>₦${fee}</strong></div>
    </div>
    <p class="small-note">Minimum withdrawal: ₦${min}. A flat ₦${fee} fee is deducted. Net payout = amount − ₦${fee}.</p>

    <div class="field">
      <label>Amount (₦)</label>
      <input type="number" id="wAmount" placeholder="${min}" min="${min}" oninput="updateWithdrawPreview(${fee})" />
    </div>
    <div class="small-note" id="wPreview"></div>

    <div class="section-title" style="margin-top:14px">Bank Details</div>
    <div class="field"><label>Bank Name</label><input type="text" id="wBank" value="${escapeHtml(savedBank)}" placeholder="e.g. First Bank" /></div>
    <div class="field"><label>Account Number</label><input type="text" id="wAcct" value="${escapeHtml(savedAcct)}" placeholder="0123456789" /></div>
    <div class="field"><label>Account Name</label><input type="text" id="wName" value="${escapeHtml(savedName)}" placeholder="Your name" /></div>

    <button onclick="submitWithdrawal()">Request Withdrawal</button>
    <div class="msg" id="wMsg"></div>

    <div class="section-title">Withdrawal History</div>
    ${(!history || history.length === 0) ? '<p class="small-note">No withdrawals yet.</p>' : history.map(w => {
      const proofHtml = w.status === 'paid' && w.payment_proof
        ? `<button class="small" style="margin-top:6px" data-proof="${escapeHtml(w.payment_proof)}"><i data-lucide="file-text" class="pw-icon"></i> View Payment Proof</button>`
        : '';
      return `
        <div class="stat" style="margin-bottom:8px">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <div>
              <strong>₦${Number(w.requested_amount).toLocaleString()}</strong>
              <div style="font-size:12px;color:var(--muted)">Net: ₦${Number(w.net_payout).toLocaleString()} (fee ₦${w.withdrawal_fee})</div>
              <div style="font-size:12px;color:var(--muted)">${new Date(w.created_at).toLocaleString()}</div>
            </div>
            <span class="status-pill ${w.status === 'paid' ? 'status-active' : 'status-pending'}">${w.status}</span>
          </div>
          ${proofHtml}
        </div>
      `;
    }).join('')}
  `;

  document.querySelectorAll('[data-proof]').forEach(btn => {
    btn.addEventListener('click', () => openProof(btn.dataset.proof));
  });
}

function updateWithdrawPreview(fee) {
  const el = document.getElementById('wPreview');
  const amount = Number(document.getElementById('wAmount').value || 0);
  if (!el) return;
  if (!amount) { el.textContent = ''; return; }
  const net = amount - fee;
  el.textContent = `You will receive ₦${net > 0 ? net.toLocaleString() : 0} after ₦${fee} fee.`;
}

async function submitWithdrawal() {
  const amount = Number(document.getElementById('wAmount').value);
  const bank = document.getElementById('wBank').value.trim();
  const acct = document.getElementById('wAcct').value.trim();
  const name = document.getElementById('wName').value.trim();

  if (!amount || !bank || !acct || !name) {
    setMsg('wMsg', 'Fill all fields.', 'error'); return;
  }

  const fee = 50;
  if (!confirm(`Withdraw ₦${amount.toLocaleString()}?\n\nNet payout: ₦${(amount - fee).toLocaleString()} after fee.`)) {
    return;
  }

  setMsg('wMsg', 'Submitting...', '');

  const { error: saveErr } = await supabaseClient
    .from('users')
    .update({ bank_name: bank, account_number: acct, account_name: name })
    .eq('id', currentUser.id);
  if (saveErr) {
    setMsg('wMsg', 'Could not save bank details: ' + saveErr.message, 'error');
    return;
  }

  const { data, error } = await supabaseClient.rpc('request_withdrawal', {
    p_amount: amount,
    p_bank_name: bank,
    p_account_number: acct,
    p_account_name: name
  });

  if (error) { setMsg('wMsg', error.message, 'error'); return; }
  if (data.status !== 'pending') {
    setMsg('wMsg', data.status + ': ' + JSON.stringify(data), 'error');
    return;
  }

  setMsg('wMsg', 'Withdrawal requested. Admin will process it.', 'success');
  await refreshProfile();
  setTimeout(renderWithdraw, 1000);
}


/* ============================================================
   11. HISTORY (wallet ledger) — with tier filter
   ============================================================ */
let _historyTierFilter = 'all';

async function renderHistory() {
  const { data, error } = await supabaseClient
    .from('wallet_ledger').select('*').eq('user_id', currentUser.id)
    .order('created_at', { ascending: false }).limit(100);

  if (error) { document.getElementById('contentCard').innerHTML = `<p class="msg error">${error.message}</p>`; return; }

  /* Get tiers user is in — for filter tabs */
  const { data: tiersData } = await supabaseClient
    .rpc('get_user_tiers', { p_user_id: currentUser.id });
  const userTiers = (Array.isArray(tiersData) ? tiersData : []).map(t => t.tier);

  /* Filter entries by tier */
  let entries = data || [];
  if (_historyTierFilter !== 'all') {
    entries = entries.filter(e => e.tier === _historyTierFilter);
  }

  const filterHtml = userTiers.length > 0 ? `
    <div class="boss-tiers-tabs" style="margin-bottom:12px">
      <button type="button" class="boss-tier-tab ${_historyTierFilter === 'all' ? 'active' : ''}" onclick="historyFilter('all')">All</button>
      ${userTiers.map(t => `
        <button type="button" class="boss-tier-tab ${_historyTierFilter === t ? 'active' : ''}" onclick="historyFilter('${t}')">
          ${escapeHtml(tierLabel(t))}
        </button>
      `).join('')}
    </div>
  ` : '';

  if (entries.length === 0) {
    document.getElementById('contentCard').innerHTML = `
      <div class="section-title">Wallet History</div>
      ${filterHtml}
      <p class="small-note">No transactions yet${_historyTierFilter !== 'all' ? ' for this tier' : ''}.</p>
    `;
    return;
  }

  document.getElementById('contentCard').innerHTML = `
    <div class="section-title">Wallet History</div>
    ${filterHtml}
    ${entries.map(e => `
      <div class="stat" style="margin-bottom:8px">
        <div style="display:flex;justify-content:space-between">
          <div>
            <strong style="font-size:13px">${escapeHtml(entryTypeLabel(e.entry_type))}</strong>
            ${e.tier ? `<span class="${tierClass(e.tier)}" style="margin-left:6px;font-size:10px;padding:2px 6px">${escapeHtml(tierLabel(e.tier))}</span>` : ''}
            <div style="font-size:11.5px;color:var(--muted)">${new Date(e.created_at).toLocaleString()}</div>
            <div style="font-size:11.5px;color:var(--muted)">${escapeHtml(e.description || '')}</div>
          </div>
          <strong style="color:${e.amount >= 0 ? 'var(--accent)' : 'var(--danger)'}">
            ${e.amount >= 0 ? '+' : ''}₦${Number(e.amount).toLocaleString()}
          </strong>
        </div>
      </div>
    `).join('')}
  `;
}

/* ---------- 11.x History: entry type prettifier ---------- */
const ENTRY_TYPE_LABELS = {
  registration_completed: 'Registration Completed',
  registration_fee: 'Registration Fee',
  network_override: 'Network Override',
  network_override_locked: 'Network Override (Locked)',
  sale_commission: 'Sale Commission',
  cycle_reward: 'Cycle Reward',
  level_unlocked: 'Level Unlocked',
  rush_hour_bonus: 'Rush Hour Bonus',
  registration_renewal: 'Registration Renewal',
  rush_hour_reentry: 'Registration Renewal',
  withdrawal: 'Withdrawal',
  withdrawal_request: 'Withdrawal Request',
  withdrawal_rejected_refund: 'Withdrawal Refund',
  tier_upgrade: 'Tier Upgrade',
  admin_adjustment: 'Admin Adjustment',
  upgrade_fee: 'Upgrade Fee'
};

function entryTypeLabel(t) {
  if (!t) return '';
  return ENTRY_TYPE_LABELS[t] || t.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function historyFilter(tier) {
  _historyTierFilter = tier;
  renderHistory();
}


/* ---------- 12. MEMBER: RUSH HOUR (tier-aware) ---------- */
let _rushHourCurrentTier = null;

async function renderRushHour() {
  document.getElementById('contentCard').innerHTML = '<p class="small-note">Loading Rush Hour...</p>';

  /* Get user's tiers */
  const { data: tiersData } = await supabaseClient
    .rpc('get_user_tiers', { p_user_id: currentUser.id });
  const userTiers = Array.isArray(tiersData) ? tiersData : [];

  if (userTiers.length === 0) {
    document.getElementById('contentCard').innerHTML = '<div class="section-title"><i data-lucide="zap" class="pw-icon"></i> Rush Hour</div><p class="small-note">No active tiers.</p>';
    return;
  }

  if (!_rushHourCurrentTier || !userTiers.some(t => t.tier === _rushHourCurrentTier)) {
    _rushHourCurrentTier = userTiers[0].tier;
  }

  const currentTier = _rushHourCurrentTier;

  /* Tabs */
  const tabsHtml = `
    <div class="boss-tiers-tabs" style="margin-bottom:12px">
      ${userTiers.map(t => `
        <button type="button" class="boss-tier-tab ${t.tier === currentTier ? 'active' : ''}" onclick="rushHourSwitchTier('${t.tier}')">
          ${escapeHtml(tierLabel(t.tier))}
        </button>
      `).join('')}
    </div>
  `;

  /* Get galaxy for selected tier */
  const ut = userTiers.find(t => t.tier === currentTier);
  let galaxyInfo = '<p class="small-note">You are not placed in a Galaxy yet.</p>';

  if (ut && ut.galaxy_id) {
    const { data: galaxy } = await supabaseClient
      .from('galaxies').select('*').eq('id', ut.galaxy_id).single();

    if (galaxy) {
      const totalSlots = Number(galaxy.total_slots) || 0;
      const filledSlots = Number(galaxy.filled_slots) || 0;
      const pct = totalSlots > 0 ? Math.min(100, Math.max(0, Math.round((filledSlots / totalSlots) * 100))) : 0;

      galaxyInfo = `
        <div class="dash-grid">
          <div class="stat"><span>Your Galaxy</span><strong>#${escapeHtml(String(galaxy.id).slice(0, 6))}</strong></div>
          <div class="stat"><span>Cycle</span><strong>${escapeHtml(galaxy.cycle_number)}</strong></div>
          <div class="stat"><span>Filled</span><strong>${filledSlots} / ${totalSlots}</strong></div>
          <div class="stat"><span>Progress</span><strong>${pct}%</strong></div>
        </div>
        <div style="height:8px;background:rgba(148,163,184,.15);border-radius:999px;margin-top:8px;overflow:hidden">
          <div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#34f5c5,#22d3a7,#3b82f6)"></div>
        </div>
      `;
    }
  }

  /* History for selected tier */
  const { data: logs } = await supabaseClient
    .from('rush_hour_log').select('*')
    .eq('user_id', currentUser.id)
    .eq('tier', currentTier)
    .order('created_at', { ascending: false }).limit(30);
  const logList = logs || [];

  /* Admin simulate button — only for current tier */
  const adminTest = currentProfile && currentProfile.role === 'admin'
    ? `<button class="small" style="margin-top:10px;width:100%" onclick="adminSimulateRushHour('${currentTier}')"><i data-lucide="flask-conical" class="pw-icon"></i> Admin: Simulate Galaxy Complete</button>`
    : '';

  document.getElementById('contentCard').innerHTML = `
    ${tabsHtml}
    <div class="section-title"><i data-lucide="zap" class="pw-icon"></i> Rush Hour · ${escapeHtml(tierLabel(currentTier))}</div>
    <p class="small-note">When your Galaxy fills all 127 slots, your cycle completes automatically — registration renewal is deducted from your wallet, and the Galaxy resets for Cycle +1.</p>

    <div class="section-title">Current Galaxy</div>
    ${galaxyInfo}

    ${adminTest}

    <div class="section-title">Cycle History (${logList.length})</div>
    ${logList.length === 0 ? '<p class="small-note">No completed cycles yet.</p>' : logList.map(log => `
      <div class="stat" style="margin-bottom:8px">
        <div style="display:flex;justify-content:space-between">
          <div>
            <strong style="font-size:13.5px">${escapeHtml(log.action)} · Cycle ${escapeHtml(log.cycle_number)}</strong>
            <div style="font-size:11.5px;color:var(--muted)">${new Date(log.created_at).toLocaleString()}</div>
            <div style="font-size:11.5px;color:var(--muted)">${escapeHtml(log.notes || '')}</div>
          </div>
          <div style="text-align:right">
            <div style="font-size:12px;color:var(--danger)">−₦${Number(log.wallet_debit || 0).toLocaleString()}</div>
          </div>
        </div>
      </div>
    `).join('')}
  `;
}

function rushHourSwitchTier(tier) {
  _rushHourCurrentTier = tier;
  renderRushHour();
}

async function adminSimulateRushHour(tier) {
  if (!currentProfile || currentProfile.role !== 'admin') { alert('Admin only.'); return; }
  if (!confirm('Run complete_galaxy() on the ' + (tier ? tierLabel(tier) : 'current') + ' Galaxy? Continue?')) return;

  let galaxyId = null;

  if (tier) {
    const { data: ut } = await supabaseClient
      .from('user_tiers').select('galaxy_id')
      .eq('user_id', currentUser.id).eq('tier', tier).limit(1);
    if (ut && ut[0]) galaxyId = ut[0].galaxy_id;
  }

  if (!galaxyId) {
    const { data: members } = await supabaseClient
      .from('matrix_members').select('galaxy_id').eq('user_id', currentUser.id).limit(1);
    if (members && members[0]) galaxyId = members[0].galaxy_id;
  }

  if (!galaxyId) { alert('You are not placed in a Galaxy.'); return; }

  const { data, error } = await supabaseClient.rpc('trigger_rush_hour', {
    p_galaxy_id: galaxyId
  });

  if (error) { alert('Error: ' + error.message); return; }
  alert('Rush Hour simulated: ' + JSON.stringify(data));
  await renderRushHour();
  loadNotificationCount();

  /* Reset Boss Tree state and force refresh if Boss Tree was open */
  _bossExpanded = {};
  if (currentSection === 'boss') {
    await bossLoadTree(_bossCurrentTier || 'starter');
  } else {
    /* Clear cached tree so next visit fetches fresh */
    _bossTreeData = null;
  }
}

/* ============================================================
   11.5 MEMBER: POINTS PAGE
   ============================================================ */
async function renderPoints() {
  document.getElementById('contentCard').innerHTML = '<p class="small-note">Loading points...</p>';

  const { data, error } = await supabaseClient.rpc('get_user_points');
  if (error) { document.getElementById('contentCard').innerHTML = `<p class="msg error">${escapeHtml(error.message)}</p>`; return; }

  const points = (data && data.points) || 0;
  const history = (data && data.history) || [];
  const nextThreshold = (data && Number(data.threshold)) || 50;
  const remaining = Math.max(0, nextThreshold - points);
  const pct = Math.min(100, (points / nextThreshold) * 100);

  document.getElementById('contentCard').innerHTML = `
    <div class="section-title">⭐ Points</div>

    <div class="stat" style="text-align:center;padding:24px 16px;margin-bottom:12px">
      <div style="font-size:44px;font-weight:800;color:var(--accent);line-height:1">${points}</div>
      <div style="font-size:12.5px;color:var(--muted);margin-top:6px">Total points</div>
      <div style="margin-top:14px;background:rgba(148,163,184,.15);border-radius:999px;height:8px;overflow:hidden">
        <div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#34f5c5,#22d3a7)"></div>
      </div>
      <div style="font-size:11.5px;color:var(--muted);margin-top:8px">
        ${points >= nextThreshold
          ? `✓ ${nextThreshold} points reached — L1 unlock activated`
          : `${remaining} more points → L1 unlock`}
      </div>
    </div>

    <div class="stat" style="margin-bottom:12px">
      <div style="font-size:12.5px;color:var(--muted);line-height:1.6">
        <b>How to earn points:</b><br>
        • Sell a product → <b>+20 pts</b><br>
        • Bring a direct referral (active) → <b>+40 pts</b><br>
        • Complete tasks / admin grants → variable<br><br>
        <b>${nextThreshold} points = L1 unlock</b> (same as 2 own referrals — either route works).
      </div>
    </div>

    <div class="section-title">Points History (${history.length})</div>
    ${history.length === 0 ? '<p class="small-note">No points activity yet.</p>' : history.map(h => `
      <div class="stat" style="margin-bottom:6px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div>
            <strong style="font-size:13px">+${h.points} pts</strong>
            <div style="font-size:11.5px;color:var(--muted)">${escapeHtml(h.description || h.activity_type || '')}</div>
            <div style="font-size:11px;color:var(--muted)">${new Date(h.created_at).toLocaleString()}</div>
          </div>
        </div>
      </div>
    `).join('')}
  `;
}

/* ============================================================
   11.6 MEMBER: BONUSES PAGE
   ============================================================ */
async function renderBonuses() {
  document.getElementById('contentCard').innerHTML = '<p class="small-note">Loading bonuses...</p>';

  const { data, error } = await supabaseClient.rpc('get_user_bonuses');
  if (error) { document.getElementById('contentCard').innerHTML = `<p class="msg error">${escapeHtml(error.message)}</p>`; return; }

  const bonuses = Array.isArray(data) ? data : [];

  if (bonuses.length === 0) {
    document.getElementById('contentCard').innerHTML = `
      <div class="section-title">🎁 Bonuses</div>
      <p class="small-note">No active bonuses right now. Check back soon!</p>
    `;
    return;
  }

  document.getElementById('contentCard').innerHTML = `
    <div class="section-title">🎁 Available Bonuses (${bonuses.length})</div>
    <p class="small-note" style="margin-bottom:12px">Complete the requirements — claim — admin approves — bonus credited to your wallet.</p>
    ${bonuses.map(b => {
      const claimed = b.claimed;
      const claimStatus = b.claim_status;
      const deadline = b.deadline ? new Date(b.deadline).toLocaleString() : null;

      let btnHtml = '';
      if (claimed) {
        if (claimStatus === 'pending') {
          btnHtml = `<button type="button" class="small" style="width:100%;margin-top:8px;opacity:.6;cursor:not-allowed" disabled>⏳ Pending admin approval</button>`;
        } else if (claimStatus === 'approved') {
          btnHtml = `<div style="font-size:12px;color:var(--accent);font-weight:700;margin-top:8px;text-align:center">✓ Approved — paid to wallet</div>`;
        } else if (claimStatus === 'rejected') {
          btnHtml = `<div style="font-size:12px;color:var(--danger);font-weight:700;margin-top:8px;text-align:center">✗ Not approved</div>`;
        }
      } else {
        btnHtml = `<button type="button" class="small" style="width:100%;margin-top:8px" onclick="claimBonus('${b.id}')">🎁 Claim Bonus</button>`;
      }

      return `
        <div class="stat" style="margin-bottom:12px">
          <div style="display:flex;justify-content:space-between;align-items:flex-start">
            <div style="flex:1">
              <strong style="font-size:15px;color:var(--text)">${escapeHtml(b.title || '')}</strong>
              <div style="font-size:12.5px;color:var(--muted);margin-top:4px;line-height:1.5">${escapeHtml(b.description || '')}</div>
            </div>
            <div style="font-size:18px;font-weight:800;color:var(--accent);white-space:nowrap;margin-left:10px">₦${Number(b.amount).toLocaleString()}</div>
          </div>
          <div style="font-size:12px;color:var(--muted);margin-top:10px">
            ${b.min_points > 0 ? `📊 Min points: ${b.min_points}<br>` : ''}
            ${b.min_tier ? `🏷️ Requires tier: ${escapeHtml(tierLabel(b.min_tier))}<br>` : ''}
            ${deadline ? `⏳ Deadline: ${deadline}` : ''}
          </div>
          ${btnHtml}
        </div>
      `;
    }).join('')}
  `;
}

async function claimBonus(bonusId) {
  if (!confirm('Claim this bonus? Admin will review your claim.')) return;

  const { data, error } = await supabaseClient.rpc('claim_bonus', { p_bonus_id: bonusId });
  if (error) { alert('Error: ' + error.message); return; }

  if (data.status === 'pending') {
    alert('Claim submitted! Admin will review it.');
    renderBonuses();
    loadNotificationCount();
  } else if (data.status === 'already_claimed') {
    alert('You already claimed this bonus.');
    renderBonuses();
  } else if (data.status === 'insufficient_points') {
    alert(`You need ${data.needed} points (you have ${data.have}).`);
  } else if (data.status === 'tier_required') {
    alert(`You need to be in the ${tierLabel(data.tier)} tier to claim this.`);
  } else if (data.status === 'expired') {
    alert('This bonus has expired.');
  } else {
    alert('Error: ' + JSON.stringify(data));
  }
}

/* ============================================================
   13. MEMBER: PROFILE
   ============================================================ */
async function renderProfile() {
  document.getElementById('contentCard').innerHTML = '<p class="small-note">Loading profile...</p>';
  const profile = await refreshProfile();
  if (!profile) {
    document.getElementById('contentCard').innerHTML = '<p class="msg error">Could not load your profile.</p>';
    return;
  }

  const referralUrl = `${location.origin}/?ref=${encodeURIComponent(profile.referral_code || '')}`;

  document.getElementById('contentCard').innerHTML = `
   <div class="section-title">Appearance</div>
<div class="stat" style="margin-bottom:10px">
  <div style="display:flex;justify-content:space-between;align-items:center">
    <div>
      <strong style="font-size:13.5px">Theme</strong>
      <div style="font-size:11.5px;color:var(--muted)">Current: ${(document.documentElement.getAttribute('data-theme') || 'dark') === 'light' ? 'Light' : 'Dark'}</div>
    </div>
    <button class="small" onclick="toggleTheme()">
      ${(document.documentElement.getAttribute('data-theme') || 'dark') === 'light' ? '<i data-lucide="moon" class="pw-icon"></i> Switch to Dark' : '<i data-lucide="sun" class="pw-icon"></i> Switch to Light'}
    </button>
  </div>
</div>


 <div class="section-title">My Profile</div>

    <div class="bank-box" style="border-style:solid">
      <span>Email</span><strong>${escapeHtml(profile.email || '')}</strong>
      <div style="height:8px"></div>
      <span>Referral Code</span><strong>${escapeHtml(profile.referral_code || '')}</strong>
      <div style="height:8px"></div>
      <span>Role</span><strong style="text-transform:capitalize">${escapeHtml(profile.role || 'member')}</strong>
      <div style="height:8px"></div>
      <span>Account Status</span><strong style="text-transform:capitalize">${escapeHtml(profile.status || '')}</strong>
      <div style="height:8px"></div>
      <span>Joined</span><strong>${profile.created_at ? new Date(profile.created_at).toLocaleString() : '—'}</strong>
    </div>

  <!-- Profile photo section -->
<div class="section-title">Profile Photo</div>
<div class="stat" style="display:flex;align-items:center;gap:14px;margin-bottom:12px">
  <div id="profAvatarBox" style="width:64px;height:64px;border-radius:50%;overflow:hidden;background:rgba(148,163,184,.15);display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:24px;font-weight:800;color:var(--accent)">
    ${profile.avatar_url
      ? `<img src="${escapeHtml(profile.avatar_url)}" alt="avatar" style="width:100%;height:100%;object-fit:cover" />`
      : escapeHtml((profile.full_name || 'U').charAt(0).toUpperCase())}
  </div>
  <div style="flex:1">
    <button type="button" class="small" onclick="profilePickPhoto()"><i data-lucide="camera" class="pw-icon"></i> Upload Photo</button>
    <div class="small-note" style="margin-top:6px">Shown in the Boss Tree. Optional.</div>
  </div>
</div>
<div class="msg" id="avatarMsg"></div>

<!-- Edit Profile -->
<div class="section-title">Edit Profile</div>
<div class="field"><label for="profName">Full Name</label><input type="text" id="profName" value="${escapeHtml(profile.full_name || '')}" /></div>
<div class="field"><label for="profPhone">Phone</label><input type="tel" id="profPhone" value="${escapeHtml(profile.phone || '')}" /></div>
<div class="field"><label for="profTelegram">Telegram username</label><input type="text" id="profTelegram" value="${escapeHtml(profile.telegram_username || '')}" placeholder="@yourusername (optional)" /></div>
<button type="button" onclick="saveProfile()">Save Profile</button>
<div class="msg" id="profMsg"></div>
    <div class="section-title">Change Password</div>
    <div class="field"><label for="profPass">New Password (min 6)</label><input type="password" id="profPass" placeholder="••••••••" minlength="6" autocomplete="new-password" /></div>
    <button type="button" onclick="changePassword()">Update Password</button>
    <div class="msg" id="passMsg"></div>

    <div class="section-title">Referral Link</div>
    <div class="ref-link" id="profRefLink">${escapeHtml(referralUrl)}</div>
    <button type="button" class="copy-btn" style="width:100%;margin-top:8px;padding:10px" onclick="copyProfRef()">Copy Referral Link</button>

    ${profile.role === 'admin' ? '<button type="button" class="small" style="margin-top:12px" onclick="showSection(\'admin\')"><i data-lucide="settings" class="pw-icon"></i> Go to Admin Dashboard</button>' : ''}
  `;
}

function copyProfRef() {
  const element = document.getElementById('profRefLink');
  if (element) navigator.clipboard?.writeText(element.textContent.trim());
}

async function saveProfile() {
  const full_name = document.getElementById('profName').value.trim();
const phone = document.getElementById('profPhone').value.trim();
const telegram_raw = (document.getElementById('profTelegram')?.value || '').trim();
const telegram_username = telegram_raw ? telegram_raw.replace(/^@/, '') : null;
setMsg('profMsg', 'Saving...', '');

const { error } = await supabaseClient
  .from('users')
  .update({ full_name, phone, telegram_username })
  .eq('id', currentUser.id);

  if (error) { setMsg('profMsg', error.message, 'error'); return; }
  setMsg('profMsg', 'Profile updated.', 'success');
  await refreshProfile();
  loadNotificationCount();
}

/* ---------- Navigate to Profile + scroll to password section ---------- */
function navGoChangePassword() {
  showSection('profile');
  setTimeout(() => {
    const el = document.getElementById('profPass');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus();
    }
  }, 300);
}

async function changePassword() {
  const password = document.getElementById('profPass').value;
  if (!password || password.length < 6) {
    setMsg('passMsg', 'Password must be at least 6 characters.', 'error');
    return;
  }
  setMsg('passMsg', 'Updating...', '');

  const { error } = await supabaseClient.auth.updateUser({ password });
  if (error) { setMsg('passMsg', error.message, 'error'); return; }

  setMsg('passMsg', 'Password updated successfully.', 'success');
  document.getElementById('profPass').value = '';
}

/* ---------- 13.4 Profile photo upload ---------- */
function profilePickPhoto() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/jpeg,image/png,image/webp';
  input.onchange = async () => {
    const file = input.files && input.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setMsg('avatarMsg', 'Image must be 5 MB or smaller.', 'error'); return;
    }
    if (!file.type.match(/image\/(jpeg|png|webp)/)) {
      setMsg('avatarMsg', 'Use JPG, PNG, or WebP image.', 'error'); return;
    }

    setMsg('avatarMsg', 'Uploading...', '');

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${currentUser.id}/${Date.now()}-${safeName}`;

    const { error: upErr } = await supabaseClient.storage
      .from('profile-pictures').upload(path, file, { upsert: false, contentType: file.type });
    if (upErr) { setMsg('avatarMsg', 'Upload failed: ' + upErr.message, 'error'); return; }

    const { data: urlData } = supabaseClient.storage.from('profile-pictures').getPublicUrl(path);
    const publicUrl = urlData && urlData.publicUrl;
    if (!publicUrl) { setMsg('avatarMsg', 'Could not build URL.', 'error'); return; }

    const { error: dbErr } = await supabaseClient
      .from('users').update({ avatar_url: publicUrl }).eq('id', currentUser.id);
    if (dbErr) { setMsg('avatarMsg', 'Save failed: ' + dbErr.message, 'error'); return; }

    const box = document.getElementById('profAvatarBox');
    if (box) box.innerHTML = `<img src="${escapeHtml(publicUrl)}" alt="avatar" style="width:100%;height:100%;object-fit:cover" />`;

    setMsg('avatarMsg', 'Photo updated ✓', 'success');
    await refreshProfile();
  };
  input.click();
}

/* ============================================================
   14. MEMBER: ADD ANOTHER TIER (duplicate tier)
   ============================================================ */

let _upgradePendingTier = null;
let _upgradePendingAmount = null;
let _upgradeChosenReferral = null;
let _upgradeProofFile = null;

/* ---------- 14.1 Main "Add tier" page (gated) ---------- */
async function renderUpgrade() {
  document.getElementById('contentCard').innerHTML = '<p class="small-note">Loading tiers...</p>';

  const { data: settingsRows } = await supabaseClient
    .from('settings').select('key,value').in('key', ['tier_amounts', 'bank_details']);
  if (!settingsRows) { document.getElementById('contentCard').innerHTML = '<p class="msg error">Settings not found</p>'; return; }

  const settings = {};
  settingsRows.forEach(r => settings[r.key] = r.value);
  const tierAmounts = settings.tier_amounts || {};

  const { data: tiersData } = await supabaseClient
    .rpc('get_user_tiers', { p_user_id: currentUser.id });
  const ownedTiers = (Array.isArray(tiersData) ? tiersData : []).map(t => t.tier);

  const allTiers = [
    { key: 'starter',   label: 'Starter (Bronze)', is_public: true },
    { key: 'silver',    label: 'Silver',           is_public: true },
    { key: 'gold',      label: 'Gold',             is_public: true },
    { key: 'platinum',  label: 'Platinum',         is_public: false },
    { key: 'diamond',   label: 'Diamond',          is_public: false },
    { key: 'sovereign', label: 'Sovereign',        is_public: false }
  ];

  const isAdmin = currentProfile && currentProfile.role === 'admin';

  /* Fetch eligibility for all gated tiers */
  const eligibility = {};
  for (const t of allTiers) {
    if (t.is_public) {
      eligibility[t.key] = { eligible: true, requirements: [] };
      continue;
    }
    const { data } = await supabaseClient.rpc('check_tier_unlock_eligibility', {
      p_user_id: currentUser.id,
      p_tier: t.key
    });
    eligibility[t.key] = data || { eligible: false, requirements: [] };
  }

  const ownedList = allTiers.filter(t => ownedTiers.includes(t.key));
  const availableToAdd = allTiers.filter(t => !ownedTiers.includes(t.key));

  const ownedHtml = ownedList.length > 0 ? `
    <div class="section-title">Your Tiers (${ownedList.length})</div>
    ${ownedList.map(t => `
      <div class="stat" style="margin-bottom:8px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span class="${tierClass(t.key)}">${t.label}</span>
          <span style="color:var(--accent);font-size:11.5px;font-weight:700">✓ Active</span>
        </div>
      </div>
    `).join('')}
  ` : '';

  const addHtml = availableToAdd.length > 0 ? `
    <div class="section-title">Add Another Tier</div>
    <p class="small-note">Pay the full registration for the tier you want to add. You keep all your existing tiers — earnings continue in each.</p>
    ${availableToAdd.map(t => {
      const amount = Number(tierAmounts[t.key] || 0);
      const elig = eligibility[t.key] || { eligible: false, requirements: [] };
      const canAdd = isAdmin || t.is_public || elig.eligible;

      if (!canAdd) {
        return `
          <div class="stat" style="margin-bottom:10px;opacity:.88">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <strong>🔒 ${t.label}</strong>
              <strong style="color:var(--muted)">₦${amount.toLocaleString()}</strong>
            </div>
            <div style="font-size:11.5px;color:var(--muted);margin-bottom:8px;font-weight:700;text-transform:uppercase;letter-spacing:.5px">Requirements to unlock</div>
            ${(elig.requirements || []).map(r => `
              <div style="font-size:12px;margin-bottom:4px;color:${r.met ? 'var(--accent)' : 'var(--muted)'}">
                ${r.met ? '✅' : '❌'} ${escapeHtml(r.label)}
              </div>
            `).join('')}
            <button type="button" class="small" style="width:100%;margin-top:8px;opacity:.6;cursor:not-allowed" disabled>Complete requirements to unlock</button>
          </div>
        `;
      }

      return `
        <div class="stat" style="margin-bottom:10px">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <strong>${t.label}${!t.is_public && isAdmin ? ' 🔓' : ''}</strong>
            <strong style="color:var(--accent)">₦${amount.toLocaleString()}</strong>
          </div>
          ${!t.is_public && isAdmin ? '<div style="font-size:11px;color:var(--warn);margin-top:4px">Admin override — bypassed</div>' : ''}
          <button type="button" class="small" style="margin-top:8px;width:100%" onclick="upgradeStartAdd('${t.key}')">
            Add ${t.label} — ₦${amount.toLocaleString()}
          </button>
        </div>
      `;
    }).join('')}
  ` : '<div class="stat"><p class="small-note">You have all 6 tiers active! 🎉</p></div>';

  document.getElementById('contentCard').innerHTML = `
    ${ownedHtml}
    ${addHtml}
    <div id="upgradePaymentArea"></div>
  `;
}
/* ---------- 14.2 User picks a tier — show referral choice ---------- */
async function upgradeStartAdd(tier) {
  _upgradePendingTier = tier;
  _upgradeChosenReferral = null;
  _upgradeProofFile = null;

  const { data: settingsRows } = await supabaseClient
    .from('settings').select('key,value').in('key', ['tier_amounts']);
  const settings = {};
  (settingsRows || []).forEach(r => settings[r.key] = r.value);
  const tierAmounts = settings.tier_amounts || {};
  const amount = Number(tierAmounts[tier] || 0);
  _upgradePendingAmount = amount;

  /* Find upline's referral code in this tier — from any tier the user is in */
  let uplineCode = null;
  let uplineName = null;

  const { data: myTiers } = await supabaseClient
    .from('user_tiers').select('tier, referred_by_user_id')
    .eq('user_id', currentUser.id);

  for (const ut of (myTiers || [])) {
    if (!ut.referred_by_user_id) continue;

    const { data: refTarget } = await supabaseClient
      .from('user_tiers').select('user_id')
      .eq('user_id', ut.referred_by_user_id).eq('tier', tier).limit(1);

    if (refTarget && refTarget.length > 0) {
      const { data: refUser } = await supabaseClient
        .from('users').select('referral_code, full_name')
        .eq('id', ut.referred_by_user_id).single();
      if (refUser) {
        uplineCode = refUser.referral_code;
        uplineName = refUser.full_name;
        break;
      }
    }
  }

  const tierLabelStr = tierLabel(tier);

  const uplineOptionHtml = uplineCode ? `
    <div class="stat" style="margin-bottom:10px;border-color:rgba(34,211,167,.4);background:rgba(34,211,167,.06)">
      <div style="font-size:13px;font-weight:700;margin-bottom:4px">Your upline in ${escapeHtml(tierLabelStr)}</div>
      <div style="font-size:12px;color:var(--muted);margin-bottom:8px">${escapeHtml(uplineName || '')} — ${escapeHtml(uplineCode)}</div>
      <button type="button" class="small" style="width:100%" onclick="upgradeChooseReferral('${escapeHtml(uplineCode)}')">
        ✓ Use this upline (recommended)
      </button>
    </div>
  ` : '<p class="small-note">Your upline is not in this tier yet. You can paste another code or join as root.</p>';

  document.getElementById('upgradePaymentArea').innerHTML = `
    <div class="section-title">Add ${escapeHtml(tierLabelStr)} — ₦${amount.toLocaleString()}</div>
    <p class="small-note" style="margin-bottom:12px">Choose your upline in ${escapeHtml(tierLabelStr)}. Your choice determines who earns override from this registration.</p>

    ${uplineOptionHtml}

    <div class="field">
      <label>Or paste another referral code</label>
      <input type="text" id="upgRefInput" placeholder="PWA-000001" />
    </div>
    <button type="button" class="small" style="width:100%;margin-bottom:8px" onclick="upgradeChooseReferral()">
      Use this code
    </button>

    <button type="button" class="ghost" style="width:100%" onclick="upgradeChooseReferral(null)">
      No referral — join as root
    </button>
  `;

  document.getElementById('upgradePaymentArea').scrollIntoView({ behavior: 'smooth' });
}

/* ---------- 14.3 User picks referral — show payment step ---------- */
async function upgradeChooseReferral(code) {
  if (code === undefined) {
    const el = document.getElementById('upgRefInput');
    code = el ? el.value.trim().toUpperCase() : '';
  }

  /* Normalize referral code */
  if (code && code.length > 0) {
    if (!code.startsWith('PWA-')) {
      if (/^\d+$/.test(code)) code = 'PWA-' + code.padStart(6, '0');
    } else {
      const num = code.replace('PWA-', '').replace(/\D/g, '');
      if (num) code = 'PWA-' + num.padStart(6, '0');
    }
  } else {
    code = null;
  }

  _upgradeChosenReferral = code;
  await upgradeShowPaymentStep();
}

/* ---------- 14.4 Payment step — bank + proof upload ---------- */
async function upgradeShowPaymentStep() {
  const tier = _upgradePendingTier;
  const amount = _upgradePendingAmount;

  const { data: settingsRows } = await supabaseClient
    .from('settings').select('value').eq('key', 'bank_details').single();
  const bank = (settingsRows && settingsRows.value) || {};

  const tierLabelStr = tierLabel(tier);
  const refText = _upgradeChosenReferral
    ? `<div style="font-size:12px;color:var(--accent);margin-top:4px">Referral: ${escapeHtml(_upgradeChosenReferral)}</div>`
    : `<div style="font-size:12px;color:var(--muted);margin-top:4px">No referral — joining as root</div>`;

  document.getElementById('upgradePaymentArea').innerHTML = `
    <div class="section-title">Pay for ${escapeHtml(tierLabelStr)}</div>

    <div class="bank-box" style="border-style:solid;margin-bottom:12px">
      <div style="display:flex;justify-content:space-between;margin-bottom:6px">
        <span style="color:var(--muted)">Tier</span>
        <span>${escapeHtml(tierLabelStr)}</span>
      </div>
      <div style="display:flex;justify-content:space-between;margin-bottom:6px">
        <span style="color:var(--muted)">Amount</span>
        <strong style="color:var(--accent)">₦${amount.toLocaleString()}</strong>
      </div>
      ${refText}
    </div>

    <div class="bank-box">
      <span>Bank</span><strong>${bank.bank_name || '—'}</strong>
      <div class="copy-row" style="margin-top:8px">
        <div><span>Account Number</span><strong id="acctNo">${bank.account_number || '—'}</strong></div>
        <button class="copy-btn" onclick="copyAcct()">Copy</button>
      </div>
      <span style="margin-top:8px">Account Name</span><strong>${bank.account_name || '—'}</strong>
    </div>

    <div class="section-title">Upload Proof of Payment</div>
    <label class="upload-box" for="upgProofInput" id="upgProofBox">
      <i data-lucide="paperclip" class="pw-icon"></i> Tap to select screenshot / receipt
      <input type="file" id="upgProofInput" accept="image/*" onchange="upgradeProofSelected()" />
    </label>
    <div class="msg" id="upgradeMsg"></div>
    <button type="button" id="upgradeSubmitBtn" onclick="upgradeSubmitPayment()">Submit Payment</button>
  `;
}

/* ---------- 14.5 Proof file selected ---------- */
function upgradeProofSelected() {
  const input = document.getElementById('upgProofInput');
  const file = input && input.files && input.files[0];
  if (!file) { _upgradeProofFile = null; return; }
  if (file.size > 10 * 1024 * 1024) {
    _upgradeProofFile = null;
    alert('File must be 10 MB or smaller.');
    input.value = '';
    return;
  }
  _upgradeProofFile = file;
  document.getElementById('upgProofBox').innerHTML =
    `✅ Selected: <b>${escapeHtml(file.name)}</b> <span style="color:var(--accent)">(tap to change)</span>
     <input type="file" id="upgProofInput" accept="image/*" onchange="upgradeProofSelected()" />`;
}

/* ---------- 14.6 Submit the duplicate payment ---------- */
async function upgradeSubmitPayment() {
  if (!_upgradeProofFile) { setMsg('upgradeMsg', 'Upload payment proof first.', 'error'); return; }
  const btn = document.getElementById('upgradeSubmitBtn');
  btn.disabled = true;


  /* Gate check — gated tier requires eligibility (admin bypass) */
  if (['platinum', 'diamond', 'sovereign'].includes(_upgradePendingTier)) {
    const isAdmin = currentProfile && currentProfile.role === 'admin';
    if (!isAdmin) {
      const { data: elig } = await supabaseClient.rpc('check_tier_unlock_eligibility', {
        p_user_id: currentUser.id,
        p_tier: _upgradePendingTier
      });
      if (!elig || !elig.eligible) {
        btn.disabled = false;
        setMsg('upgradeMsg', 'You do not meet the requirements for this tier.', 'error');
        return;
      }
    }
  }
  setMsg('upgradeMsg', 'Uploading proof...', '');

  const safeName = _upgradeProofFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const filePath = `${currentUser.id}/tierdup-${_upgradePendingTier}-${Date.now()}-${safeName}`;

  const { error: upErr } = await supabaseClient.storage
    .from('payment-proofs').upload(filePath, _upgradeProofFile, { upsert: false });
  if (upErr) {
    btn.disabled = false;
    setMsg('upgradeMsg', 'Upload failed: ' + upErr.message, 'error');
    return;
  }

  const { error: payErr } = await supabaseClient.from('payments').insert({
    user_id: currentUser.id,
    tier: _upgradePendingTier,
    amount: _upgradePendingAmount,
    payment_method: 'tier_duplicate',
    proof_url: filePath,
    status: 'pending',
    referral_code: _upgradeChosenReferral
  });

  if (payErr) {
    btn.disabled = false;
    await supabaseClient.storage.from('payment-proofs').remove([filePath]);
    setMsg('upgradeMsg', 'Could not save: ' + payErr.message, 'error');
    return;
  }

  setMsg('upgradeMsg', 'Submitted! Waiting for admin approval.', 'success');
  setTimeout(() => {
    document.getElementById('upgradePaymentArea').innerHTML = '';
    renderUpgrade();
  }, 1500);
}

/* ============================================================
   15. LEGAL / ABOUT
   ============================================================ */
async function renderLegal() {
  const tabs = [
    { key: 'how', label: 'How It Works' },
    { key: 'terms', label: 'Terms' },
    { key: 'privacy', label: 'Privacy' }
  ];

  /* Try reading from settings — fallback to default functions if empty */
  const { data: settingsRows } = await supabaseClient
    .from('settings').select('key,value')
    .in('key', ['legal_how_it_works', 'legal_terms', 'legal_privacy']);

  const map = {};
  (settingsRows || []).forEach(r => map[r.key] = r.value);

  let body;
  if (legalTab === 'terms') {
    body = (map.legal_terms && map.legal_terms.trim()) ? map.legal_terms : legalTerms();
  } else if (legalTab === 'privacy') {
    body = (map.legal_privacy && map.legal_privacy.trim()) ? map.legal_privacy : legalPrivacy();
  } else {
    body = (map.legal_how_it_works && map.legal_how_it_works.trim()) ? map.legal_how_it_works : legalHowItWorks();
  }

  document.getElementById('contentCard').innerHTML = `
    <div class="section-title">Legal / About</div>
    <div class="tabs" style="grid-template-columns: repeat(3, 1fr)">
      ${tabs.map(tab => `
        <div class="tab ${legalTab === tab.key ? 'active' : ''}" onclick="setLegalTab('${tab.key}')">${tab.label}</div>
      `).join('')}
    </div>
    <div style="font-size:13.5px;line-height:1.7;color:var(--text)">${body}</div>
  `;
}

function setLegalTab(key) {
  if (!['how', 'terms', 'privacy'].includes(key)) return;
  legalTab = key;
  renderLegal();
}

function legalHowItWorks() {
  return `
    <h3 style="color:var(--accent);font-size:15px;margin:10px 0 6px">1. Membership &amp; Tiers</h3>
    <p>PrinceWordHub offers three membership plans:</p>
    <ul style="margin:6px 0 10px 18px">
      <li><b>Starter (Bronze)</b> — ₦20,000 registration</li>
      <li><b>Silver</b> — ₦30,000 registration</li>
      <li><b>Gold</b> — ₦50,000 registration</li>
    </ul>
    <p>Each tier has its own Galaxy pool and its own cycle ceiling. Members may upgrade at any time by paying the difference between their current tier and the target tier (subject to admin approval).</p>
    <h3 style="color:var(--accent);font-size:15px;margin:14px 0 6px">2. Galaxy Structure</h3>
    <p>Each Galaxy is a <b>2-wide × 7-level binary matrix</b> holding <b>127 positions</b> (1 root + 126 downline). New referrals fill the leftmost open slot (spillover), and you earn override commissions from every registration in your downline at their corresponding levels (L1–L7).</p>
    <h3 style="color:var(--accent);font-size:15px;margin:14px 0 6px">3. Where Your Registration Fee Goes</h3>
    <p>Every registration fee is split as follows:</p>
    <ul style="margin:6px 0 10px 18px">
      <li><b>85% — Payout Pool</b> distributed to uplines (L1–L7) using the published payout ladder.</li>
      <li><b>15% — Platform Fee</b>, of which 12% covers operations and 3% funds member bonuses.</li>
    </ul>
    <p>Every payout is backed by a real registration. If no upline exists (you joined without a referral), the 85% pool stays in your Galaxy pool for future distribution.</p>
    <h3 style="color:var(--accent);font-size:15px;margin:14px 0 6px">4. How You Earn</h3>
    <p>Two income streams:</p>
    <ul style="margin:6px 0 10px 18px">
      <li><b>Network income</b> — overrides from registrations placed in your Galaxy's downline at L1–L7.</li>
      <li><b>Product income</b> — commission from selling ebooks, courses, and partner products. The seller share is set per product by the admin (e.g. 10%, 20%, or 50% for promo products).</li>
    </ul>
    <h3 style="color:var(--accent);font-size:15px;margin:14px 0 6px">5. Withdrawals</h3>
    <p>You may request a withdrawal from your wallet at any time (minimum ₦1,000). A flat fee of ₦50 applies per withdrawal. The admin approves and pays to your bank account.</p>
    <h3 style="color:var(--accent);font-size:15px;margin:14px 0 6px">6. Rush Hour (Cycle Reset)</h3>
    <p>When a Galaxy fills all 127 slots, the cycle completes:</p>
    <ul style="margin:6px 0 10px 18px">
      <li>The root's cycle reward is released (Starter ~₦160,000 · Silver ~₦240,000 · Gold ~₦400,000).</li>
      <li>The re-entry fee (tier amount) is debited from the root's wallet.</li>
      <li>A new Galaxy is created for the root (Cycle +1) and you may continue earning.</li>
      <li>You may also choose to upgrade your tier at Rush Hour.</li>
    </ul>
    <h3 style="color:var(--accent);font-size:15px;margin:14px 0 6px">7. Transparency &amp; Fairness</h3>
    <p>PrinceWordHub does not promise fixed returns. All earnings depend on real registrations, real product sales, and your own activity. Every money movement is recorded in the wallet ledger and platform ledger and can be reviewed by the admin. Nothing in this platform is a guarantee of income — earnings depend on the activities you and your team perform.</p>
  `;
}

function legalTerms() {
  return `
    <h3 style="color:var(--accent);font-size:15px;margin:10px 0 6px">1. Acceptance</h3>
    <p>By creating an account on PrinceWordHub you agree to these Terms. If you do not agree, do not use the platform.</p>
    <h3 style="color:var(--accent);font-size:15px;margin:14px 0 6px">2. Eligibility</h3>
    <p>You must be at least 18 years old and legally able to enter into contracts in your jurisdiction.</p>
    <h3 style="color:var(--accent);font-size:15px;margin:14px 0 6px">3. Your Account</h3>
    <p>You are responsible for keeping your login credentials safe and for all activity that happens under your account. Provide accurate information during signup.</p>
    <h3 style="color:var(--accent);font-size:15px;margin:14px 0 6px">4. Payments &amp; Registrations</h3>
    <p>Registration payments are made via bank transfer and approved by the admin. The platform reserves the right to reject any payment that cannot be verified. Fees are non-refundable once a membership is activated, except where required by law.</p>
    <h3 style="color:var(--accent);font-size:15px;margin:14px 0 6px">5. Withdrawals</h3>
    <p>Withdrawal requests are processed manually by the admin. A flat ₦50 fee is deducted per request. Minimum withdrawal is ₦1,000. The admin is not responsible for delays caused by banks or payment processors.</p>
    <h3 style="color:var(--accent);font-size:15px;margin:14px 0 6px">6. Prohibited Conduct</h3>
    <ul style="margin:6px 0 10px 18px">
      <li>Creating multiple accounts to game the system.</li>
      <li>Falsifying payment proof.</li>
      <li>Harassing other members or publishing misleading claims about earnings.</li>
      <li>Attempting to hack, reverse-engineer, or disrupt the platform.</li>
    </ul>
    <h3 style="color:var(--accent);font-size:15px;margin:14px 0 6px">7. Termination</h3>
    <p>We may suspend or terminate accounts that violate these Terms. Terminated accounts forfeit pending bonuses and access to the platform.</p>
    <h3 style="color:var(--accent);font-size:15px;margin:14px 0 6px">8. Limitation of Liability</h3>
    <p>PrinceWordHub is provided "as is". We are not liable for any indirect or consequential loss arising from your use of the platform.</p>
    <h3 style="color:var(--accent);font-size:15px;margin:14px 0 6px">9. Changes</h3>
    <p>We may update these Terms from time to time. Continued use of the platform means you accept the updated Terms.</p>
  `;
}

function legalPrivacy() {
  return `
    <h3 style="color:var(--accent);font-size:15px;margin:10px 0 6px">1. What We Collect</h3>
    <ul style="margin:6px 0 10px 18px">
      <li>Your email, full name, and phone number (signup).</li>
      <li>Payment proof images you upload (stored in a private Supabase bucket).</li>
      <li>Bank details you provide for withdrawals.</li>
      <li>Activity records (wallet ledger, commissions, notifications).</li>
    </ul>
    <h3 style="color:var(--accent);font-size:15px;margin:14px 0 6px">2. How We Use It</h3>
    <p>To run your account, process payments and withdrawals, send notifications, prevent fraud, and comply with applicable law.</p>
    <h3 style="color:var(--accent);font-size:15px;margin:14px 0 6px">3. Where Data Is Stored</h3>
    <p>Data is stored in Supabase (Postgres database + private storage). Only you and the admin can view your records. Payment proof images are accessible only via temporary signed URLs.</p>
    <h3 style="color:var(--accent);font-size:15px;margin:14px 0 6px">4. Sharing</h3>
    <p>We do not sell your data. We share data only with service providers necessary to run the platform (e.g. Supabase, Cloudflare) and where required by law.</p>
    <h3 style="color:var(--accent);font-size:15px;margin:14px 0 6px">5. Your Rights</h3>
    <p>You may update your profile information at any time. To request deletion of your account, contact the admin.</p>
    <h3 style="color:var(--accent);font-size:15px;margin:14px 0 6px">6. Cookies / Storage</h3>
    <p>We use browser storage for login sessions only. No third-party tracking cookies are used.</p>
    <h3 style="color:var(--accent);font-size:15px;margin:14px 0 6px">7. Contact</h3>
    <p>For privacy-related requests, contact the admin via the contact details shown on the platform.</p>
  `;
}


/* ============================================================
   16. NOTIFICATIONS
   ============================================================ */
async function renderNotifications() {
  document.getElementById('contentCard').innerHTML = '<p class="small-note">Loading notifications...</p>';

  const { data, error } = await supabaseClient
    .from('notifications').select('*').eq('user_id', currentUser.id)
    .order('created_at', { ascending: false }).limit(50);

  if (error) { document.getElementById('contentCard').innerHTML = `<p class="msg error">${error.message}</p>`; return; }
  if (!data || data.length === 0) {
    document.getElementById('contentCard').innerHTML = `<div class="section-title">Notifications</div>
      <p class="small-note">No notifications yet.</p>`;
    return;
  }

  document.getElementById('contentCard').innerHTML = `
    <div class="section-title">Notifications (${data.length})</div>
    ${data.map(n => `
      <div class="notif-card ${n.is_read ? '' : 'unread'}">
        ${n.is_read ? '' : '<span class="unread-dot"></span>'}
        <div class="title">${escapeHtml(n.title)}</div>
        <div class="body">${escapeHtml(n.message)}</div>
        <div class="time">${new Date(n.created_at).toLocaleString()}</div>
        ${n.proof_url ? `<button class="small" style="margin-top:8px" data-proof-url="${escapeHtml(n.proof_url)}"><i data-lucide="file-text" class="pw-icon"></i> View Payment Proof</button>` : ''}
      </div>
    `).join('')}
  `;

  document.querySelectorAll('[data-proof-url]').forEach(button => {
    button.addEventListener('click', () => openProof(button.dataset.proofUrl));
  });

  const { error: updateError } = await supabaseClient.from('notifications')
    .update({ is_read: true }).eq('user_id', currentUser.id).eq('is_read', false);

  if (updateError) {
    document.getElementById('contentCard').insertAdjacentHTML(
      'afterbegin', `<p class="msg error">${escapeHtml(updateError.message)}</p>`
    );
    return;
  }
  loadNotificationCount();
}

async function openProof(storagePath) {
  const { data, error } = await supabaseClient.storage
    .from('payment-proofs').createSignedUrl(storagePath, 3600);
  const proofUrl = !error && data && data.signedUrl ? data.signedUrl : storagePath;
  window.open(proofUrl, '_blank', 'noopener,noreferrer');
}

async function loadNotificationCount() {
  if (!currentUser) return;
  const { count } = await supabaseClient
    .from('notifications').select('id', { count: 'exact', head: true })
    .eq('user_id', currentUser.id).eq('is_read', false);
  const dot = document.getElementById('notifDot');
  if (count && count > 0) { dot.textContent = count; dot.classList.remove('hidden'); }
  else dot.classList.add('hidden');
}


/* ============================================================
   17. ADMIN SECTION
   ============================================================ */
async function renderAdmin() {
  if (!currentProfile || currentProfile.role !== 'admin') {
    document.getElementById('contentCard').innerHTML = '<p class="msg error">Admin access only.</p>';
    return;
  }

  document.getElementById('contentCard').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
      <div style="font-weight:700;font-size:16px">Admin Panel</div>
      <span class="status-pill status-active">Admin</span>
    </div>
    <div class="admin-stats" id="adminStats"></div>


   <div class="admin-subtabs">
  <div class="admin-subtab" data-admin-tab="payments" onclick="adminSub('payments')">Payments</div>
  <div class="admin-subtab" data-admin-tab="withdrawals" onclick="adminSub('withdrawals')">Withdrawals</div>
  <div class="admin-subtab" data-admin-tab="members" onclick="adminSub('members')">Members</div>
  <div class="admin-subtab" data-admin-tab="ledger" onclick="adminSub('ledger')">Ledger</div>
  <div class="admin-subtab" data-admin-tab="bonuses" onclick="adminSub('bonuses')">Bonuses</div>
  <div class="admin-subtab" data-admin-tab="calculator" onclick="adminSub('calculator')">Calculator</div>
  <div class="admin-subtab" data-admin-tab="demo" onclick="adminSub('demo')">🎮 Demo</div>
  <div class="admin-subtab" data-admin-tab="settings" onclick="adminSub('settings')">Settings</div>
</div>
    
    <div id="adminPanel"></div>
  `;

  await loadAdminStats();
  adminSub(adminSubTab);
}

function adminSub(tab) {
  adminSubTab = tab;
  document.querySelectorAll('.admin-subtab').forEach(item =>
    item.classList.toggle('active', item.dataset.adminTab === tab)
  );
  const panel = document.getElementById('adminPanel');
  if (!panel) return;
  if (tab === 'payments') loadAdminPayments(panel);
else if (tab === 'withdrawals') loadAdminWithdrawals(panel);
else if (tab === 'members') loadAdminMembers(panel);
else if (tab === 'ledger') loadAdminLedger(panel);
else if (tab === 'bonuses') loadAdminBonuses(panel);
else if (tab === 'calculator') loadAdminCalculator(panel);
else if (tab === 'demo') loadAdminDemo(panel);
else if (tab === 'settings') loadAdminSettings(panel);
}
async function loadAdminStats() {
  const el = document.getElementById('adminStats');
  if (!el) return;

  const { data, error } = await supabaseClient.rpc('admin_dashboard_stats');
  if (error || !data) {
    el.innerHTML = `<div class="admin-stat"><span>Stats error</span><strong style="font-size:12px;color:var(--danger)">${error ? error.message : 'no data'}</strong></div>`;
    return;
  }

  el.innerHTML = `
    <div class="admin-stat"><span>Platform Wallet</span><strong>₦${Number(data.platform_balance || 0).toLocaleString()}</strong></div>
    <div class="admin-stat"><span>Galaxy Pools</span><strong>₦${Number(data.total_galaxy_pool_balance || 0).toLocaleString()}</strong></div>
    <div class="admin-stat"><span>Total Users</span><strong>${data.total_users || 0}</strong></div>
    <div class="admin-stat"><span>Active Users</span><strong>${data.active_users || 0}</strong></div>
    <div class="admin-stat"><span>Pending Payments</span><strong>${data.pending_payments || 0}</strong></div>
    <div class="admin-stat"><span>Pending Withdrawals</span><strong>${data.pending_withdrawals || 0}</strong></div>
    <div class="admin-stat"><span>Registration Revenue</span><strong>₦${Number(data.total_registration_revenue || 0).toLocaleString()}</strong></div>
    <div class="admin-stat"><span>Platform Fees <span id="adminStatFeePct" style="font-size:10px;color:var(--muted)"></span></span><strong>₦${Number(data.total_platform_fees || 0).toLocaleString()}</strong></div>
    <div class="admin-stat"><span>Wallet Balances</span><strong>₦${Number(data.total_wallet_balances || 0).toLocaleString()}</strong></div>
    <div class="admin-stat"><span>Sales Volume</span><strong>₦${Number(data.total_sales_volume || 0).toLocaleString()}</strong></div>
  `;

  /* Fill the fee % label from settings */
  try {
    const { data: feeRow } = await supabaseClient
      .from('settings').select('value').eq('key', 'platform_fee_percent').single();
    const pct = feeRow ? feeRow.value : 10;
    const label = document.getElementById('adminStatFeePct');
    if (label) label.textContent = '(' + pct + '%)';
  } catch (e) {}
}

async function loadAdminPayments(el) {
  el.innerHTML = '<p class="small-note">Loading payments...</p>';
  const { data, error } = await supabaseClient
    .from('payments')
    .select('*, users!payments_user_id_fkey(full_name, email, referral_code)')
    .order('created_at', { ascending: false }).limit(50);

  if (error) { el.innerHTML = `<p class="msg error">${error.message}</p>`; return; }
  if (!data || data.length === 0) { el.innerHTML = '<p class="small-note">No payments yet.</p>'; return; }

  const rows = [];
  for (const payment of data) {
    const member = payment.users || {};
    let proofUrl = null;
    if (payment.proof_url) {
      const { data: signed } = await supabaseClient.storage
        .from('payment-proofs').createSignedUrl(payment.proof_url, 3600);
      if (signed) proofUrl = signed.signedUrl;
    }
    const canAct = payment.status === 'pending';
    rows.push(`
      <div class="stat" style="margin-bottom:10px">
        <div style="display:flex;justify-content:space-between">
          <div>
            <strong>${member.full_name || '—'} <span class="pill ${payment.status}">${payment.status}</span></strong>
            <div style="font-size:12px;color:var(--muted)">${member.email || ''} · ${member.referral_code || ''}</div>
            <div style="font-size:12px;color:var(--muted)">${new Date(payment.created_at).toLocaleString()}</div>
            <div style="font-size:12px;color:var(--muted)">Tier: ${escapeHtml(payment.tier || '')} · Method: ${escapeHtml(paymentMethodLabel(payment.payment_method))}</div>
            ${payment.referral_code ? `<div style="font-size:12px;color:var(--accent)">Referral: ${escapeHtml(payment.referral_code)}</div>` : ''}
          </div>
          <strong style="color:var(--accent)">₦${Number(payment.amount).toLocaleString()}</strong>
        </div>
        ${proofUrl ? `
          <div style="margin-top:8px">
            <img class="proof-img" src="${proofUrl}" alt="Payment proof" onclick="window.open('${proofUrl}','_blank')" style="cursor:pointer">
            <button class="small" style="width:100%;margin-top:6px" onclick="window.open('${proofUrl}','_blank')">🔍 View Full Proof</button>
          </div>
        ` : '<div style="font-size:12px;color:var(--muted);margin-top:6px">(no proof)</div>'}
        ${canAct ? `
          <div style="display:flex;gap:8px;margin-top:8px">
            <button class="small" style="flex:1" onclick="adminApprovePayment('${payment.id}', '${payment.payment_method === 'upgrade' ? 'upgrade' : 'registration'}')">Approve</button>
            <button class="small danger" style="flex:1" onclick="adminRejectPayment('${payment.id}')">Reject</button>
          </div>` : ''}
      </div>
    `);
  }
  el.innerHTML = rows.join('');
}

/* ---------- 17.4a Payment method prettifier ---------- */
const PAYMENT_METHOD_LABELS = {
  bank_transfer: 'Bank Transfer',
  tier_duplicate: 'Tier Duplicate',
  upgrade: 'Upgrade (Legacy)',
  paystack: 'Paystack'
};

function paymentMethodLabel(m) {
  if (!m) return '';
  return PAYMENT_METHOD_LABELS[m] || m.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

/* ---------- 17.5 Admin: approve payment (with gating warning) ---------- */
async function adminApprovePayment(id, method) {
  if (!currentProfile || currentProfile.role !== 'admin') { alert('Admin access only.'); return; }

  /* Check if this is a gated tier payment for an ineligible user */
  const { data: payRow } = await supabaseClient
    .from('payments').select('user_id, tier, payment_method').eq('id', id).single();

  if (payRow && ['platinum', 'diamond', 'sovereign'].includes(payRow.tier)) {
    const { data: elig } = await supabaseClient.rpc('check_tier_unlock_eligibility', {
      p_user_id: payRow.user_id,
      p_tier: payRow.tier
    });
    if (elig && !elig.eligible) {
      const reqText = (elig.requirements || []).map(r => (r.met ? '✅' : '❌') + ' ' + r.label).join('\n');
      const ok = confirm(
        `⚠️ User does NOT meet requirements for ${payRow.tier}.\n\n` +
        `Requirements:\n${reqText}\n\n` +
        `Admin override — approve anyway?`
      );
      if (!ok) return;
    }
  }

  /* Proceed with approval */
  const { data, error } = await supabaseClient.rpc('approve_payment', {
    p_payment_id: id, p_admin_id: currentUser.id
  });

  if (error) { alert('Error: ' + error.message); return; }
  alert('Approved: ' + JSON.stringify(data));
  adminSub('payments');
  await loadAdminStats();
}

async function adminRejectPayment(id) {
  const note = prompt('Reason (optional):') || '';
  const { error } = await supabaseClient.rpc('reject_payment', {
    p_payment_id: id, p_admin_id: currentUser.id, p_admin_note: note
  });
  if (error) { alert('Error: ' + error.message); return; }
  alert('Rejected.');
  adminSub('payments');
  await loadAdminStats();
}

/* ---------- 17.7 Admin: withdrawals list ---------- */
async function loadAdminWithdrawals(el) {
  el.innerHTML = '<p class="small-note">Loading withdrawals...</p>';

  const { data, error } = await supabaseClient
    .from('withdrawals')
    .select('*, users!withdrawals_user_id_fkey(full_name, email, referral_code)')
    .order('created_at', { ascending: false }).limit(50);

  if (error) { el.innerHTML = `<p class="msg error">${error.message}</p>`; return; }
  if (!data || data.length === 0) { el.innerHTML = '<p class="small-note">No withdrawals yet.</p>'; return; }

  el.innerHTML = data.map(w => {
    const member = w.users || {};
    const canAct = w.status === 'pending';
    const net = Number(w.net_payout).toLocaleString();
    const req = Number(w.requested_amount).toLocaleString();

    return `
      <div class="stat" style="margin-bottom:10px">
        <div style="display:flex;justify-content:space-between">
          <div>
            <strong>${member.full_name || '—'} <span class="pill ${w.status}">${w.status}</span></strong>
            <div style="font-size:12px;color:var(--muted)">${member.email || ''}</div>
            <div style="font-size:12px;color:var(--muted)">Requested ₦${req} · Fee ₦${Number(w.withdrawal_fee).toLocaleString()} · <strong style="color:var(--accent)">Net ₦${net}</strong></div>
          </div>
        </div>
        <div style="display:flex;gap:6px;margin-top:8px">
          <button class="small" style="flex:1" onclick="adminViewWithdrawal('${w.id}')">${canAct ? 'Review & Pay' : 'View Details'}</button>
        </div>
      </div>
    `;
  }).join('');
}


async function adminApproveWithdrawal(id) {
  const proof = prompt('Proof / transfer ref (optional):') || '';
  const { data, error } = await supabaseClient.rpc('process_withdrawal', {
    p_withdrawal_id: id, p_admin_id: currentUser.id,
    p_payment_proof: proof, p_admin_note: null
  });
  if (error) { alert('Error: ' + error.message); return; }
  alert('Paid: ' + JSON.stringify(data));
  adminSub('withdrawals');
  await loadAdminStats();
}

async function adminRejectWithdrawal(id) {
  const note = prompt('Reason (optional):') || '';
  const { error } = await supabaseClient.rpc('reject_withdrawal', {
    p_withdrawal_id: id, p_admin_id: currentUser.id, p_admin_note: note
  });
  if (error) { alert('Error: ' + error.message); return; }
  alert('Rejected.');
  adminSub('withdrawals');
  await loadAdminStats();
}

/* ---------- 17.9a Admin: withdrawal detail view ---------- */
let _wdPendingProof = null;

async function adminViewWithdrawal(id) {
  const el = document.getElementById('adminPanel');
  if (!el) return;
  el.innerHTML = '<p class="small-note">Loading withdrawal...</p>';

  const { data: w, error } = await supabaseClient
    .from('withdrawals')
    .select('*, users!withdrawals_user_id_fkey(full_name, email, referral_code)')
    .eq('id', id).single();

  if (error || !w) {
    el.innerHTML = `<p class="msg error">${error ? error.message : 'not found'}</p>`;
    return;
  }

  const member = w.users || {};
  const requested = Number(w.requested_amount).toLocaleString();
  const fee = Number(w.withdrawal_fee).toLocaleString();
  const net = Number(w.net_payout).toLocaleString();
  const canAct = w.status === 'pending';

  _wdPendingProof = null;

  let proofHtml = '';
  if (w.status === 'paid' && w.payment_proof) {
    try {
      const { data: signed } = await supabaseClient.storage
        .from('payment-proofs').createSignedUrl(w.payment_proof, 3600);
      if (signed && signed.signedUrl) {
        proofHtml = `<div style="margin-top:12px">
          <div class="small-note">Payment proof:</div>
          <img src="${signed.signedUrl}" alt="proof" style="max-width:100%;border-radius:8px;margin-top:6px" />
        </div>`;
      }
    } catch (e) { /* ignore */ }
  }

  el.innerHTML = `
    <button class="small" style="margin-bottom:12px" onclick="adminSub('withdrawals')">← Back to withdrawals</button>

    <div class="stat" style="margin-bottom:12px">
      <div style="font-weight:800;font-size:15px;margin-bottom:8px">Withdrawal Request</div>
      <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px">
        <span style="color:var(--muted)">User</span>
        <span>${member.full_name || '—'} · ${member.referral_code || ''}</span>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px">
        <span style="color:var(--muted)">Email</span>
        <span>${member.email || ''}</span>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:13px">
        <span style="color:var(--muted)">Date</span>
        <span>${new Date(w.created_at).toLocaleString()}</span>
      </div>
    </div>

    <div class="stat" style="margin-bottom:12px">
      <div style="display:flex;justify-content:space-between;font-size:14px;margin-bottom:6px">
        <span style="color:var(--muted)">Requested</span>
        <span>₦${requested}</span>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:14px;margin-bottom:6px">
        <span style="color:var(--muted)">Withdrawal fee</span>
        <span style="color:var(--danger)">− ₦${fee}</span>
      </div>
      <hr style="border:0;border-top:1px solid rgba(148,163,184,.2);margin:8px 0" />
      <div style="display:flex;justify-content:space-between;font-size:18px;font-weight:800">
        <span>NET TO PAY</span>
        <span style="color:var(--accent)">₦${net}</span>
      </div>
    </div>

    <div class="stat" style="margin-bottom:12px">
      <div style="font-weight:700;font-size:13px;margin-bottom:8px">Bank details</div>
      <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px">
        <span style="color:var(--muted)">Bank</span>
        <span>${w.bank_name || '—'}</span>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px">
        <span style="color:var(--muted)">Account number</span>
        <span>${w.account_number || '—'}</span>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:13px">
        <span style="color:var(--muted)">Account name</span>
        <span>${w.account_name || '—'}</span>
      </div>
    </div>

    ${canAct ? `
      <div class="stat" style="margin-bottom:12px">
        <div style="font-weight:700;font-size:13px;margin-bottom:8px">Upload transfer proof</div>
        <label class="upload-box" for="wdProofInput" id="wdProofBox">
          <i data-lucide="paperclip" class="pw-icon"></i> Tap to select screenshot / receipt
          <input type="file" id="wdProofInput" accept="image/*" onchange="adminWdProofSelected()" />
        </label>
        <div class="small-note" id="wdProofName"></div>
      </div>

      <div style="display:flex;gap:8px">
        <button class="small" style="flex:1" onclick="adminConfirmWithdrawalPaid('${w.id}')">✓ Mark as Paid</button>
        <button class="small danger" style="flex:1" onclick="adminConfirmWithdrawalReject('${w.id}')">✗ Reject</button>
      </div>
      <div class="msg" id="wdMsg"></div>
    ` : `
      <div class="stat">
        <div style="font-size:12px;color:var(--muted)">Status</div>
        <div style="font-size:15px;font-weight:700;margin-top:4px;text-transform:capitalize">${w.status}</div>
        ${w.admin_note ? `<div style="font-size:12px;color:var(--muted);margin-top:6px">Note: ${w.admin_note}</div>` : ''}
      </div>
      ${proofHtml}
    `}
  `;
}

function adminWdProofSelected() {
  const input = document.getElementById('wdProofInput');
  const file = input && input.files && input.files[0];
  if (!file) { _wdPendingProof = null; return; }
  if (!file.type.startsWith('image/')) {
    _wdPendingProof = null; input.value = '';
    alert('Please select an image.'); return;
  }
  if (file.size > 5 * 1024 * 1024) {
    _wdPendingProof = null; input.value = '';
    alert('Image must be 5 MB or smaller.'); return;
  }
  _wdPendingProof = file;
  document.getElementById('wdProofName').textContent = 'Selected: ' + file.name;
  document.getElementById('wdProofBox').innerHTML = '✅ ' + file.name + ' <span style="color:var(--accent)">(tap to change)</span>' +
    '<input type="file" id="wdProofInput" accept="image/*" onchange="adminWdProofSelected()" />';
}

async function adminConfirmWithdrawalPaid(id) {
  if (!_wdPendingProof) { setMsg('wdMsg', 'Upload transfer proof first.', 'error'); return; }
  setMsg('wdMsg', 'Uploading proof...', '');

  const safe = _wdPendingProof.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `withdrawals/${id}/${Date.now()}-${safe}`;

  const { error: upErr } = await supabaseClient.storage
    .from('payment-proofs').upload(path, _wdPendingProof, { upsert: false });
  if (upErr) { setMsg('wdMsg', 'Upload failed: ' + upErr.message, 'error'); return; }

  const { data, error } = await supabaseClient.rpc('process_withdrawal', {
    p_withdrawal_id: id,
    p_admin_id: currentUser.id,
    p_payment_proof: path,
    p_admin_note: null
  });

  if (error) { setMsg('wdMsg', error.message, 'error'); return; }

  _wdPendingProof = null;
  alert('Marked as paid. User will get notification with proof.');
  adminViewWithdrawal(id);
  loadAdminStats();
}

async function adminConfirmWithdrawalReject(id) {
  const note = prompt('Reason for rejection:') || '';
  const { error } = await supabaseClient.rpc('reject_withdrawal', {
    p_withdrawal_id: id,
    p_admin_id: currentUser.id,
    p_admin_note: note
  });
  if (error) { alert('Error: ' + error.message); return; }
  alert('Rejected. Amount refunded to user wallet.');
  adminViewWithdrawal(id);
  loadAdminStats();
}

/* ---------- 17.10 Admin: members list (FIXED — fetch + render + Re-seat) ---------- */
async function loadAdminMembers(el) {
  el.innerHTML = '<p class="small-note">Loading members...</p>';

  const [{ data, error }, { data: allTiers }] = await Promise.all([
    supabaseClient.from('users')
      .select('id, full_name, email, referral_code, tier, level, status, wallet_balance')
      .order('created_at', { ascending: false }).limit(100),
    supabaseClient.from('user_tiers').select('user_id, tier')
  ]);

  if (error) { el.innerHTML = `<p class="msg error">${error.message}</p>`; return; }
  if (!data || data.length === 0) { el.innerHTML = '<p class="small-note">No members yet.</p>'; return; }

  const tiersByUser = {};
  (allTiers || []).forEach(t => {
    if (!tiersByUser[t.user_id]) tiersByUser[t.user_id] = [];
    tiersByUser[t.user_id].push(t.tier);
  });

  el.innerHTML = data.map(member => {
    const owned = tiersByUser[member.id] || [];
    const tierBadges = owned.length > 0
      ? owned.map(t => `<span class="${tierClass(t)}" style="font-size:10px;padding:2px 6px;margin-right:4px">${tierLabel(t)}</span>`).join('')
      : `<span class="${tierClass(member.tier)}" style="font-size:10px;padding:2px 6px">${tierLabel(member.tier)}</span>`;

    return `
      <div class="stat" style="margin-bottom:8px">
        <div style="display:flex;justify-content:space-between">
          <div style="flex:1;min-width:0">
            <strong>${member.full_name || '—'} <span class="pill ${member.status}">${member.status}</span></strong>
            <div style="font-size:12px;color:var(--muted)">${member.email || ''} · ${member.referral_code || ''} · L${member.level}</div>
            <div style="font-size:11.5px;color:var(--muted);margin-top:4px">${tierBadges}</div>
          </div>
          <strong style="color:var(--accent)">₦${Number(member.wallet_balance || 0).toLocaleString()}</strong>
        </div>
        <div style="display:flex;gap:6px;margin-top:8px">
          <button class="small" style="flex:1" onclick="adminGrantPoints('${member.id}', '${escapeHtml(member.full_name || member.email || '').replace(/'/g, '')}')">⭐ Points</button>
          <button class="small" style="flex:1" onclick="adminReseatUser('${member.id}', '${escapeHtml(member.full_name || member.email || '').replace(/'/g, '')}')">Re-seat</button>
        </div>
      </div>
    `;
  }).join('');
}

/* ---------- 17.10b Admin: re-seat a user into another Galaxy ---------- */
async function adminReseatUser(userId, userName) {
  if (!currentProfile || currentProfile.role !== 'admin') {
    alert('Admin only.'); return;
  }

  const targetGalaxyId = prompt(
    `Re-seat "${userName}" into which Galaxy?\n\n` +
    `Paste the full Galaxy ID (UUID). You can find it in Supabase Table Editor → galaxies → id column.`
  );
  if (!targetGalaxyId) return;

  const trimmed = targetGalaxyId.trim();
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRe.test(trimmed)) {
    alert('That is not a valid Galaxy UUID.\n\nGet one from Supabase → Table Editor → galaxies → copy the "id" column of the target galaxy.');
    return;
  }

  if (!confirm(`Move "${userName}" into Galaxy ${trimmed.slice(0,8)}…?\n\nThis will remove them from their current Galaxy and place them in the target Galaxy. Their wallet, level, points stay the same.`)) return;

  const { data, error } = await supabaseClient.rpc('reseat_user', {
    p_user_id: userId,
    p_target_galaxy_id: trimmed
  });

  if (error) { alert('Error: ' + error.message); return; }
  alert('Re-seated: ' + JSON.stringify(data));
  loadAdminMembers(document.getElementById('adminPanel'));
}

/* ---------- Admin: grant points to a user ---------- */
async function adminGrantPoints(userId, userName) {
  if (!currentProfile || currentProfile.role !== 'admin') { alert('Admin only.'); return; }

  const pointsStr = prompt(`Grant points to ${userName}\n\nHow many points?`);
  if (!pointsStr) return;
  const pts = Number(pointsStr);
  if (!pts || pts <= 0 || isNaN(pts)) { alert('Enter a positive number.'); return; }

  const reason = prompt('Reason (e.g. "Completed training", "Bonus activity")') || 'Admin grant';

  const { data, error } = await supabaseClient.rpc('admin_grant_points', {
    p_user_id: userId,
    p_points: pts,
    p_reason: reason
  });

  if (error) { alert('Error: ' + error.message); return; }
  alert(`Granted ${pts} points to ${userName}.` + (pts >= 50 ? '\n\n50+ points → L1 unlock activated.' : ''));
  loadAdminMembers(document.getElementById('adminPanel'));
}

async function loadAdminLedger(el) {
  el.innerHTML = '<p class="small-note">Loading ledger...</p>';
  const { data, error } = await supabaseClient
    .from('platform_ledger').select('*').order('created_at', { ascending: false }).limit(100);
  if (error) { el.innerHTML = `<p class="msg error">${error.message}</p>`; return; }
  if (!data || data.length === 0) { el.innerHTML = '<p class="small-note">No platform ledger entries yet.</p>'; return; }

  el.innerHTML = data.map(entry => `
    <div class="stat" style="margin-bottom:8px">
      <div style="display:flex;justify-content:space-between">
        <div>
          <strong style="font-size:13px">${entry.entry_type}</strong>
          <div style="font-size:11.5px;color:var(--muted)">${new Date(entry.created_at).toLocaleString()}</div>
          <div style="font-size:11.5px;color:var(--muted)">${entry.description || ''}</div>
        </div>
        <strong style="color:${entry.amount >= 0 ? 'var(--accent)' : 'var(--danger)'}">
          ${entry.amount >= 0 ? '+' : ''}₦${Number(entry.amount).toLocaleString()}
        </strong>
      </div>
      <div style="font-size:11.5px;color:var(--muted);margin-top:4px">Balance after: ₦${Number(entry.balance_after).toLocaleString()}</div>
    </div>
  `).join('');
}

/* ---------- 17.14 Admin: Ladder Calculator ---------- */
async function loadAdminCalculator(el) {
  el.innerHTML = '<p class="small-note">Loading calculator...</p>';

  const { data: settingsRows } = await supabaseClient
    .from('settings').select('key,value')
    .in('key', ['tier_amounts', 'payout_ladder', 'platform_fee_percent']);

  const map = {};
  (settingsRows || []).forEach(r => map[r.key] = r.value);

  const tierAmounts = map.tier_amounts || {};
  const ladder = map.payout_ladder || {};
  const platformPct = Number(map.platform_fee_percent || 10);

  window._calcTier = window._calcTier || 'starter';
  const selectedTier = tierAmounts[window._calcTier] ? window._calcTier : Object.keys(tierAmounts)[0];
  const regAmount = Number(tierAmounts[selectedTier] || 0);
  const platformFee = Math.round(regAmount * platformPct / 100);
  const pool = regAmount - platformFee;

  const levelCounts = [2, 4, 8, 16, 32, 64];
  let running = 0;
  let sumRates = 0;

  const rows = levelCounts.map((people, i) => {
    const rate = Number(ladder['l' + (i + 1)] || 0);
    sumRates += rate;
    const each = +(pool * rate / 100).toFixed(2);
    const total = +(each * people).toFixed(2);
    running += total;
    return { level: i + 1, people, rate, each, total, running };
  });

  const maxRate100 = Math.round(pool * sumRates / 100 * 100) / 100;
  const unaccounted = +(pool - maxRate100).toFixed(2);
  const rateOk = sumRates <= 100;

  el.innerHTML = `
    <div class="stat" style="margin-bottom:12px">
      <div class="small-note">Select tier</div>
      <select id="calcTierSelect" onchange="adminCalcChangeTier(this.value)" style="margin-top:6px">
        ${Object.keys(tierAmounts).map(k => `
          <option value="${k}" ${k === selectedTier ? 'selected' : ''}>${tierLabel(k)} · ₦${Number(tierAmounts[k]).toLocaleString()}</option>
        `).join('')}
      </select>
    </div>

    <div class="dash-grid" style="margin-bottom:12px">
      <div class="stat"><span>Registration</span><strong>₦${regAmount.toLocaleString()}</strong></div>
      <div class="stat"><span>Platform fee (${platformPct}%)</span><strong>₦${platformFee.toLocaleString()}</strong></div>
      <div class="stat"><span>Pool (${100 - platformPct}%)</span><strong>₦${pool.toLocaleString()}</strong></div>
      <div class="stat" style="border-color:${rateOk ? 'rgba(34,211,167,.4)' : 'rgba(251,113,133,.6)'}">
        <span>Sum of rates</span>
        <strong style="color:${rateOk ? 'var(--accent)' : 'var(--danger)'}">${sumRates.toFixed(2)}% ${rateOk ? '✓' : '⚠'}</strong>
      </div>
    </div>

    <div class="stat" style="margin-bottom:12px">
      <div style="font-weight:700;font-size:14px;margin-bottom:10px">Full Galaxy breakdown (127 people)</div>
      <div style="overflow-x:auto">
        <table style="width:100%;border-collapse:collapse;font-size:12px;min-width:340px">
          <thead>
            <tr style="color:var(--muted);text-align:left;border-bottom:1px solid rgba(148,163,184,.2)">
              <th style="padding:6px 4px">Lvl</th>
              <th style="padding:6px 4px">People</th>
              <th style="padding:6px 4px">Rate</th>
              <th style="padding:6px 4px">Each</th>
              <th style="padding:6px 4px">Total</th>
              <th style="padding:6px 4px">Running</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
              <tr style="border-bottom:1px solid rgba(148,163,184,.1)">
                <td style="padding:6px 4px;color:var(--accent);font-weight:700">L${r.level}</td>
                <td style="padding:6px 4px">${r.people}</td>
                <td style="padding:6px 4px">${r.rate}%</td>
                <td style="padding:6px 4px">₦${r.each.toLocaleString()}</td>
                <td style="padding:6px 4px;font-weight:700">₦${r.total.toLocaleString()}</td>
                <td style="padding:6px 4px">₦${r.running.toLocaleString()}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <div style="margin-top:14px;padding-top:12px;border-top:1px solid rgba(148,163,184,.2)">
        <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px">
          <span style="color:var(--muted)">Root overrides (full cycle)</span>
          <span style="font-weight:700;color:var(--accent)">₦${running.toLocaleString()}</span>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px">
          <span style="color:var(--muted)">Unaccounted (→ platform)</span>
          <span>₦${unaccounted.toLocaleString()}</span>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:13px">
          <span style="color:var(--muted)">Rush Hour fee (deducted)</span>
          <span style="color:var(--danger)">− ₦${regAmount.toLocaleString()}</span>
        </div>
      </div>
    </div>

    <div class="stat" style="margin-bottom:12px">
      <div style="font-weight:700;font-size:14px;margin-bottom:10px">Platform revenue per full Galaxy</div>
      <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px">
        <span style="color:var(--muted)">Registration fees (126 × ₦${platformFee.toLocaleString()})</span>
        <span>₦${(126 * platformFee).toLocaleString()}</span>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px">
        <span style="color:var(--muted)">Unaccounted × 126</span>
        <span>₦${(126 * unaccounted).toLocaleString()}</span>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:14px;font-weight:800;padding-top:8px;border-top:1px solid rgba(148,163,184,.2)">
        <span>Total platform per Galaxy</span>
        <span style="color:var(--accent)">₦${(126 * (platformFee + unaccounted)).toLocaleString()}</span>
      </div>
    </div>

    <div class="small-note">Reads live from Settings. Change <b>payout_ladder</b>, <b>tier_amounts</b>, or <b>platform_fee_percent</b> in Settings → Other Settings — this recalculates.</div>
  `;
}

function adminCalcChangeTier(tier) {
  window._calcTier = tier;
  loadAdminCalculator(document.getElementById('adminPanel'));
}


/* ---------- 17.12 Admin: settings editor (Landing form + raw JSON) ---------- */
async function loadAdminSettings(el) {
  el.innerHTML = '<p class="small-note">Loading settings...</p>';

  const { data, error } = await supabaseClient
    .from('settings').select('key, value, description').order('key');

  if (error) { el.innerHTML = `<p class="msg error">${error.message}</p>`; return; }
  if (!data || data.length === 0) { el.innerHTML = '<p class="small-note">No settings found.</p>'; return; }

  /* Find the landing_content row */
  const landingRow = data.find(r => r.key === 'landing_content');
  const landing = landingRow ? landingRow.value : {};
  const otherSettings = data.filter(r =>
    r.key !== 'landing_content' &&
    r.key !== 'points_unlock_l1'
  );


  /* ---------- Landing editor HTML ---------- */
  const landingEditor = `
    <div class="stat" style="margin-bottom:14px">
      <div style="font-weight:700;font-size:14px;margin-bottom:10px">Landing Page Editor</div>
      <p class="small-note" style="margin-bottom:12px">Edit what visitors see on the public landing page. Changes are saved to <code>settings.landing_content</code>.</p>

      <!-- Basics -->
      <div class="field"><label>Headline</label><input type="text" id="lpEdHeadline" value="${escapeHtml(landing.headline || '')}" /></div>
      <div class="field"><label>Subheadline</label><input type="text" id="lpEdSubheadline" value="${escapeHtml(landing.subheadline || '')}" /></div>
<div class="field"><label>Tagline strip (green bar at top)</label><input type="text" id="lpEdTaglineStrip" value="${escapeHtml(Array.isArray(landing.tagline_strip) ? (landing.tagline_strip[0] || '') : (landing.tagline_strip || ''))}" placeholder="Learn. Grow. Earn." /></div>
      <div class="field"><label>Kicker (small text above headline)</label><input type="text" id="lpEdKicker" value="${escapeHtml(landing.kicker || '')}" /></div>
      <div class="field"><label>Hero CTA button text</label><input type="text" id="lpEdHeroCta" value="${escapeHtml(landing.hero_cta_text || '')}" /></div>

      <!-- Toggles row -->
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px">
        <label class="lp-toggle"><input type="checkbox" id="lpEdEnabled" ${landing.enabled !== false ? 'checked' : ''}/> Show landing page</label>
        <label class="lp-toggle"><input type="checkbox" id="lpEdShowStats" ${landing.show_stats !== false ? 'checked' : ''}/> Show stats</label>
        <label class="lp-toggle"><input type="checkbox" id="lpEdShowBenefits" ${landing.show_benefits !== false ? 'checked' : ''}/> Show benefits</label>
        <label class="lp-toggle"><input type="checkbox" id="lpEdShowHow" ${landing.show_how !== false ? 'checked' : ''}/> Show how steps</label>
        <label class="lp-toggle"><input type="checkbox" id="lpEdShowTiers" ${landing.show_tiers !== false ? 'checked' : ''}/> Show plans</label>
        <label class="lp-toggle"><input type="checkbox" id="lpEdShowExpect" ${landing.show_expect !== false ? 'checked' : ''}/> Show what-to-expect</label>
        <label class="lp-toggle"><input type="checkbox" id="lpEdShowFaq" ${landing.show_faq !== false ? 'checked' : ''}/> Show FAQ</label>
        <label class="lp-toggle"><input type="checkbox" id="lpEdShowCommunity" ${landing.show_community !== false ? 'checked' : ''}/> Show community</label>
        <label class="lp-toggle"><input type="checkbox" id="lpEdShowFounder" ${landing.show_founder === true ? 'checked' : ''}/> Show founder</label>
        <label class="lp-toggle"><input type="checkbox" id="lpEdShowFooter" ${landing.show_footer !== false ? 'checked' : ''}/> Show footer</label>
      </div>

      <!-- Links -->
      <div class="field"><label>Telegram link</label><input type="text" id="lpEdTelegram" value="${escapeHtml(landing.telegram_link || '')}" placeholder="https://t.me/yourchannel" /></div>
      <div class="field"><label>WhatsApp link</label><input type="text" id="lpEdWhatsapp" value="${escapeHtml(landing.whatsapp_link || '')}" placeholder="https://wa.me/..." /></div>
      <div class="field"><label>Contact email</label><input type="text" id="lpEdContactEmail" value="${escapeHtml(landing.contact_email || '')}" /></div>
      <div class="field"><label>Contact WhatsApp (text)</label><input type="text" id="lpEdContactWhats" value="${escapeHtml(landing.contact_whatsapp || '')}" /></div>


<!-- Images (with upload buttons) -->
<div class="field">
  <label>Logo URL (replaces "P" badge in landing header)</label>
  <div style="display:flex;gap:6px;align-items:center">
    <input type="text" id="lpEdLogo" value="${escapeHtml(landing.logo_url || '')}" oninput="adminUpdateLandingImagePreview('lpEdLogo')" style="flex:1" />
    <button type="button" class="small" onclick="adminUploadLandingImage('lpEdLogo')"><i data-lucide="camera" class="pw-icon"></i></button>
  </div>
  <div id="lpEdLogo-preview"></div>
</div>

<div class="field">
  <label>Hero image URL (replaces the CSS mockup)</label>
  <div style="display:flex;gap:6px;align-items:center">
    <input type="text" id="lpEdHeroImage" value="${escapeHtml(landing.hero_image || '')}" oninput="adminUpdateLandingImagePreview('lpEdHeroImage')" style="flex:1" />
    <button type="button" class="small" onclick="adminUploadLandingImage('lpEdHeroImage')"><i data-lucide="camera" class="pw-icon"></i></button>
  </div>
  <div id="lpEdHeroImage-preview"></div>
</div>

<!-- Founder -->
<div class="field"><label>Founder name</label><input type="text" id="lpEdFounderName" value="${escapeHtml(landing.founder_name || '')}" /></div>

<div class="field">
  <label>Founder photo URL</label>
  <div style="display:flex;gap:6px;align-items:center">
    <input type="text" id="lpEdFounderPhoto" value="${escapeHtml(landing.founder_photo || '')}" oninput="adminUpdateLandingImagePreview('lpEdFounderPhoto')" style="flex:1" />
    <button type="button" class="small" onclick="adminUploadLandingImage('lpEdFounderPhoto')"><i data-lucide="camera" class="pw-icon"></i></button>
  </div>
  <div id="lpEdFounderPhoto-preview"></div>
</div>

<div class="field"><label>Founder message</label><input type="text" id="lpEdFounderMsg" value="${escapeHtml(landing.founder_message || '')}" /></div>

<!-- Gallery images (collapsible) -->
<details style="margin-top:10px;border:1px solid rgba(148,163,184,.2);border-radius:10px;padding:10px">
  <summary style="cursor:pointer;font-size:13px;font-weight:700;color:var(--text)">Gallery images (6 tiles — optional)</summary>
  <div style="margin-top:10px;display:flex;flex-direction:column;gap:10px">
    ${['academy','products','team','rush','withdraw','notify'].map(key => `
      <div class="field" style="margin-bottom:0">
        <label style="text-transform:capitalize">${key}</label>
        <div style="display:flex;gap:6px;align-items:center">
          <input type="text" id="lpEdGallery-${key}" value="${escapeHtml((landing.gallery && landing.gallery[key]) || '')}" oninput="adminUpdateLandingImagePreview('lpEdGallery-${key}')" style="flex:1" placeholder="URL or upload" />
          <button type="button" class="small" onclick="adminUploadLandingImage('lpEdGallery-${key}')"><i data-lucide="camera" class="pw-icon"></i></button>
        </div>
        <div id="lpEdGallery-${key}-preview"></div>
      </div>
    `).join('')}
  </div>
</details>

      <!-- Footer -->
      <div class="field"><label>Footer text (short brand tagline)</label><input type="text" id="lpEdFooterText" value="${escapeHtml(landing.footer_text || '')}" /></div>
      <div class="field"><label>Copyright</label><input type="text" id="lpEdCopyright" value="${escapeHtml(landing.copyright_text || '')}" /></div>

      <button type="button" class="small" onclick="adminSaveLandingEditor()">Save Landing Content</button>
      <div class="msg" id="lpEdMsg"></div>
    </div>
  `;

  /* ---------- Raw JSON editor for the other settings ---------- */
  const otherEditor = otherSettings.map(setting => `
    <div class="stat" style="margin-bottom:10px">
      <strong style="font-size:13px">${setting.key}</strong>
      <div style="font-size:11.5px;color:var(--muted);margin-bottom:6px">${setting.description || ''}</div>
      <input type="text" id="set-${setting.key}" value='${JSON.stringify(setting.value).replace(/'/g, "&#39;")}' />
      <button class="small" style="margin-top:6px" onclick="adminSaveSetting('${setting.key}')">Save</button>
    </div>
  `).join('');

  /* ---------- Points Settings section ---------- */
  const pointsRow = data.find(r => r.key === 'points_unlock_l1');
  const currentThreshold = pointsRow ? Number(pointsRow.value || 50) : 50;

  const pointsEditor = `
    <div class="stat" style="margin-bottom:14px">
      <div style="font-weight:700;font-size:14px;margin-bottom:10px">Points Settings</div>
      <p class="small-note" style="margin-bottom:12px">L1 unlock threshold — how many points a member needs to unlock Level 1 earnings (alternative to bringing 2 direct referrals).</p>
      <div class="field">
        <label>Points needed for L1 unlock</label>
        <input type="number" id="pSettingL1" value="${currentThreshold}" min="1" step="1" />
      </div>
      <button type="button" class="small" onclick="adminSavePointsSettings()">Save Points Settings</button>
      <div class="msg" id="pointsSettingsMsg"></div>
    </div>
  `;

  el.innerHTML = `
    ${landingEditor}
    ${legalEditorHtml()}
    ${pointsEditor}
    <div class="section-title" style="margin-top:20px">Other Settings (raw JSON)</div>
    ${otherEditor}
  `;

  /* Initialise the Quill editors after the DOM is inserted */
  setTimeout(initLegalEditors, 100);
}

/* ============================================================
   17.15 Admin: legal editor (Quill) — HTML + init + save
   ============================================================ */

/* Tracks the 3 Quill instances */
let quillHow = null;
let quillTerms = null;
let quillPrivacy = null;
let legalEditorTab = 'how';   /* which tab is active in the Legal editor */

/* Build the Legal editor HTML section */
function legalEditorHtml() {
  return `
    <div class="stat" style="margin-bottom:14px">
      <div style="font-weight:700;font-size:14px;margin-bottom:10px">Legal / About</div>
      <p class="small-note" style="margin-bottom:12px">Edit the content of the in-app Legal page. Changes save to <code>settings.legal_*</code>.</p>

      <!-- Tabs -->
      <div class="tabs" style="grid-template-columns:repeat(3,1fr);margin-bottom:12px">
        <div class="tab ${legalEditorTab === 'how' ? 'active' : ''}" onclick="switchLegalEditorTab('how')">How It Works</div>
        <div class="tab ${legalEditorTab === 'terms' ? 'active' : ''}" onclick="switchLegalEditorTab('terms')">Terms</div>
        <div class="tab ${legalEditorTab === 'privacy' ? 'active' : ''}" onclick="switchLegalEditorTab('privacy')">Privacy</div>
      </div>

      <!-- Editor containers — only one visible at a time -->
      <div id="legalEdHow" style="display:${legalEditorTab === 'how' ? 'block' : 'none'}">
        <div id="quillHow" class="legal-editor"></div>
      </div>
      <div id="legalEdTerms" style="display:${legalEditorTab === 'terms' ? 'block' : 'none'}">
        <div id="quillTerms" class="legal-editor"></div>
      </div>
      <div id="legalEdPrivacy" style="display:${legalEditorTab === 'privacy' ? 'block' : 'none'}">
        <div id="quillPrivacy" class="legal-editor"></div>
      </div>

      <button type="button" class="small" style="margin-top:10px" onclick="adminSaveLegal()">Save Legal Content</button>
      <div class="msg" id="legalEdMsg"></div>
    </div>
  `;
}

/* Switch tab inside the Legal editor */
function switchLegalEditorTab(tab) {
  legalEditorTab = tab;
  document.querySelectorAll('#legalEdHow, #legalEdTerms, #legalEdPrivacy').forEach(el => el.style.display = 'none');
  if (tab === 'how') document.getElementById('legalEdHow').style.display = 'block';
  if (tab === 'terms') document.getElementById('legalEdTerms').style.display = 'block';
  if (tab === 'privacy') document.getElementById('legalEdPrivacy').style.display = 'block';

  /* Update tab highlight */
  const tabs = document.querySelectorAll('.stat .tabs .tab');
  tabs.forEach((t, i) => {
    const keys = ['how', 'terms', 'privacy'];
    t.classList.toggle('active', keys[i] === tab);
  });
}

/* Initialise the 3 Quill editors — load current content from settings or default functions */
async function initLegalEditors() {
  if (typeof Quill === 'undefined') {
    console.warn('Quill not loaded');
    return;
  }
  if (quillHow) return;   /* already initialised */

  /* Fetch current content from settings — or use defaults */
  const { data: settingsRows } = await supabaseClient
    .from('settings').select('key,value')
    .in('key', ['legal_how_it_works', 'legal_terms', 'legal_privacy']);

  const map = {};
  (settingsRows || []).forEach(r => map[r.key] = r.value);

  const howHtml = map.legal_how_it_works || legalHowItWorks();
  const termsHtml = map.legal_terms || legalTerms();
  const privacyHtml = map.legal_privacy || legalPrivacy();

  const toolbar = [
    [{ header: [2, 3, false] }],
    ['bold', 'italic', 'underline'],
    [{ list: 'ordered' }, { list: 'bullet' }],
    ['link'],
    ['clean']
  ];

  quillHow = new Quill('#quillHow', { theme: 'snow', modules: { toolbar }, placeholder: 'How It Works content…' });
  quillTerms = new Quill('#quillTerms', { theme: 'snow', modules: { toolbar }, placeholder: 'Terms content…' });
  quillPrivacy = new Quill('#quillPrivacy', { theme: 'snow', modules: { toolbar }, placeholder: 'Privacy content…' });

  quillHow.clipboard.dangerouslyPasteHTML(howHtml);
  quillTerms.clipboard.dangerouslyPasteHTML(termsHtml);
  quillPrivacy.clipboard.dangerouslyPasteHTML(privacyHtml);
}

/* Save the 3 Quill editors' content to settings */
async function adminSaveLegal() {
  if (!currentProfile || currentProfile.role !== 'admin') {
    alert('Admin only.'); return;
  }
  if (!quillHow || !quillTerms || !quillPrivacy) {
    alert('Editors not ready — wait a second and try again.'); return;
  }

  setMsg('legalEdMsg', 'Saving...', '');

  const howHtml = quillHow.root.innerHTML;
  const termsHtml = quillTerms.root.innerHTML;
  const privacyHtml = quillPrivacy.root.innerHTML;

  /* Upsert the 3 settings keys */
  const upserts = [
    { key: 'legal_how_it_works', value: howHtml },
    { key: 'legal_terms', value: termsHtml },
    { key: 'legal_privacy', value: privacyHtml }
  ];

  for (const row of upserts) {
    /* Try update first — if no row, insert */
    const { error: updErr } = await supabaseClient
      .from('settings')
      .update({ value: row.value, updated_by: currentUser.id, updated_at: new Date().toISOString() })
      .eq('key', row.key);

    if (updErr) {
      setMsg('legalEdMsg', 'Error saving ' + row.key + ': ' + updErr.message, 'error');
      return;
    }

    /* If no rows were updated, insert */
    const { data: check } = await supabaseClient
      .from('settings').select('key').eq('key', row.key).limit(1);

    if (!check || check.length === 0) {
      const { error: insErr } = await supabaseClient
        .from('settings').insert({
          key: row.key,
          value: row.value,
          description: row.key,
          updated_by: currentUser.id,
          updated_at: new Date().toISOString()
        });
      if (insErr) {
        setMsg('legalEdMsg', 'Error inserting ' + row.key + ': ' + insErr.message, 'error');
        return;
      }
    }
  }

  setMsg('legalEdMsg', 'Legal content saved ✓ (refresh Legal page to see)', 'success');
}


/* ---------- 17.13b Admin: save landing editor fields ---------- */
async function adminSaveLandingEditor() {
  const { data: row } = await supabaseClient
    .from('settings').select('value').eq('key', 'landing_content').single();

  const current = (row && row.value) || {};

  /* Build updated object — preserve keys we don't edit here (benefits, how_steps, faq, gallery) */
  const updated = {
    ...current,
    headline: document.getElementById('lpEdHeadline').value.trim(),
    subheadline: document.getElementById('lpEdSubheadline').value.trim(),
tagline_strip: (function() {
  const v = document.getElementById('lpEdTaglineStrip').value.trim();
  return v ? [v] : [];
})(),
    kicker: document.getElementById('lpEdKicker').value.trim(),
    hero_cta_text: document.getElementById('lpEdHeroCta').value.trim(),
    enabled: document.getElementById('lpEdEnabled').checked,
    show_stats: document.getElementById('lpEdShowStats').checked,
    show_benefits: document.getElementById('lpEdShowBenefits').checked,
    show_how: document.getElementById('lpEdShowHow').checked,
    show_tiers: document.getElementById('lpEdShowTiers').checked,
    show_expect: document.getElementById('lpEdShowExpect').checked,
    show_faq: document.getElementById('lpEdShowFaq').checked,
    show_community: document.getElementById('lpEdShowCommunity').checked,
    show_founder: document.getElementById('lpEdShowFounder').checked,
    show_footer: document.getElementById('lpEdShowFooter').checked,
    telegram_link: document.getElementById('lpEdTelegram').value.trim(),
    whatsapp_link: document.getElementById('lpEdWhatsapp').value.trim(),
    contact_email: document.getElementById('lpEdContactEmail').value.trim(),
    contact_whatsapp: document.getElementById('lpEdContactWhats').value.trim(),
    logo_url: document.getElementById('lpEdLogo').value.trim(),
    hero_image: document.getElementById('lpEdHeroImage').value.trim(),
    founder_name: document.getElementById('lpEdFounderName').value.trim(),
    founder_photo: document.getElementById('lpEdFounderPhoto').value.trim(),
    founder_message: document.getElementById('lpEdFounderMsg').value.trim(),
    footer_text: document.getElementById('lpEdFooterText').value.trim(),
    copyright_text: document.getElementById('lpEdCopyright').value.trim(),
    gallery: {
      academy: (document.getElementById('lpEdGallery-academy') || {}).value?.trim() || '',
      products: (document.getElementById('lpEdGallery-products') || {}).value?.trim() || '',
      team: (document.getElementById('lpEdGallery-team') || {}).value?.trim() || '',
      rush: (document.getElementById('lpEdGallery-rush') || {}).value?.trim() || '',
      withdraw: (document.getElementById('lpEdGallery-withdraw') || {}).value?.trim() || '',
      notify: (document.getElementById('lpEdGallery-notify') || {}).value?.trim() || ''
    }
  };

  setMsg('lpEdMsg', 'Saving...', '');

  const { error } = await supabaseClient
    .from('settings')
    .update({ value: updated, updated_by: currentUser.id, updated_at: new Date().toISOString() })
    .eq('key', 'landing_content');

  if (error) { setMsg('lpEdMsg', error.message, 'error'); return; }
  setMsg('lpEdMsg', 'Landing content saved ✓ (refresh landing to see)', 'success');
}

async function adminSaveSetting(key) {
  const raw = document.getElementById('set-' + key).value;
  let parsed;
  try { parsed = JSON.parse(raw); } catch (error) { alert('Invalid JSON: ' + error.message); return; }
  const { error } = await supabaseClient
    .from('settings')
    .update({ value: parsed, updated_by: currentUser.id, updated_at: new Date().toISOString() })
    .eq('key', key);
  if (error) { alert('Error: ' + error.message); return; }
  alert('Saved ' + key);
}

/* ---------- 17.14 Admin: upload image for landing editor ---------- */
async function adminUploadLandingImage(fieldId) {
  if (!currentProfile || currentProfile.role !== 'admin') {
    alert('Admin only.'); return;
  }

  /* Create a hidden file input and trigger it */
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/jpeg,image/png,image/webp';

  input.onchange = async () => {
    const file = input.files && input.files[0];
    if (!file) return;

    /* Validate size (5 MB) */
    if (file.size > 5 * 1024 * 1024) {
      alert('Image must be 5 MB or smaller.');
      return;
    }

    /* Validate type */
    if (!file.type.match(/image\/(jpeg|png|webp)/)) {
      alert('Please choose a JPG, PNG or WebP image.');
      return;
    }

    /* Show a small "uploading" state on the preview element */
    const previewEl = document.getElementById(fieldId + '-preview');
    if (previewEl) previewEl.innerHTML = '<span style="color:var(--muted);font-size:11px">Uploading...</span>';

    /* Build a safe filename */
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${fieldId}-${Date.now()}-${safeName}`;

    /* Upload to Supabase Storage */
    const { error: upErr } = await supabaseClient.storage
      .from('landing-images').upload(path, file, { upsert: false, contentType: file.type });

    if (upErr) {
      alert('Upload failed: ' + upErr.message);
      if (previewEl) previewEl.innerHTML = '';
      return;
    }

    /* Get the public URL */
    const { data: urlData } = supabaseClient.storage
      .from('landing-images').getPublicUrl(path);

    const publicUrl = urlData && urlData.publicUrl;
    if (!publicUrl) {
      alert('Could not build public URL.');
      return;
    }

    /* Put the URL into the text input */
    const urlInput = document.getElementById(fieldId);
    if (urlInput) urlInput.value = publicUrl;

    /* Show preview */
    if (previewEl) {
      previewEl.innerHTML = `<img src="${publicUrl}" alt="preview" style="max-width:100%;max-height:160px;border-radius:8px;margin-top:6px;border:1px solid rgba(148,163,184,.3)" />`;
    }

    setMsg('lpEdMsg', 'Image uploaded ✓ (tap Save Landing Content to apply)', 'success');
  };

  input.click();
}

/* ---------- 17.14b Update preview when user types a URL manually ---------- */
function adminUpdateLandingImagePreview(fieldId) {
  const input = document.getElementById(fieldId);
  const previewEl = document.getElementById(fieldId + '-preview');
  if (!input || !previewEl) return;
  const url = input.value.trim();
  if (!url) { previewEl.innerHTML = ''; return; }
  previewEl.innerHTML = `<img src="${escapeHtml(url)}" alt="preview" style="max-width:100%;max-height:160px;border-radius:8px;margin-top:6px;border:1px solid rgba(148,163,184,.3)" onerror="this.style.display='none'" />`;
}


/* ============================================================
   19. THEME SWITCH (dark / light)
   ============================================================ */

/* Apply theme to the whole page */
function applyTheme(theme) {
  const t = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', t);
}

/* Toggle + save to DB */
async function toggleTheme() {
  if (!currentUser) return;
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  const next = current === 'dark' ? 'light' : 'dark';
  applyTheme(next);

  const { error } = await supabaseClient
    .from('users').update({ theme: next }).eq('id', currentUser.id);

  if (error) {
    /* Revert on failure */
    applyTheme(current);
    alert('Could not save theme: ' + error.message);
    return;
  }

  /* Refresh Profile page if it's open so the button label updates */
  if (currentSection === 'profile') renderProfile();
}

/* ============================================================
   20. BOSS DASHBOARD — tree, realtime, popup, home banner
   ============================================================ */

let _bossRealtime = null;
let _bossTreeData = null;
let _bossNodeCache = {};
let _bossNodeCounter = 0;
let _bossCurrentTier = null;
let _bossUserTiers = [];

/* ---------- 20.1 Main Boss page ---------- */
async function renderBoss() {
  document.getElementById('contentCard').innerHTML = '<p class="small-note">Loading your tree...</p>';
  _bossExpanded = {};   /* fresh expand state when page loads */

  const { data: tiersData, error: tiersErr } = await supabaseClient
    .rpc('get_user_tiers', { p_user_id: currentUser.id });

  if (tiersErr) {
    document.getElementById('contentCard').innerHTML = `<p class="msg error">${escapeHtml(tiersErr.message)}</p>`;
    return;
  }

  _bossUserTiers = Array.isArray(tiersData) ? tiersData : [];

  if (_bossUserTiers.length === 0) {
    document.getElementById('contentCard').innerHTML = `<div class="section-title">Boss Tree</div><p class="small-note">No active tiers yet. Contact support.</p>`;
    return;
  }

  if (!_bossCurrentTier || !_bossUserTiers.some(t => t.tier === _bossCurrentTier)) {
    _bossCurrentTier = _bossUserTiers[0].tier;
  }

  await bossLoadTree(_bossCurrentTier);
  bossStartRealtime();
}

/* ---------- 20.2 Fetch tree via RPC (tier-aware) ---------- */
async function bossLoadTree(tier) {
  const { data, error } = await supabaseClient.rpc('get_boss_tree', {
    p_user_id: currentUser.id,
    p_tier: tier
  });
  if (error) {
    document.getElementById('contentCard').innerHTML = `<p class="msg error">${escapeHtml(error.message)}</p>`;
    return;
  }
  _bossTreeData = data;
  bossRenderTree();
}

/* ---------- 20.2a Switch tier ---------- */
function bossSwitchTier(tier) {
  if (!tier || tier === _bossCurrentTier) return;
  _bossCurrentTier = tier;
  _bossExpanded = {};   /* reset expansion when switching tier */
  bossLoadTree(tier);
}

/* ---------- 20.2b Tier tabs HTML ---------- */
function bossTierTabsHtml() {
  if (!_bossUserTiers || _bossUserTiers.length === 0) return '';
  return `
    <div class="boss-tiers-tabs">
      ${_bossUserTiers.map(t => `
        <button type="button" class="boss-tier-tab ${t.tier === _bossCurrentTier ? 'active' : ''}" onclick="bossSwitchTier('${t.tier}')">
          ${escapeHtml(tierLabel(t.tier))}
        </button>
      `).join('')}
    </div>
  `;
}

/* ---------- 20.3 Render tree (clean — no regex) ---------- */
/* ============================================================
   20.3 Boss Tree — vertical org-chart layout with lines
   ============================================================ */

let _bossExpanded = {};   /* track which nodes are expanded */

function bossRenderTree() {
  const d = _bossTreeData;
  if (!d || d.error) {
    document.getElementById('contentCard').innerHTML = `<p class="msg error">${d && d.error ? escapeHtml(d.error) : 'Could not load tree'}</p>`;
    return;
  }
  const me = d.me || {};
  const currentTier = d.tier || 'starter';

  if (d.not_placed) {
    document.getElementById('contentCard').innerHTML = `
      ${bossTierTabsHtml()}
      <div class="section-title">Boss Tree · ${escapeHtml(tierLabel(currentTier))}</div>
      <p class="small-note">You are not yet placed in the ${escapeHtml(tierLabel(currentTier))} Galaxy. Contact support or bring referrals to start.</p>
    `;
    return;
  }

  _bossNodeCache = {};
  _bossNodeCounter = 0;

  /* Build a flat slot map (slot_number → user data) */
  const slotMap = {};
  const levels = d.levels || {};
  for (let r = 1; r <= 6; r++) {
    const lv = levels['l' + r];
    if (!lv || !Array.isArray(lv.slots)) continue;
    lv.slots.forEach(s => {
      if (s && s.user_id) slotMap[s.slot_number] = s;
    });
  }

  /* Root slot = me at slot_number from me */
  const mySlot = me.slot_number || 1;

  /* ⚠️ IMPORTANT: add the root user to slotMap so it renders as "You" not "Empty" */
  if (me && me.user_id && !slotMap[mySlot]) {
    slotMap[mySlot] = {
      slot_number: mySlot,
      user_id: me.user_id,
      full_name: me.full_name,
      avatar_url: me.avatar_url,
      phone: me.phone,
      telegram_username: me.telegram_username,
      level: me.level,
      tier: me.tier
    };
  }

  /* Slot map must use absolute slot numbers — but get_boss_tree returns
     slot numbers relative to the whole Galaxy. For rendering, we compute
     each descendant's relative position. The slot numbers in `levels` are
     the *global* slot numbers (1..127), so we work from those. */

  /* Build children map: parent slot → [left slot, right slot] */
  /* Parent of slot N = floor(N / 2) for N > 1 */
  function getChildren(slotNumber) {
    const left = slotNumber * 2;
    const right = slotNumber * 2 + 1;
    return { left, right };
  }

  /* Find max slot number in this Galaxy (should be 127) */
  let maxSlot = 127;
  const galTotal = 127;

  /* ---------- Render one node (with recursive children below) ---------- */
  function renderNode(slot, depth, visited) {
    if (visited.has(slot)) return '';
    visited.add(slot);

    const user = slotMap[slot];
    const isRoot = (slot === mySlot);
    const isMeSlot = isRoot;

    /* Compute fill badge: 2/2 · 1/2 · 0/2 — only for existing users */
    let filledChildren = 0;
    if (user) {
      const { left, right } = getChildren(slot);
      if (slotMap[left]) filledChildren++;
      if (slotMap[right]) filledChildren++;
    }

    /* Determine node state */
    let nodeClass = 'node-empty';
    let ballInner = '';
    let nameText = 'Empty';
    let fillBadge = '';
    let lockBadge = '';
    let nodeId = '';
    let onclick = '';

    if (!user) {
      /* Empty slot */
      nodeClass = 'node-empty';
      ballInner = '·';
      nameText = 'Empty';
    } else {
      /* Filled */
      const initial = (user.full_name || 'U').charAt(0).toUpperCase();
      const avatar = user.avatar_url
        ? `<img src="${escapeHtml(user.avatar_url)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%" />`
        : `<span>${escapeHtml(initial)}</span>`;

      if (isMeSlot) {
        nodeClass = 'node-root';
      } else if (filledChildren >= 2) {
        nodeClass = 'node-full';
      } else if (filledChildren === 1) {
        nodeClass = 'node-partial';
      } else {
        /* Has a user but no children yet — treat as partial (needs 2) */
        nodeClass = 'node-partial';
      }

      ballInner = avatar;
      nameText = (user.full_name || '').split(' ')[0] || 'Member';

      /* Show badge if filled */
      fillBadge = `<span class="fill-badge">${filledChildren}/2</span>`;

      /* Node click → popup */
      nodeId = 'boss-n-' + (_bossNodeCounter++);
      _bossNodeCache[nodeId] = user;
      onclick = `onclick="event.stopPropagation(); bossOpenNode('${nodeId}')"`;
    }

    /* Check lock amount (from level data) */
    /* Depth relative to root determines the level bucket. */
    /* We don't easily know lock amount per node from slot alone, skip for now */
    /* (Lock badge can be added later when more info available) */

    /* Determine children (only for slots with user + space) */
    const { left, right } = getChildren(slot);
    const hasLeft = left <= galTotal && slotMap[left];
    const hasRight = right <= galTotal && slotMap[right];
    const hasChildrenData = hasLeft || hasRight;

    /* Expansion logic:
       - Depth 0 (root) → always expanded
       - Depth 1 → always expanded (levels 1-2 visible by default)
       - Depth 2+ → expandable via tap
       - If slot has no children data and no potential children, no chevron
    */
    const defaultExpanded = (depth <= 1);   /* root + level 1 */
    const isExpanded = (depth === 0) || (depth === 1 && hasChildrenData) || _bossExpanded[slot] === true;
    /* Note: even if no data, at depth ≤1 we still show empty slots below for context */

    /* Potential children display:
       - Root (depth 0) → show Level 1 (2 slots) even if empty
       - Level 1 (depth 1) → show Level 2 (4 slots) — via expansion
       - Level 2+ → expandable, show children only if data or expanded
    */
    const showChildren = isExpanded && (slot * 2) <= galTotal;

    /* Chevron: shown if slot CAN have children (within 127) AND has at least one child OR can expand */
    const canExpand = (slot * 2) <= galTotal && (slotMap[slot * 2] || slotMap[slot * 2 + 1]);
    let chevron = '';
    if (canExpand && depth >= 2) {
      chevron = `<div class="chevron ${isExpanded ? 'down' : ''}" onclick="event.stopPropagation(); bossToggleNode(${slot})">${isExpanded ? '▼' : '▶'}</div>`;
    } else if (canExpand && depth === 1) {
      chevron = `<div class="chevron down" onclick="event.stopPropagation(); bossToggleNode(${slot})">▼</div>`;
    }

    let html = `
      <div class="tree-branch">
        <div class="tree-node ${nodeClass}" ${onclick}>
          ${fillBadge}
          <div class="ball">${ballInner}</div>
          <div class="name">${escapeHtml(nameText)}</div>
          ${chevron}
        </div>
    `;

    if (showChildren) {
      const childHtml = [];
      if (depth < 6) {
        /* Recurse to render the 2 children */
        const leftHtml = renderNode(left, depth + 1, visited);
        const rightHtml = renderNode(right, depth + 1, visited);
        if (leftHtml || rightHtml) {
          const fullClass = (hasLeft && hasRight) ? 'full-children' : '';
          const singleClass = (hasLeft !== hasRight) ? 'single-child' : '';
          childHtml.push(`<div class="tree-children ${fullClass} ${singleClass}">${leftHtml}${rightHtml}</div>`);
        }
      }
      html += childHtml.join('');
    }

    html += `</div>`;
    return html;
  }

  /* Render from root */
  const visited = new Set();
  const treeHtml = renderNode(mySlot, 0, visited);

  /* Zoom controls (future-friendly) */
  const zoomBar = `
    <div class="boss-tree-zoom-bar">
      <button type="button" onclick="bossZoom(-1)">− Zoom out</button>
      <button type="button" onclick="bossZoom(1)">+ Zoom in</button>
      <button type="button" onclick="bossExpandAll()">Expand all</button>
      <button type="button" onclick="bossCollapseAll()">Collapse all</button>
    </div>
  `;

  document.getElementById('contentCard').innerHTML = `
    ${bossTierTabsHtml()}
    <div class="section-title">Boss Tree · ${escapeHtml(tierLabel(currentTier))}</div>
    <p class="small-note" style="margin-bottom:10px">Your live downline. Tap any person to see contact options. Use arrows to expand deeper levels.</p>

    ${zoomBar}

    <div class="boss-tree-scroll" id="bossTreeScroll">
      <div class="boss-tree-canvas" id="bossTreeCanvas" style="transform-origin: top center;">
        ${treeHtml}
      </div>
    </div>

    <div class="small-note" style="margin-top:16px">
      Green = 2/2 full · Blue = 1/2 needs more · Gold = you · Grey = empty · Tap arrows to expand · Scroll both directions
    </div>
  `;
}

/* ---------- Expand/collapse toggle ---------- */
function bossToggleNode(slot) {
  _bossExpanded[slot] = !_bossExpanded[slot];
  bossRenderTree();
}

/* ---------- Expand all / collapse all ---------- */
function bossExpandAll() {
  /* Expand all slots that have children */
  for (let slot = 1; slot <= 63; slot++) {
    _bossExpanded[slot] = true;
  }
  bossRenderTree();
}

function bossCollapseAll() {
  _bossExpanded = {};
  bossRenderTree();
}

/* ---------- Zoom (uses CSS transform — keeps tree readable) ---------- */
let _bossZoom = 1;
function bossZoom(delta) {
  _bossZoom = Math.min(1.4, Math.max(0.5, _bossZoom + delta * 0.1));
  const canvas = document.getElementById('bossTreeCanvas');
  if (canvas) canvas.style.transform = `scale(${_bossZoom})`;
}

/* ---------- 20.4 Open node popup ---------- */
function bossOpenNode(nid) {
  const node = _bossNodeCache[nid];
  if (!node) return;

  const isMe = !!node.is_me;
  const initial = (node.full_name || 'U').charAt(0).toUpperCase();
  const avatar = node.avatar_url
    ? `<img src="${escapeHtml(node.avatar_url)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%" />`
    : `<span>${escapeHtml(initial)}</span>`;

  let contactHtml = '';
  if (!isMe) {
    const hasContact = node.phone || node.telegram_username;
    contactHtml = `
      <div style="margin-top:14px">
        <div style="font-size:12px;color:var(--muted);margin-bottom:8px;font-weight:700;text-transform:uppercase;letter-spacing:.5px">Contact</div>
        ${node.phone ? `<button type="button" class="small" style="width:100%;margin-bottom:6px" onclick="bossContact('phone','${escapeHtml(node.phone)}')"><i data-lucide="phone" class="pw-icon"></i> Call · ${escapeHtml(node.phone)}</button>` : ''}
        ${node.phone ? `<button type="button" class="small" style="width:100%;margin-bottom:6px" onclick="bossContact('whatsapp','${escapeHtml(node.phone)}')"><i data-lucide="message-circle" class="pw-icon"></i> WhatsApp</button>` : ''}
        ${node.telegram_username ? `<button type="button" class="small" style="width:100%;margin-bottom:6px" onclick="bossContact('telegram','${escapeHtml(node.telegram_username)}')"><i data-lucide="send" class="pw-icon"></i> Telegram · @${escapeHtml(node.telegram_username)}</button>` : ''}
        ${!hasContact ? '<div class="small-note">No contact details yet.</div>' : ''}
      </div>
    `;
  }

  document.getElementById('contentCard').innerHTML = `
    <button type="button" class="small" style="margin-bottom:12px" onclick="renderBoss()">← Back to tree</button>
    <div class="stat" style="text-align:center;padding:24px 16px">
      <div class="boss-ball boss-ball-active" style="width:88px;height:88px;font-size:32px;margin:0 auto 12px">${avatar}</div>
      <div style="font-size:17px;font-weight:800;color:var(--text)">${escapeHtml(node.full_name || '—')}</div>
      <div style="font-size:12.5px;color:var(--muted);margin-top:6px">L${node.level || 1} · ${escapeHtml(tierLabel(node.tier || 'starter'))}</div>
      ${contactHtml}
    </div>
  `;
}

/* ---------- 20.5 Contact actions ---------- */
function bossContact(type, value) {
  if (type === 'phone') {
    window.location.href = 'tel:' + value;
  } else if (type === 'whatsapp') {
    const clean = value.replace(/[^0-9]/g, '');
    window.open('https://wa.me/' + clean, '_blank', 'noopener');
  } else if (type === 'telegram') {
    window.open('https://t.me/' + value.replace(/^@/, ''), '_blank', 'noopener');
  }
}

/* ---------- 20.6 Realtime subscription ---------- */
function bossStartRealtime() {
  if (_bossRealtime) return;
  try {
    _bossRealtime = supabaseClient
      .channel('boss-tree-' + currentUser.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matrix_members' }, () => {
  if (currentSection === 'boss') {
    bossLoadTree(_bossCurrentTier);
  }
})
      .subscribe();
  } catch (e) { /* ignore */ }
}

function bossStopRealtime() {
  if (_bossRealtime) {
    try { supabaseClient.removeChannel(_bossRealtime); } catch (e) {}
    _bossRealtime = null;
  }
}

/* ---------- 20.7 Home banner — Next unlock ---------- */
async function bossRenderHomeBanner() {
  /* Get all user tiers */
  const { data: tiersData } = await supabaseClient
    .rpc('get_user_tiers', { p_user_id: currentUser.id });
  const userTiers = Array.isArray(tiersData) ? tiersData : [];
  if (userTiers.length === 0) return '';

  /* Fetch milestone per tier */
  const milestones = [];
  for (const t of userTiers) {
    const { data, error } = await supabaseClient
      .rpc('get_user_next_milestone', { p_user_id: currentUser.id, p_tier: t.tier });
    if (!error && data && data.status === 'next_unlock') {
      milestones.push(data);
    }
  }

  if (milestones.length === 0) return '';

  const lines = milestones.map(m => {
    const lvl = m.level;
    const needed = m.needed;
    const reward = Number(m.reward_per_person || 0);
    const lockedAmt = Number(m.level_locked_amount || 0);
    const tLabel = tierLabel(m.tier);

    if (m.task_needed) {
      return `<li style="font-size:12.5px;color:var(--muted);margin-bottom:4px">${escapeHtml(tLabel)}: ₦${lockedAmt.toLocaleString()} locked at L${lvl} — bring 2 direct or complete tasks.</li>`;
    }
    return `<li style="font-size:12.5px;color:var(--muted);margin-bottom:4px">${escapeHtml(tLabel)}: ${needed} more ${needed === 1 ? 'person' : 'people'} → L${lvl} · ₦${(reward * needed).toLocaleString()} waiting.</li>`;
  }).join('');

  const totalLocked = milestones.reduce((s, m) => s + Number(m.total_locked || 0), 0);

  return `
    <div class="bank-box" style="border-style:solid;border-color:rgba(251,191,36,.5);background:rgba(251,191,36,.08);margin-bottom:10px">
      <strong style="color:var(--warn);font-size:13.5px"><i data-lucide="zap" class="pw-icon"></i> Your next unlocks</strong>
      <ul style="list-style:none;padding:0;margin:6px 0 0">
        ${lines}
      </ul>
      ${totalLocked > 0 ? `<div style="font-size:12px;color:var(--warn);margin-top:6px">Total locked: ₦${totalLocked.toLocaleString()}</div>` : ''}
      <button type="button" class="small" style="margin-top:8px" onclick="showSection('boss')">View Boss Tree →</button>
    </div>
  `;
}

/* ============================================================
   21. MARKETPLACE — browse all content (lessons, classes, products)
   ============================================================ */

let _mpContentType = 'all';   /* 'all' | 'lesson' | 'class' | 'product' */
let _mpItems = [];

/* ---------- 21.1 Main marketplace page ---------- */
async function renderMarketplace() {
  document.getElementById('contentCard').innerHTML = '<p class="small-note">Loading marketplace...</p>';

  const { data, error } = await supabaseClient.rpc('get_marketplace_items', { p_user_id: currentUser.id });
  if (error) {
    document.getElementById('contentCard').innerHTML = `<p class="msg error">${escapeHtml(error.message)}</p>`;
    return;
  }
  _mpItems = Array.isArray(data) ? data : [];

  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const newItems = _mpItems.filter(i => new Date(i.created_at) >= weekAgo).slice(0, 6);
  const bestSellers = _mpItems
    .filter(i => i.content_type === 'product' && Number(i.sales_count || 0) > 0)
    .sort((a, b) => Number(b.sales_count || 0) - Number(a.sales_count || 0))
    .slice(0, 6);
  const filtered = _mpContentType === 'all'
    ? _mpItems
    : _mpItems.filter(i => i.content_type === _mpContentType);

  const newWeekCount = _mpItems.filter(i => new Date(i.created_at) >= weekAgo).length;

  /* Tabs */
  const tabsHtml = `
    <div class="mp-tabs">
      <button class="mp-tab ${_mpContentType === 'all' ? 'active' : ''}" onclick="mpFilter('all')">All (${_mpItems.length})</button>
      <button class="mp-tab ${_mpContentType === 'lesson' ? 'active' : ''}" onclick="mpFilter('lesson')">Lessons</button>
      <button class="mp-tab ${_mpContentType === 'class' ? 'active' : ''}" onclick="mpFilter('class')">Classes</button>
      <button class="mp-tab ${_mpContentType === 'product' ? 'active' : ''}" onclick="mpFilter('product')">Products</button>
    </div>
  `;

  /* New this week banner */
  const banner = newWeekCount > 0
    ? `<div class="mp-banner"><i data-lucide="sparkles" class="pw-icon"></i> ${newWeekCount} new ${newWeekCount === 1 ? 'item' : 'items'} added this week</div>`
    : '';

  /* Sections */
  let html = `
    <div class="section-title" style="font-size:18px"><i data-lucide="store" class="pw-icon"></i> Marketplace</div>
    <p class="small-note" style="margin-bottom:14px">Browse lessons, classes, and products. Content is filtered by your tier.</p>

    ${banner}
    ${tabsHtml}
  `;

  if (newItems.length > 0 && _mpContentType === 'all') {
    html += `
      <div class="section-title"><i data-lucide="sparkles" class="pw-icon"></i> New This Week</div>
      <div class="mp-grid">
        ${newItems.map(i => renderMpCard(i)).join('')}
      </div>
    `;
  }

  if (bestSellers.length > 0 && _mpContentType === 'all') {
    html += `
      <div class="section-title"><i data-lucide="flame" class="pw-icon"></i> Best Sellers</div>
      <div class="mp-grid">
        ${bestSellers.map(i => renderMpCard(i)).join('')}
      </div>
    `;
  }

  html += `
    <div class="section-title"><i data-lucide="book-open" class="pw-icon"></i> ${_mpContentType === 'all' ? 'All Content' : (_mpContentType === 'lesson' ? 'Lessons' : _mpContentType === 'class' ? 'Classes' : 'Products')} (${filtered.length})</div>
  `;

  if (filtered.length === 0) {
    html += '<p class="small-note">No content in this category yet.</p>';
  } else {
    html += `
      <div class="mp-grid">
        ${filtered.map(i => renderMpCard(i)).join('')}
      </div>
    `;
  }

  html += `<div class="small-note" style="margin-top:20px">Content updates live. Locked items become available when you join the required tier.</div>`;

  document.getElementById('contentCard').innerHTML = html;
}

function mpFilter(type) {
  _mpContentType = type;
  renderMarketplace();
}

/* ---------- 21.2 Marketplace card — video vs product styles ---------- */
function renderMpCard(item) {
  const type = item.content_type || 'product';
  const isVideo = (type === 'lesson' || type === 'class');
  const typeLabel = type === 'lesson' ? 'LESSON' : type === 'class' ? 'CLASS' : 'PRODUCT';
  const typeClass = `mp-badge-${type}`;
  const canAccess = item.can_access !== false;

  /* Thumbnail source */
  let thumbUrl = null;
  if (isVideo && item.youtube_video_id) {
    thumbUrl = `https://img.youtube.com/vi/${item.youtube_video_id}/maxresdefault.jpg`;
  } else if (item.thumbnail_url) {
    thumbUrl = item.thumbnail_url;
  } else if (item.image_url) {
    thumbUrl = item.image_url;
  }

  /* Video thumb vs product thumb */
  let thumbBlock = '';
  if (isVideo) {
    thumbBlock = `
      <div class="mp-card-thumb">
        ${thumbUrl
          ? `<img src="${escapeHtml(thumbUrl)}" alt="" onerror="this.onerror=null;this.src='https://img.youtube.com/vi/${escapeHtml(item.youtube_video_id || '')}/hqdefault.jpg'" />`
          : `<div class="mp-thumb-placeholder">${type === 'lesson' ? '🎬' : '📚'}</div>`}
        ${canAccess ? '<div class="mp-video-play-overlay"></div>' : ''}
        <div class="mp-badges">
          <span class="mp-badge ${typeClass}">${typeLabel}</span>
          ${!canAccess ? '<span class="mp-badge mp-badge-lock">🔒</span>' : ''}
        </div>
      </div>
    `;
  } else {
    thumbBlock = `
      <div class="mp-card-thumb">
        ${thumbUrl
          ? `<img src="${escapeHtml(thumbUrl)}" alt="" />`
          : `<div class="mp-thumb-product"><span>📦</span><span class="mp-thumb-label">Digital / Physical</span></div>`}
        <div class="mp-badges">
          <span class="mp-badge ${typeClass}">${typeLabel}</span>
          ${!canAccess ? '<span class="mp-badge mp-badge-lock">🔒</span>' : ''}
        </div>
      </div>
    `;
  }

  /* Meta row */
  let metaBottom = '';
  if (isVideo) {
    const count = type === 'class' ? (item.youtube_series || []).length : 0;
    metaBottom = `
      <span class="mp-meta-duration">${item.duration ? escapeHtml(item.duration) : (count > 0 ? count + ' lessons' : '')}</span>
      ${!canAccess ? `<span class="mp-meta-locked">🔒 Locked</span>` : `<span class="mp-meta-free">FREE</span>`}
    `;
  } else {
    const sales = Number(item.sales_count || 0);
    metaBottom = `
      <span class="mp-meta-price">₦${Number(item.price).toLocaleString()}</span>
      ${sales > 0 ? `<span class="mp-meta-sales">🔥 ${sales} sold</span>` : (!canAccess ? `<span class="mp-meta-locked">🔒 Locked</span>` : '')}
    `;
  }

  /* Action button */
  let actionBtn = '';
  if (!canAccess) {
    actionBtn = `<button class="mp-action-btn locked" disabled>🔒 ${escapeHtml(item.access_rule)} Tier</button>`;
  } else if (isVideo) {
    actionBtn = `<button class="mp-action-btn" onclick="event.stopPropagation(); openMpDetail('${item.id}')">▶ ${type === 'class' ? 'View Lessons' : 'Watch Now'}</button>`;
  } else {
    actionBtn = `<button class="mp-action-btn" onclick="event.stopPropagation(); openMpDetail('${item.id}')">💼 Sell / View</button>`;
  }

  const desc = (item.description || '').length > 70
    ? escapeHtml(item.description).slice(0, 70) + '…'
    : escapeHtml(item.description || '');

  const cardClass = isVideo ? 'mp-card mp-card-video' : 'mp-card mp-card-product';

  return `
    <div class="${cardClass}" onclick="openMpDetail('${item.id}')">
      ${thumbBlock}
      <div class="mp-card-body">
        <div class="mp-card-title">${escapeHtml(item.title || '')}</div>
        <div class="mp-card-desc">${desc}</div>
        <div class="mp-card-meta">${metaBottom}</div>
        ${actionBtn}
      </div>
    </div>
  `;
}

/* ---------- 21.3 Video / Product detail modal ---------- */
function openMpDetail(id) {
  const item = _mpItems.find(i => i.id === id);
  if (!item) return;

  const type = item.content_type || 'product';

  if (type === 'lesson') {
    /* Open YouTube directly */
    if (item.youtube_url) window.open(item.youtube_url, '_blank', 'noopener');
    else if (item.youtube_video_id) window.open('https://www.youtube.com/watch?v=' + item.youtube_video_id, '_blank', 'noopener');
    return;
  }

  if (type === 'class') {
    showMpModal(renderClassModal(item));
    return;
  }

  /* Product — show detail view */
  showMpModal(renderProductModal(item));
}

function showMpModal(innerHtml) {
  let existing = document.getElementById('mpModalBackdrop');
  if (existing) existing.remove();

  const backdrop = document.createElement('div');
  backdrop.id = 'mpModalBackdrop';
  backdrop.className = 'mp-modal-backdrop';
  backdrop.onclick = (e) => { if (e.target === backdrop) closeMpModal(); };
  backdrop.innerHTML = `
    <div class="mp-modal">
      <button class="mp-modal-close" onclick="closeMpModal()">✕</button>
      <div class="mp-modal-body">${innerHtml}</div>
    </div>
  `;
  document.body.appendChild(backdrop);
}

function closeMpModal() {
  const m = document.getElementById('mpModalBackdrop');
  if (m) m.remove();
}

function renderClassModal(item) {
  const series = item.youtube_series || [];
  const desc = escapeHtml(item.description || '');

  return `
    <div class="mp-modal-title">${escapeHtml(item.title || '')}</div>
    <div class="mp-modal-desc">${desc}</div>

    <div style="margin-top:16px">
      <div class="mp-modal-section-title">${series.length} ${series.length === 1 ? 'Lesson' : 'Lessons'}</div>
      ${series.map((v, i) => `
        <a class="mp-lesson-row" href="https://www.youtube.com/watch?v=${escapeHtml(v.video_id)}" target="_blank" rel="noopener" style="text-decoration:none">
          <div class="mp-lesson-thumb">
            <img src="https://img.youtube.com/vi/${escapeHtml(v.video_id)}/mqdefault.jpg" alt="" />
            <div class="mp-lesson-play"><i data-lucide="play" class="pw-icon"></i></div>
          </div>
          <div class="mp-lesson-info">
            <div class="mp-lesson-title">${escapeHtml(v.title || ('Lesson ' + (i + 1)))}</div>
            ${v.duration ? `<div class="mp-lesson-dur">${escapeHtml(v.duration)}</div>` : ''}
          </div>
        </a>
      `).join('')}
    </div>
  `;
}

function renderProductModal(item) {
  const desc = escapeHtml(item.description || '');
  const price = Number(item.price || 0);
  const canAccess = item.can_access !== false;

  let previewHtml = '';
  if (item.youtube_video_id) {
    previewHtml = `<div class="mp-video-preview"><img src="https://img.youtube.com/vi/${escapeHtml(item.youtube_video_id)}/hqdefault.jpg" alt="" /></div>`;
  } else if (item.thumbnail_url) {
    previewHtml = `<div class="mp-video-preview"><img src="${escapeHtml(item.thumbnail_url)}" alt="" /></div>`;
  }

  return `
    ${previewHtml}
    <div class="mp-modal-title">${escapeHtml(item.title || '')}</div>
    <div class="mp-modal-desc">${desc}</div>
    <div class="mp-modal-price">₦${price.toLocaleString()}</div>

    ${canAccess
      ? `<button class="mp-action-btn" style="width:100%;margin-top:16px" onclick="closeMpModal(); openSalePrompt('${item.id}', '${encodeURIComponent(item.title || '').replace(/'/g, '%27')}', ${price})">Sell This Product</button>`
      : `<div class="mp-modal-locked"><i data-lucide="lock" class="pw-icon"></i> Requires ${escapeHtml(item.access_rule)} tier</div>`}
  `;
}

/* ============================================================
   17.13b Admin: Bonuses management
   ============================================================ */
async function loadAdminBonuses(el) {
  el.innerHTML = '<p class="small-note">Loading bonuses...</p>';

  const [{ data: bonuses, error: bErr }, { data: claims, error: cErr }] = await Promise.all([
    supabaseClient.from('bonuses').select('*').order('created_at', { ascending: false }),
    supabaseClient.rpc('admin_get_bonus_claims')
  ]);

  if (bErr) { el.innerHTML = `<p class="msg error">${escapeHtml(bErr.message)}</p>`; return; }

  const pendingClaims = Array.isArray(claims) ? claims.filter(c => c.status === 'pending') : [];
  const otherClaims = Array.isArray(claims) ? claims.filter(c => c.status !== 'pending').slice(0, 20) : [];

  const formHtml = `
    <div class="stat" style="margin-bottom:14px">
      <div style="font-weight:700;font-size:14px;margin-bottom:10px">Create a new bonus</div>
      <div class="field"><label>Title</label><input type="text" id="bonTitle" placeholder="e.g. Monthly Top Seller" /></div>
      <div class="field"><label>Description</label><input type="text" id="bonDesc" placeholder="Complete 5 sales to earn" /></div>
      <div class="field"><label>Amount (₦)</label><input type="number" id="bonAmount" placeholder="5000" min="1" /></div>
      <div class="field"><label>Min Points Required</label><input type="number" id="bonMinPoints" placeholder="0" min="0" value="0" /></div>
      <div class="field"><label>Min Tier (optional)</label>
        <select id="bonMinTier">
          <option value="">Any tier</option>
          <option value="starter">Starter (Bronze)</option>
          <option value="silver">Silver</option>
          <option value="gold">Gold</option>
          <option value="platinum">Platinum</option>
          <option value="diamond">Diamond</option>
          <option value="sovereign">Sovereign</option>
        </select>
      </div>
      <div class="field"><label>Deadline (optional)</label><input type="datetime-local" id="bonDeadline" /></div>
      <button type="button" class="small" style="width:100%" onclick="adminCreateBonus()">Create Bonus</button>
      <div class="msg" id="bonMsg"></div>
    </div>
  `;

  const pendingHtml = pendingClaims.length > 0 ? `
    <div class="section-title" style="font-size:14px">Pending Claims (${pendingClaims.length})</div>
    ${pendingClaims.map(c => `
      <div class="stat" style="margin-bottom:10px;border-color:rgba(251,191,36,.4)">
        <div style="display:flex;justify-content:space-between;align-items:flex-start">
          <div style="flex:1">
            <strong style="font-size:13.5px">${escapeHtml(c.user_name || '')}</strong>
            <div style="font-size:12px;color:var(--muted)">${escapeHtml(c.user_email || '')}</div>
            <div style="font-size:12.5px;color:var(--accent);margin-top:4px">${escapeHtml(c.bonus_title || '')} · ₦${Number(c.bonus_amount || 0).toLocaleString()}</div>
            <div style="font-size:11px;color:var(--muted);margin-top:4px">${new Date(c.claimed_at).toLocaleString()}</div>
          </div>
        </div>
        <div style="display:flex;gap:8px;margin-top:8px">
          <button type="button" class="small" style="flex:1" onclick="adminApproveBonusClaim('${c.id}')">✓ Approve</button>
          <button type="button" class="small danger" style="flex:1" onclick="adminRejectBonusClaim('${c.id}')">✗ Reject</button>
        </div>
      </div>
    `).join('')}
  ` : '<div class="small-note" style="margin-bottom:12px">No pending bonus claims.</div>';

  const activeHtml = (bonuses && bonuses.length > 0)
    ? bonuses.map(b => `
      <div class="stat" style="margin-bottom:8px">
        <div style="display:flex;justify-content:space-between;align-items:flex-start">
          <div style="flex:1">
            <strong style="font-size:13.5px">${escapeHtml(b.title)} ${b.is_active ? '' : '<span class="pill rejected" style="font-size:10px">Inactive</span>'}</strong>
            <div style="font-size:11.5px;color:var(--muted);margin-top:3px">${escapeHtml(b.description || '')}</div>
            <div style="font-size:11.5px;color:var(--muted);margin-top:3px">
              Min pts: ${b.min_points} · Tier: ${b.min_tier ? escapeHtml(tierLabel(b.min_tier)) : 'any'}${b.deadline ? ' · Deadline: ' + new Date(b.deadline).toLocaleString() : ''}
            </div>
          </div>
          <div style="font-size:16px;font-weight:800;color:var(--accent);white-space:nowrap;margin-left:8px">₦${Number(b.amount).toLocaleString()}</div>
        </div>
        <div style="display:flex;gap:6px;margin-top:8px">
          <button type="button" class="small" style="flex:1" onclick="adminToggleBonus('${b.id}', ${b.is_active})">${b.is_active ? 'Deactivate' : 'Activate'}</button>
          <button type="button" class="small danger" style="flex:1" onclick="adminDeleteBonus('${b.id}')">Delete</button>
        </div>
      </div>
    `).join('')
    : '<div class="small-note">No bonuses created yet.</div>';

  el.innerHTML = `
    ${formHtml}
    ${pendingHtml}
    <div class="section-title" style="font-size:14px">All Bonuses (${(bonuses || []).length})</div>
    ${activeHtml}
  `;
}

async function adminCreateBonus() {
  if (!currentProfile || currentProfile.role !== 'admin') return;

  const title = document.getElementById('bonTitle').value.trim();
  const description = document.getElementById('bonDesc').value.trim();
  const amount = Number(document.getElementById('bonAmount').value);
  const min_points = Number(document.getElementById('bonMinPoints').value || 0);
  const min_tier = document.getElementById('bonMinTier').value || null;
  const deadlineRaw = document.getElementById('bonDeadline').value;
  const deadline = deadlineRaw ? new Date(deadlineRaw).toISOString() : null;

  if (!title || !amount || amount <= 0) {
    setMsg('bonMsg', 'Title and amount are required.', 'error'); return;
  }

  setMsg('bonMsg', 'Creating...', '');

  const { error } = await supabaseClient.from('bonuses').insert({
    title, description, amount, min_points, min_tier, deadline,
    is_active: true, created_by: currentUser.id
  });

  if (error) { setMsg('bonMsg', error.message, 'error'); return; }
  setMsg('bonMsg', 'Bonus created ✓', 'success');
  setTimeout(() => loadAdminBonuses(document.getElementById('adminPanel')), 900);
}

async function adminToggleBonus(id, isActive) {
  const { error } = await supabaseClient.from('bonuses').update({ is_active: !isActive }).eq('id', id);
  if (error) { alert('Error: ' + error.message); return; }
  loadAdminBonuses(document.getElementById('adminPanel'));
}

async function adminDeleteBonus(id) {
  if (!confirm('Delete this bonus? This cannot be undone.')) return;
  const { error } = await supabaseClient.from('bonuses').delete().eq('id', id);
  if (error) { alert('Error: ' + error.message); return; }
  loadAdminBonuses(document.getElementById('adminPanel'));
}

async function adminApproveBonusClaim(claimId) {
  const { data, error } = await supabaseClient.rpc('approve_bonus_claim', {
    p_claim_id: claimId,
    p_admin_id: currentUser.id
  });
  if (error) { alert('Error: ' + error.message); return; }
  alert('Approved: ' + JSON.stringify(data));
  loadAdminBonuses(document.getElementById('adminPanel'));
  loadAdminStats();
}

async function adminRejectBonusClaim(claimId) {
  const note = prompt('Reason (optional):') || '';
  const { error } = await supabaseClient.rpc('reject_bonus_claim', {
    p_claim_id: claimId,
    p_admin_id: currentUser.id,
    p_note: note
  });
  if (error) { alert('Error: ' + error.message); return; }
  alert('Rejected.');
  loadAdminBonuses(document.getElementById('adminPanel'));
}

/* ============================================================
   17.20 Admin: Demo simulator tools
   ============================================================ */

async function loadAdminDemo(el) {
  el.innerHTML = '<p class="small-note">Loading demo status...</p>';
  const { data: status, error } = await supabaseClient.rpc('demo_status');
  if (error) {
    el.innerHTML = `<p class="msg error">${escapeHtml(error.message)}</p>`;
    return;
  }
  const s = status || {};
  const hasDemo = (s.users || 0) + (s.payments || 0) + (s.sales || 0) + (s.withdrawals || 0) > 0;
  el.innerHTML = `
    <div class="stat" style="margin-bottom:14px">
      <div style="font-weight:700;font-size:14px;margin-bottom:10px">🎮 Demo Simulator</div>
      <p class="small-note" style="margin-bottom:12px">Create fake users, sales, and withdrawals to test the platform. Everything is flagged as demo — clear with one click.</p>
      ${hasDemo ? `
        <div class="bank-box" style="border-style:solid;border-color:rgba(251,191,36,.5);background:rgba(251,191,36,.08);margin-bottom:12px">
          <strong style="color:var(--warn);font-size:13px">⚠️ Demo data present</strong>
          <div style="font-size:12px;color:var(--muted);margin-top:4px">Users: ${s.users || 0} · Payments: ${s.payments || 0} · Sales: ${s.sales || 0} · Withdrawals: ${s.withdrawals || 0}</div>
        </div>
      ` : '<div class="small-note" style="margin-bottom:10px">No demo data currently. Clean slate ✓</div>'}
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:10px">
        <button type="button" class="small" onclick="adminDemoCreateUsers(1)">+ 1 user</button>
        <button type="button" class="small" onclick="adminDemoCreateUsers(5)">+ 5 users</button>
        <button type="button" class="small" onclick="adminDemoCreateUsers(10)">+ 10 users</button>
        <button type="button" class="small" onclick="adminDemoCreateUsers(20)">+ 20 users</button>
        <button type="button" class="small" onclick="adminDemoCreateSale()">+ Demo sale</button>
        <button type="button" class="small" onclick="adminDemoCreateWithdrawal()">+ Demo withdrawal</button>
        <button type="button" class="small danger" style="grid-column:1/-1" onclick="adminDemoClearAll()">🗑️ Clear ALL demo</button>
      </div>
      <div class="msg" id="demoMsg"></div>
    </div>
    <div class="stat" style="margin-bottom:14px">
      <div style="font-weight:700;font-size:13px;margin-bottom:8px">How it works</div>
      <div style="font-size:12.5px;color:var(--muted);line-height:1.6">
        • <b>Demo users</b> — created with random names, marked demo, auto-approved (skip payment upload), placed in your Galaxy with you as referrer<br>
        • <b>Overrides flow normally</b> — you'll see earnings appear in your wallet, level buckets fill, notifications fire<br>
        • <b>Demo sale</b> — creates a fake sale of your first active product — commission goes to your wallet + 20 points<br>
        • <b>Demo withdrawal</b> — creates a pending withdrawal request from your wallet<br>
        • <b>Clear all demo</b> — deletes all demo-flagged records — safe<br>
        • Demo data <b>counts in admin stats</b> — so dashboard shows realistic numbers during test
      </div>
    </div>
    <div class="stat">
      <div style="font-weight:700;font-size:13px;margin-bottom:8px">After clearing demo — what happens</div>
      <div style="font-size:12.5px;color:var(--muted);line-height:1.6">
        • All demo users/payments/sales/withdrawals/notifications/ledger entries removed<br>
        • Galaxies created by demo users removed (if empty after clear)<br>
        • Your admin wallet recomputed from remaining real ledger entries<br>
        • Stats return to real-world values only
      </div>
    </div>
  `;
}

async function adminDemoCreateUsers(count) {
  if (!currentProfile || currentProfile.role !== 'admin') return;
  const noun = count === 1 ? 'user' : 'users';
  if (!confirm(`Create ${count} demo ${noun} in your Starter Galaxy? They will appear in your Boss Tree and earnings will flow to you.`)) return;
  setMsg('demoMsg', `Creating ${count} demo users...`, '');
  const adminCode = currentProfile.referral_code || 'PWA-000001';
  const { data, error } = await supabaseClient.rpc('demo_create_users', {
    p_count: count,
    p_referral_code: adminCode
  });
  if (error) {
    setMsg('demoMsg', 'Error: ' + error.message, 'error');
    return;
  }
  const noun2 = data.count === 1 ? 'user' : 'users';
  setMsg('demoMsg', `Created ${data.count} demo ${noun2} ✓`, 'success');
  setTimeout(() => loadAdminDemo(document.getElementById('adminPanel')), 1500);
}

async function adminDemoCreateSale() {
  if (!currentProfile || currentProfile.role !== 'admin') return;
  if (!confirm('Create a demo sale from your first active product?')) return;
  setMsg('demoMsg', 'Creating demo sale...', '');
  const { data, error } = await supabaseClient.rpc('demo_create_sale');
  if (error) {
    setMsg('demoMsg', 'Error: ' + error.message, 'error');
    return;
  }
  if (data.status === 'no_product') {
    setMsg('demoMsg', 'No active products. Add a product first.', 'error');
    return;
  }
  setMsg('demoMsg', `Demo sale recorded — ₦${Number(data.amount).toLocaleString()} (you earned ₦${Number(data.seller_share).toLocaleString()})`, 'success');
  setTimeout(() => loadAdminDemo(document.getElementById('adminPanel')), 1500);
}

async function adminDemoCreateWithdrawal() {
  if (!currentProfile || currentProfile.role !== 'admin') return;
  const amtStr = prompt('Demo withdrawal amount (₦):', '5000');
  if (!amtStr) return;
  const amt = Number(amtStr);
  if (!amt || amt < 1000) {
    alert('Minimum withdrawal is ₦1,000.');
    return;
  }
  setMsg('demoMsg', 'Creating demo withdrawal...', '');
  const { data, error } = await supabaseClient.rpc('demo_create_withdrawal', { p_amount: amt });
  if (error) { setMsg('demoMsg', 'Error: ' + error.message, 'error'); return; }
  if (data.status === 'insufficient_balance') {
    setMsg('demoMsg', `Insufficient balance (₦${Number(data.balance).toLocaleString()})`, 'error');
    return;
  }
  setMsg('demoMsg', `Demo withdrawal of ₦${Number(amt).toLocaleString()} created (pending). Review in Withdrawals tab.`, 'success');
  setTimeout(() => loadAdminDemo(document.getElementById('adminPanel')), 1500);
}

async function adminDemoClearAll() {
  if (!currentProfile || currentProfile.role !== 'admin') return;
  if (!confirm('⚠️ This will delete ALL demo data. Real users, real payments, real products are NOT affected.\n\nProceed?')) return;
  setMsg('demoMsg', 'Clearing demo data...', '');
  const { data, error } = await supabaseClient.rpc('demo_clear_all');
  if (error) { setMsg('demoMsg', 'Error: ' + error.message, 'error'); return; }
  const d = data && data.deleted ? data.deleted : {};
  const summary = Object.keys(d).filter(k => d[k] > 0).map(k => `${k}: ${d[k]}`).join(' · ');
  setMsg('demoMsg', 'Cleared ✓ ' + summary, 'success');
  setTimeout(() => {
    loadAdminDemo(document.getElementById('adminPanel'));
    loadAdminStats();
  }, 1800);
}

/* ============================================================
   18. REFERRAL URL CAPTURE + BOOT
   ============================================================ */
(function() {
  const params = new URLSearchParams(location.search);
  const ref = params.get('ref');
  if (ref) {
    const norm = normalizeRef(ref);
    const el = document.getElementById('signupRef');
    if (el) el.value = norm;
  }
})();

boot();

/* ============================================================
   END PRINCEWORDHUB — APP JS
   ============================================================ */