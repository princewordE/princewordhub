/* ============================================================
   PRINCEWORDHUB — APP JS
   ============================================================ */


/* ============================================================
   1. SUPABASE CONFIG + GLOBALS
   ============================================================ */
const SUPABASE_URL = "https://eapqhsewqefusmefezvb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_r579OoDM_3o29UumPSoihw_JEo3niob";
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/* Tier display metadata */
const TIER_LABELS = { starter: 'Starter (Bronze)', silver: 'Silver', gold: 'Gold' };
const TIER_CEILINGS = { starter: 160000, silver: 240000, gold: 400000 };

/* Runtime state */
let currentUser = null;
let currentProfile = null;
let currentSection = 'home';
let legalTab = 'how';
let upgradeProofFile = null;
let pendingUpgradeTier = null;
let pendingUpgradeAmount = null;
let adminSubTab = 'payments';
let selectedProofFile = null;


/* ============================================================
   2. HELPERS
   ============================================================ */

/* ---------- 2.1 Tab switching (login / signup) ---------- */
function showTab(which) {
  const isLogin = which === 'login';
  document.getElementById('loginForm').classList.toggle('hidden', !isLogin);
  document.getElementById('signupForm').classList.toggle('hidden', isLogin);
  document.getElementById('tabLogin').classList.toggle('active', isLogin);
  document.getElementById('tabSignup').classList.toggle('active', !isLogin);
}

/* ---------- 2.2 Generic message setter ---------- */
function setMsg(id, text, type) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.className = 'msg ' + (type || '');
}

/* ---------- 2.3 Tier helpers ---------- */
function tierLabel(t) {
  return TIER_LABELS[t] || t || 'Starter (Bronze)';
}
function tierClass(t) {
  const tier = Object.prototype.hasOwnProperty.call(TIER_LABELS, t) ? t : 'starter';
  return 'tier-badge tier-' + tier;
}
function tierCeiling(t) {
  return TIER_CEILINGS[t] || TIER_CEILINGS.starter;
}

/* ---------- 2.4 Referral code normalization ---------- */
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

/* ---------- 2.5 Safe HTML escape ---------- */
function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}


/* ============================================================
   3. AUTH (signup / login / logout / boot)
   ============================================================ */

/* ---------- 3.1 Sign Up ---------- */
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

/* ---------- 3.2 Login ---------- */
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
/* ---------- 3.3 Logout ---------- */
/* ---------- 3.3 Logout ---------- */
async function doLogout() {
  await supabaseClient.auth.signOut();
  currentUser = null;
  currentProfile = null;

  /* Hide everything app-related */
  document.getElementById('appScreen').classList.add('hidden');
  document.getElementById('bottomNav').classList.add('hidden');
  document.getElementById('menuBackdrop').classList.remove('active');
  document.getElementById('menuToggle').classList.remove('hidden');
  document.getElementById('menuToggle').setAttribute('aria-expanded', 'false');

  /* Back to landing */
  document.getElementById('authScreen').classList.add('hidden');
  document.getElementById('landingScreen').classList.remove('hidden');
  if (typeof renderLanding === 'function') {
    renderLanding();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------- 3.4 Boot (check existing session) ---------- */
/* ---------- 3.4 Boot — strict single source of truth ---------- */
/* ---------- 3.4 Boot — strict single source of truth ---------- */
/* ---------- 3.4 Boot — strict single source of truth ---------- */
async function boot() {
  const { data } = await supabaseClient.auth.getUser();

  /* Always start with all three hidden — then show exactly ONE */
  document.getElementById('landingScreen').classList.add('hidden');
  document.getElementById('authScreen').classList.add('hidden');
  document.getElementById('appScreen').classList.add('hidden');

  if (data && data.user) {
    /* Logged in → show the app */
    loadApp(data.user);
  } else {
    /* Logged out → show the landing page */
    document.getElementById('landingScreen').classList.remove('hidden');
    if (typeof renderLanding === 'function') {
      renderLanding();
    }
  }
}
/* ============================================================
   4. APP BOOTSTRAP (after login)
   ============================================================ */

/* ---------- 4.1 Load app for a logged-in user ---------- */
async function loadApp(user) {
  currentUser = user;

  /* Strict separation — hide the other two worlds */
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

  /* Show Admin Dashboard nav item only for admins */
  const adminNav = document.getElementById('adminNavItem');
  if (adminNav) adminNav.classList.toggle('hidden', profile.role !== 'admin');

  /* Route by status */
  if (profile.status === 'pending') {
    document.getElementById('bottomNav').classList.add('hidden');
    document.getElementById('menuBackdrop').classList.remove('active');
    document.getElementById('menuToggle').classList.add('hidden');
    await renderPaymentPage(profile);
  } else if (profile.status === 'active') {
    document.getElementById('menuToggle').classList.remove('hidden');
    document.getElementById('bottomNav').classList.add('hidden');
    showSection('home');
  } else {
    document.getElementById('contentCard').innerHTML =
      `<p class="msg error">Account status: ${profile.status}</p>`;
  }

  loadNotificationCount();
}

/* ---------- 4.2 Refresh profile from DB ---------- */
async function refreshProfile() {
  const { data } = await supabaseClient.from('users').select('*').eq('id', currentUser.id).single();
  if (data) currentProfile = data;
  return currentProfile;
}


/* ============================================================
   5. PAYMENT PAGE (pending users)
   ============================================================ */

/* ---------- 5.1 Render registration payment page ---------- */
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
        📎 Tap to select screenshot / receipt
        <input type="file" id="proofInput" accept="image/*" onchange="onProofSelected()" />
      </label>
      <div class="msg" id="payMsg"></div>
      <button onclick="submitPayment('${profile.id}', ${amount})">Submit Payment Proof</button>
    `;
  }

  document.getElementById('contentCard').innerHTML = html;
}

/* ---------- 5.2 Copy account number ---------- */
function copyAcct() {
  const el = document.getElementById('acctNo');
  if (el) navigator.clipboard?.writeText(el.textContent.trim());
}

/* ---------- 5.3 Proof file selected ---------- */
function onProofSelected() {
  const f = document.getElementById('proofInput').files[0];
  if (!f) return;
  selectedProofFile = f;
  document.getElementById('uploadBox').innerHTML =
    `✅ Selected: <b>${f.name}</b> <span style="color:#22d3a7">(tap to change)</span>
     <input type="file" id="proofInput" accept="image/*" onchange="onProofSelected()" />`;
}

/* ---------- 5.4 Upload proof + insert payment ---------- */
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

/* ---------- 6.1 Toggle the slide-in drawer ---------- */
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

/* ---------- 6.2 Central section router ---------- */
function showSection(sec) {
  currentSection = sec;

  document.querySelectorAll('.nav-item').forEach(n =>
    n.classList.toggle('active', n.dataset.sec === sec)
  );

  /* Close drawer */
  document.getElementById('bottomNav').classList.add('hidden');
  document.getElementById('menuBackdrop').classList.remove('active');
  document.getElementById('menuToggle').setAttribute('aria-expanded', 'false');

  /* Route */
  if (sec === 'home') renderHome();
  else if (sec === 'team') renderTeam();
  else if (sec === 'rushhour') renderRushHour();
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

  /* Check fresh Rush Hour notification */
  const { data: rhNotif, error: rhNotifError } = await supabaseClient
    .from('notifications')
    .select('*')
    .eq('user_id', currentUser.id)
    .eq('notification_type', 'rush_hour_ready')
    .eq('is_read', false)
    .order('created_at', { ascending: false })
    .limit(1);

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

  document.getElementById('contentCard').innerHTML = `
    ${rushHourBanner}
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
      <div style="font-weight:700;font-size:16px">Welcome, ${profile.full_name || 'Member'}</div>
      <span class="status-pill status-active">Active</span>
    </div>

    <div class="dash-grid">
      <div class="stat"><span>Wallet</span><strong>₦${Number(profile.wallet_balance || 0).toLocaleString()}</strong></div>
      <div class="stat"><span>Level</span><strong>L${profile.level || 1}</strong></div>
      <div class="stat"><span>Points</span><strong>${profile.points || 0}</strong></div>
      <div class="stat"><span>Direct Team</span><strong>${teamCount || 0}</strong></div>
    </div>

    <div class="section-title">Your ID & Referral Link</div>
    <div class="bank-box" style="border-style:solid">
      <span>Your ID / Referral Code</span><strong>${profile.referral_code}</strong>
    </div>
    <div class="ref-link" id="refLink">${referralLink}</div>
    <button class="copy-btn" style="width:100%;margin-top:8px;padding:10px" onclick="copyRef()">Copy Referral Link</button>

    <div class="section-title">Your Plan</div>
    <div class="bank-box" style="border-style:solid;display:flex;justify-content:space-between;align-items:center">
      <div>
        <span class="${tierClass(profile.tier)}">${tierLabel(profile.tier)}</span>
        <div style="font-size:12.5px;color:var(--muted);margin-top:6px">
          Cycle ceiling: ₦${Number(tierCeiling(profile.tier)).toLocaleString()}
        </div>
      </div>
      <button class="copy-btn" style="padding:8px 12px" onclick="showSection('upgrade')">Upgrade</button>
    </div>
  `;
}

/* Copy referral link */
function copyRef() {
  const el = document.getElementById('refLink');
  if (el) navigator.clipboard?.writeText(el.textContent.trim());
}


/* ============================================================
   8. MEMBER: TEAM (tree view)
   ============================================================ */
async function renderTeam() {
  document.getElementById('contentCard').innerHTML = '<p class="small-note">Loading team...</p>';

  const { data, error } = await supabaseClient
    .from('users')
    .select('id, full_name, email, referral_code, referred_by, level, status, created_at')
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

  /* Recursive downline count (safe against loops) */
  function countDownline(userId, ancestors = new Set()) {
    if (ancestors.has(userId)) return 0;
    const nextAncestors = new Set(ancestors);
    nextAncestors.add(userId);
    return (childrenMap[userId] || []).reduce(
      (count, child) => count + 1 + countDownline(child.id, nextAncestors), 0
    );
  }

  /* Recursive tree render */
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


/*
 ============================================================
   9. MEMBER: PRODUCTS (admin add-form + member sell)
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

  /* Admin: add-product form */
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
  <label>Delivery — either upload a file OR paste a link</label>
  <input type="file" id="pFile" accept="*/*" onchange="onProductFileSelected()" />
  <div class="small-note" id="pFileName"></div>
  <input type="text" id="pUrl" placeholder="…or paste a link (Google Drive, YouTube, etc.)" style="margin-top:6px" />
</div>
<button type="button" onclick="adminAddProduct()">Add Product</button>
      <div class="msg" id="pMsg"></div>
      <div class="section-title">Existing Products (${products.length})</div>
    `;
  } else {
    html += `<div class="section-title">Available Products (${products.length})</div>`;
  }

  /* Product list */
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

/* ---------- 9.1 Admin: add product ---------- */
/* ---------- 9.1a Handle product file selection ---------- */
let productFileToUpload = null;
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


async function adminAddProduct() {
  if (!currentProfile || currentProfile.role !== 'admin') {
    setMsg('pMsg', 'Admin access only.', 'error'); return;
  }

  const title = document.getElementById('pTitle').value.trim();
  const desc = document.getElementById('pDesc').value.trim();
  const price = Number(document.getElementById('pPrice').value);
  const seller = Number(document.getElementById('pSeller').value);
  const platform = Number(document.getElementById('pPlatform').value);
  const access = document.getElementById('pAccess').value;
  const urlInput = document.getElementById('pUrl').value.trim();

  if (!title || !price) { setMsg('pMsg', 'Title and price are required.', 'error'); return; }
  if (!seller || !platform || seller + platform !== 100) {
    setMsg('pMsg', 'Seller % + Platform % must equal 100.', 'error'); return;
  }
  if (!productFileToUpload && !urlInput) {
    setMsg('pMsg', 'Provide a file to upload OR paste a delivery link.', 'error'); return;
  }

  setMsg('pMsg', 'Saving...', '');

  /* If admin uploaded a file, push it to product-files bucket first */
  let fileUrl = urlInput || null;
  if (productFileToUpload) {
    const safeName = productFileToUpload.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${Date.now()}-${safeName}`;
    const { error: upErr } = await supabaseClient.storage
      .from('product-files').upload(path, productFileToUpload, { upsert: false });
    if (upErr) { setMsg('pMsg', 'Upload failed: ' + upErr.message, 'error'); return; }
    const { data: publicUrl } = supabaseClient.storage.from('product-files').getPublicUrl(path);
    fileUrl = publicUrl.publicUrl;
  }

  const { error } = await supabaseClient.from('products').insert({
    title, description: desc, price,
    seller_percent: seller, platform_percent: platform,
    access_rule: access, is_active: true,
    file_url: fileUrl,
    created_by: currentUser.id
  });

  if (error) { setMsg('pMsg', error.message, 'error'); return; }

  setMsg('pMsg', 'Product added successfully!', 'success');
  productFileToUpload = null;
  setTimeout(renderProducts, 900);
}

/* ---------- 9.2 Admin: toggle product active ---------- */
async function adminToggleProduct(id, currentlyActive) {
  if (!currentProfile || currentProfile.role !== 'admin') { alert('Admin access only.'); return; }
  const { error } = await supabaseClient
    .from('products').update({ is_active: !currentlyActive }).eq('id', id);
  if (error) { alert('Error: ' + error.message); return; }
  await renderProducts();
}

/* ---------- 9.3 Admin: delete product ---------- */
async function adminDeleteProduct(id) {
  if (!currentProfile || currentProfile.role !== 'admin') { alert('Admin access only.'); return; }
  if (!confirm('Delete this product? This cannot be undone.')) return;
  const { error } = await supabaseClient.from('products').delete().eq('id', id);
  if (error) { alert('Error: ' + error.message); return; }
  await renderProducts();
}

/* ---------- 9.4 Member: sell a product ---------- */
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

  /* Build the buyer delivery link */
  const saleId = data && data.sale_id;
  const deliveryLink = saleId
    ? `${location.origin}/deliver.html?sale=${saleId}`
    : null;

  if (deliveryLink) {
    const msg =
      `Sale recorded ✅\n\n` +
      `Seller earns: ₦${Number(data.seller_share || 0).toLocaleString()}\n` +
      `Platform share: ₦${Number(data.platform_share || 0).toLocaleString()}\n\n` +
      `Send this link to the buyer so they can access the product:\n\n` +
      `${deliveryLink}`;
    prompt('Copy and send this link to the buyer:', deliveryLink);
  } else {
    alert('Sale recorded! ' + JSON.stringify(data));
  }

  renderProducts();
  loadNotificationCount();
}

/* ============================================================
   10. MEMBER: WITHDRAW
   ============================================================ */

/* ---------- 10.0 Render withdraw page ---------- */
async function renderWithdraw() {
  const profile = await refreshProfile();

  /* Load fee + min */
  const { data: settingsRows } = await supabaseClient
    .from('settings').select('key,value').in('key', ['withdrawal_fee', 'min_withdrawal']);
  const map = {};
  (settingsRows || []).forEach(r => map[r.key] = r.value);
  const fee = Number(map.withdrawal_fee || 50);
  const min = Number(map.min_withdrawal || 1000);

  /* Load withdrawal history */
  const { data: history } = await supabaseClient
    .from('withdrawals').select('*').eq('user_id', profile.id)
    .order('created_at', { ascending: false }).limit(20);

  /* Prefill bank details from saved profile */
  const savedBank = profile.bank_name || '';
  const savedAcct = profile.account_number || '';
  const savedName = profile.account_name || '';

  document.getElementById('contentCard').innerHTML = `
    <div class="section-title">Request Withdrawal</div>

    <!-- Wallet + fee summary -->
    <div class="dash-grid">
      <div class="stat"><span>Wallet Balance</span><strong>₦${Number(profile.wallet_balance || 0).toLocaleString()}</strong></div>
      <div class="stat"><span>Fee</span><strong>₦${fee}</strong></div>
    </div>
    <p class="small-note">Minimum withdrawal: ₦${min}. A flat ₦${fee} fee is deducted. Net payout = amount − ₦${fee}.</p>

    <!-- Amount -->
    <div class="field">
      <label>Amount (₦)</label>
      <input type="number" id="wAmount" placeholder="${min}" min="${min}" oninput="updateWithdrawPreview(${fee})" />
    </div>
    <div class="small-note" id="wPreview"></div>

    <!-- Bank details (prefilled from profile if saved) -->
    <div class="section-title" style="margin-top:14px">Bank Details</div>
    <div class="field"><label>Bank Name</label><input type="text" id="wBank" value="${escapeHtml(savedBank)}" placeholder="e.g. First Bank" /></div>
    <div class="field"><label>Account Number</label><input type="text" id="wAcct" value="${escapeHtml(savedAcct)}" placeholder="0123456789" /></div>
    <div class="field"><label>Account Name</label><input type="text" id="wName" value="${escapeHtml(savedName)}" placeholder="Your name" /></div>

    <button onclick="submitWithdrawal()">Request Withdrawal</button>
    <div class="msg" id="wMsg"></div>

    <!-- Withdrawal history -->
    <div class="section-title">Withdrawal History</div>
    ${(!history || history.length === 0) ? '<p class="small-note">No withdrawals yet.</p>' : history.map(w => {
      const proofHtml = w.status === 'paid' && w.payment_proof
        ? `<button class="small" style="margin-top:6px" data-proof="${escapeHtml(w.payment_proof)}">📄 View Payment Proof</button>`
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

  /* Wire "view proof" buttons after render */
  document.querySelectorAll('[data-proof]').forEach(btn => {
    btn.addEventListener('click', () => openProof(btn.dataset.proof));
  });
}

/* ---------- 10.0.1 Live net payout preview ---------- */
function updateWithdrawPreview(fee) {
  const el = document.getElementById('wPreview');
  const amount = Number(document.getElementById('wAmount').value || 0);
  if (!el) return;
  if (!amount) { el.textContent = ''; return; }
  const net = amount - fee;
  el.textContent = `You will receive ₦${net > 0 ? net.toLocaleString() : 0} after ₦${fee} fee.`;
}

/* ---------- 10.1 Submit withdrawal request ---------- */
async function submitWithdrawal() {
  const amount = Number(document.getElementById('wAmount').value);
  const bank = document.getElementById('wBank').value.trim();
  const acct = document.getElementById('wAcct').value.trim();
  const name = document.getElementById('wName').value.trim();

  if (!amount || !bank || !acct || !name) {
    setMsg('wMsg', 'Fill all fields.', 'error'); return;
  }

  /* Confirmation step */
  const fee = 50; // matches default; the real fee is computed by the RPC anyway
  if (!confirm(`Withdraw ₦${amount.toLocaleString()}?\n\nNet payout: ₦${(amount - fee).toLocaleString()} after fee.`)) {
    return;
  }

  setMsg('wMsg', 'Submitting...', '');

  /* Save bank details to profile so next time it's prefilled */
  const { error: saveErr } = await supabaseClient
    .from('users')
    .update({ bank_name: bank, account_number: acct, account_name: name })
    .eq('id', currentUser.id);
  if (saveErr) {
    setMsg('wMsg', 'Could not save bank details: ' + saveErr.message, 'error');
    return;
  }

  /* Call the RPC */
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
   11. MEMBER: HISTORY (wallet ledger)
   ============================================================ */
async function renderHistory() {
  const { data, error } = await supabaseClient
    .from('wallet_ledger').select('*').eq('user_id', currentUser.id)
    .order('created_at', { ascending: false }).limit(50);

  if (error) { document.getElementById('contentCard').innerHTML = `<p class="msg error">${error.message}</p>`; return; }
  if (!data || data.length === 0) {
    document.getElementById('contentCard').innerHTML = `<div class="section-title">Wallet History</div>
      <p class="small-note">No transactions yet.</p>`;
    return;
  }

  document.getElementById('contentCard').innerHTML = `
    <div class="section-title">Wallet History</div>
    ${data.map(e => `
      <div class="stat" style="margin-bottom:8px">
        <div style="display:flex;justify-content:space-between">
          <div>
            <strong style="font-size:13px">${e.entry_type}</strong>
            <div style="font-size:11.5px;color:var(--muted)">${new Date(e.created_at).toLocaleString()}</div>
            <div style="font-size:11.5px;color:var(--muted)">${e.description || ''}</div>
          </div>
          <strong style="color:${e.amount >= 0 ? 'var(--accent)' : 'var(--danger)'}">
            ${e.amount >= 0 ? '+' : ''}₦${Number(e.amount).toLocaleString()}
          </strong>
        </div>
      </div>
    `).join('')}
  `;
}


/* ============================================================
   12. MEMBER: RUSH HOUR
   ============================================================ */
async function renderRushHour() {
  document.getElementById('contentCard').innerHTML = '<p class="small-note">Loading Rush Hour...</p>';

  const { data, error } = await supabaseClient
    .from('rush_hour_log').select('*').eq('user_id', currentUser.id)
    .order('created_at', { ascending: false }).limit(30);

  if (error) {
    document.getElementById('contentCard').innerHTML = `<p class="msg error">${escapeHtml(error.message)}</p>`;
    return;
  }
  const logs = data || [];

  /* Current Galaxy info */
  const { data: members, error: memberError } = await supabaseClient
    .from('matrix_members').select('galaxy_id, slot_number, depth_level')
    .eq('user_id', currentUser.id).limit(1);

  if (memberError) {
    document.getElementById('contentCard').innerHTML = `<p class="msg error">${escapeHtml(memberError.message)}</p>`;
    return;
  }
  const memberRow = members && members[0];

  let galaxyInfo = '<p class="small-note">You are not placed in a Galaxy yet.</p>';
  if (memberRow) {
    const { data: galaxy, error: galaxyError } = await supabaseClient
      .from('galaxies').select('*').eq('id', memberRow.galaxy_id).single();

    if (galaxyError) {
      galaxyInfo = `<p class="msg error">${escapeHtml(galaxyError.message)}</p>`;
    } else if (galaxy) {
      const totalSlots = Number(galaxy.total_slots) || 0;
      const filledSlots = Number(galaxy.filled_slots) || 0;
      const pct = totalSlots > 0
        ? Math.min(100, Math.max(0, Math.round((filledSlots / totalSlots) * 100)))
        : 0;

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

  /* Admin-only: simulate button */
  const adminTest = currentProfile && currentProfile.role === 'admin'
    ? '<button class="small" style="margin-top:10px;width:100%" onclick="adminSimulateRushHour()">🧪 Admin: Simulate Galaxy Complete</button>'
    : '';

  document.getElementById('contentCard').innerHTML = `
    <div class="section-title">⚡ Rush Hour</div>
    <p class="small-note">When your Galaxy fills all 127 slots, your cycle completes automatically — cycle reward is credited, the re-entry fee is debited, and you are re-seated as root of a new Galaxy (Cycle +1).</p>

    <div class="section-title">Current Galaxy</div>
    ${galaxyInfo}

    ${adminTest}

    <div class="section-title">Cycle History (${logs.length})</div>
    ${logs.length === 0 ? '<p class="small-note">No completed cycles yet.</p>' : logs.map(log => `
      <div class="stat" style="margin-bottom:8px">
        <div style="display:flex;justify-content:space-between">
          <div>
            <strong style="font-size:13.5px">${escapeHtml(log.action)} · Cycle ${escapeHtml(log.cycle_number)}</strong>
            <div style="font-size:11.5px;color:var(--muted)">${new Date(log.created_at).toLocaleString()}</div>
            <div style="font-size:11.5px;color:var(--muted)">${escapeHtml(log.notes)}</div>
          </div>
          <div style="text-align:right">
            <div style="font-size:12px;color:var(--accent)">+₦${Number(log.cycle_reward || 0).toLocaleString()}</div>
            <div style="font-size:11.5px;color:var(--danger)">−₦${Number(log.wallet_debit || 0).toLocaleString()}</div>
          </div>
        </div>
      </div>
    `).join('')}
  `;
}

/* ---------- 12.1 Admin: simulate galaxy complete ---------- */
async function adminSimulateRushHour() {
  if (!currentProfile || currentProfile.role !== 'admin') { alert('Admin only.'); return; }
  if (!confirm('This will run complete_galaxy() on YOUR current Galaxy. Continue?')) return;

  const { data: members, error: memberError } = await supabaseClient
    .from('matrix_members').select('galaxy_id').eq('user_id', currentUser.id).limit(1);

  if (memberError) { alert('Error: ' + memberError.message); return; }
  if (!members || !members[0]) { alert('You are not placed in a Galaxy.'); return; }

  const { data, error } = await supabaseClient.rpc('trigger_rush_hour', {
    p_galaxy_id: members[0].galaxy_id
  });

  if (error) { alert('Error: ' + error.message); return; }
  alert('Rush Hour simulated: ' + JSON.stringify(data));
  await renderRushHour();
  loadNotificationCount();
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

    <div class="section-title">Edit Profile</div>
    <div class="field"><label for="profName">Full Name</label><input type="text" id="profName" value="${escapeHtml(profile.full_name || '')}" /></div>
    <div class="field"><label for="profPhone">Phone</label><input type="tel" id="profPhone" value="${escapeHtml(profile.phone || '')}" /></div>
    <button type="button" onclick="saveProfile()">Save Profile</button>
    <div class="msg" id="profMsg"></div>

    <div class="section-title">Change Password</div>
    <div class="field"><label for="profPass">New Password (min 6)</label><input type="password" id="profPass" placeholder="••••••••" minlength="6" autocomplete="new-password" /></div>
    <button type="button" onclick="changePassword()">Update Password</button>
    <div class="msg" id="passMsg"></div>

    <div class="section-title">Referral Link</div>
    <div class="ref-link" id="profRefLink">${escapeHtml(referralUrl)}</div>
    <button type="button" class="copy-btn" style="width:100%;margin-top:8px;padding:10px" onclick="copyProfRef()">Copy Referral Link</button>

    ${profile.role === 'admin' ? '<button type="button" class="small" style="margin-top:12px" onclick="showSection(\'admin\')">⚙️ Go to Admin Dashboard</button>' : ''}
  `;
}

/* ---------- 13.1 Copy referral from profile ---------- */
function copyProfRef() {
  const element = document.getElementById('profRefLink');
  if (element) navigator.clipboard?.writeText(element.textContent.trim());
}

/* ---------- 13.2 Save profile (name + phone) ---------- */
async function saveProfile() {
  const full_name = document.getElementById('profName').value.trim();
  const phone = document.getElementById('profPhone').value.trim();
  setMsg('profMsg', 'Saving...', '');

  const { error } = await supabaseClient
    .from('users')
    .update({ full_name, phone })
    .eq('id', currentUser.id);

  if (error) { setMsg('profMsg', error.message, 'error'); return; }
  setMsg('profMsg', 'Profile updated.', 'success');
  await refreshProfile();
  loadNotificationCount();
}

/* ---------- 13.3 Change password ---------- */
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


/* ============================================================
   14. MEMBER: UPGRADE (tier upgrade, bank transfer)
   ============================================================ */
async function renderUpgrade() {
  document.getElementById('contentCard').innerHTML = '<p class="small-note">Loading upgrade options...</p>';
  const profile = await refreshProfile();
  if (!profile) {
    document.getElementById('contentCard').innerHTML = '<p class="msg error">Could not load your profile.</p>';
    return;
  }

  const { data: settingsRows, error } = await supabaseClient
    .from('settings').select('key,value').in('key', ['tier_amounts', 'bank_details']);
  if (error) {
    document.getElementById('contentCard').innerHTML = `<p class="msg error">${escapeHtml(error.message)}</p>`;
    return;
  }

  const settings = {};
  (settingsRows || []).forEach(row => { settings[row.key] = row.value; });
  const tierAmounts = settings.tier_amounts || {};
  const bank = settings.bank_details || {};

  const currentTier = profile.tier || 'starter';
  const currentAmount = Number(tierAmounts[currentTier] || 0);
  const tiers = [
    { key: 'starter', label: 'Starter (Bronze)' },
    { key: 'silver', label: 'Silver' },
    { key: 'gold', label: 'Gold' }
  ];

  const options = tiers.flatMap(tier => {
    if (tier.key === currentTier) return [];
    const targetAmount = Number(tierAmounts[tier.key] || 0);
    const difference = targetAmount - currentAmount;
    if (!Number.isFinite(difference) || difference <= 0) return [];
    return [`
      <div class="stat" style="margin-bottom:10px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div>
            <strong>${escapeHtml(tier.label)}</strong>
            <div style="font-size:12px;color:var(--muted)">Total: ₦${targetAmount.toLocaleString()}</div>
          </div>
          <strong style="color:var(--accent)">Pay ₦${difference.toLocaleString()}</strong>
        </div>
        <button type="button" class="small" style="margin-top:8px;width:100%" onclick="submitUpgrade('${tier.key}', ${difference})">
          Upgrade to ${escapeHtml(tier.label)}
        </button>
      </div>
    `];
  }).join('');

  document.getElementById('contentCard').innerHTML = `
    <div class="section-title">Upgrade Plan</div>
    <div class="bank-box" style="border-style:solid">
      <span>Current Plan</span>
      <strong><span class="${tierClass(currentTier)}">${escapeHtml(tierLabel(currentTier))}</span></strong>
    </div>

    <div class="section-title">Available Upgrades</div>
    ${options || '<p class="small-note">You are on the highest tier.</p>'}

    ${options ? `
      <div class="section-title">Payment Details</div>
      <div class="bank-box">
        <span>Bank</span><strong>${escapeHtml(bank.bank_name || '—')}</strong>
        <div class="copy-row" style="margin-top:8px">
          <div><span>Account Number</span><strong id="acctNo">${escapeHtml(bank.account_number || '—')}</strong></div>
          <button type="button" class="copy-btn" onclick="copyAcct()">Copy</button>
        </div>
        <span style="margin-top:8px">Account Name</span><strong>${escapeHtml(bank.account_name || '—')}</strong>
      </div>

      <div id="upgradeProof" style="margin-top:14px">
        <div class="section-title">After Paying</div>
        <label class="upload-box" for="upProofInput" id="upUploadBox">
          📎 Tap to upload upgrade proof
          <input type="file" id="upProofInput" accept="image/*" onchange="onUpgradeProofSelected()" />
        </label>
        <div id="upFileName" class="small-note"></div>
        <div class="msg" id="upMsg"></div>
        <button type="button" id="submitUpgradeBtn" onclick="confirmUpgrade()">Submit Upgrade Payment</button>
      </div>
    ` : ''}
  `;

  pendingUpgradeTier = null;
  pendingUpgradeAmount = null;
  upgradeProofFile = null;
}

/* ---------- 14.1 Pick which tier to upgrade to ---------- */
function submitUpgrade(tierKey, amount) {
  const availableTier = ['starter', 'silver', 'gold'].includes(tierKey);
  if (!availableTier || !Number.isFinite(amount) || amount <= 0) {
    setMsg('upMsg', 'That upgrade option is invalid.', 'error'); return;
  }
  pendingUpgradeTier = tierKey;
  pendingUpgradeAmount = amount;
  document.getElementById('upgradeProof').scrollIntoView({ behavior: 'smooth' });
  setMsg('upMsg', `Ready to pay ₦${amount.toLocaleString()} for ${tierLabel(tierKey)}. Upload proof then submit.`, 'success');
}

/* ---------- 14.2 Proof selected ---------- */
function onUpgradeProofSelected() {
  const input = document.getElementById('upProofInput');
  const file = input && input.files && input.files[0];
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    upgradeProofFile = null; input.value = '';
    document.getElementById('upFileName').textContent = '';
    setMsg('upMsg', 'Upload an image file as payment proof.', 'error'); return;
  }

  if (file.size > 10 * 1024 * 1024) {
    upgradeProofFile = null; input.value = '';
    document.getElementById('upFileName').textContent = '';
    setMsg('upMsg', 'Payment proof must be 10 MB or smaller.', 'error'); return;
  }

  upgradeProofFile = file;
  document.getElementById('upFileName').textContent = `Selected: ${file.name}`;
  setMsg('upMsg', '', '');
}

/* ---------- 14.3 Submit upgrade payment ---------- */
async function confirmUpgrade() {
  if (!pendingUpgradeTier || !pendingUpgradeAmount) { setMsg('upMsg', 'Pick a tier first.', 'error'); return; }
  if (!upgradeProofFile) { setMsg('upMsg', 'Upload payment proof first.', 'error'); return; }

  const button = document.getElementById('submitUpgradeBtn');
  button.disabled = true;
  setMsg('upMsg', 'Uploading proof...', '');

  const safeName = upgradeProofFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const filePath = `${currentUser.id}/upgrade-${Date.now()}-${safeName}`;

  const { error: uploadError } = await supabaseClient.storage
    .from('payment-proofs').upload(filePath, upgradeProofFile, { upsert: false });

  if (uploadError) {
    button.disabled = false;
    setMsg('upMsg', 'Upload failed: ' + uploadError.message, 'error'); return;
  }

  const { error: paymentError } = await supabaseClient.from('payments').insert({
    user_id: currentUser.id,
    tier: pendingUpgradeTier,
    amount: pendingUpgradeAmount,
    payment_method: 'upgrade',
    proof_url: filePath,
    status: 'pending'
  });

  if (paymentError) {
    const { error: cleanupError } = await supabaseClient.storage.from('payment-proofs').remove([filePath]);
    button.disabled = false;
    const cleanupMessage = cleanupError ? ` (Could not remove uploaded proof: ${cleanupError.message})` : '';
    setMsg('upMsg', 'Could not save: ' + paymentError.message + cleanupMessage, 'error'); return;
  }

  setMsg('upMsg', 'Upgrade payment submitted. Waiting for admin approval.', 'success');
  pendingUpgradeTier = null; pendingUpgradeAmount = null; upgradeProofFile = null;
  document.getElementById('upProofInput').value = '';
  document.getElementById('upFileName').textContent = '';
}


/* ============================================================
   15. LEGAL / ABOUT (How It Works, Terms, Privacy)
   ============================================================ */
function renderLegal() {
  const tabs = [
    { key: 'how', label: 'How It Works' },
    { key: 'terms', label: 'Terms' },
    { key: 'privacy', label: 'Privacy' }
  ];
  const body = legalTab === 'terms' ? legalTerms()
    : legalTab === 'privacy' ? legalPrivacy()
    : legalHowItWorks();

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

/* ---------- 15.1 Switch legal sub-tab ---------- */
function setLegalTab(key) {
  if (!['how', 'terms', 'privacy'].includes(key)) return;
  legalTab = key;
  renderLegal();
}

/* ---------- 15.2 How It Works text ---------- */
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

/* ---------- 15.3 Terms of Service text ---------- */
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

/* ---------- 15.4 Privacy Policy text ---------- */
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
        ${n.proof_url ? `<button class="small" style="margin-top:8px" data-proof-url="${escapeHtml(n.proof_url)}">📄 View Payment Proof</button>` : ''}
      </div>
    `).join('')}
  `;

  document.querySelectorAll('[data-proof-url]').forEach(button => {
    button.addEventListener('click', () => openProof(button.dataset.proofUrl));
  });

  /* Mark all as read after viewing */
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

/* ---------- 16.1 Open payment proof (signed URL) ---------- */
async function openProof(storagePath) {
  const { data, error } = await supabaseClient.storage
    .from('payment-proofs').createSignedUrl(storagePath, 3600);
  const proofUrl = !error && data && data.signedUrl ? data.signedUrl : storagePath;
  window.open(proofUrl, '_blank', 'noopener,noreferrer');
}

/* ---------- 16.2 Update the bell unread count ---------- */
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
   17. ADMIN SECTION (inline)
   ============================================================ */

/* ---------- 17.1 Render admin shell + subtabs ---------- */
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
      <div class="admin-subtab" data-admin-tab="settings" onclick="adminSub('settings')">Settings</div>
    </div>

    <div id="adminPanel"></div>
  `;

  await loadAdminStats();
  adminSub(adminSubTab);
}

/* ---------- 17.2 Switch admin sub-tab ---------- */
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
  else if (tab === 'settings') loadAdminSettings(panel);
}

/* ---------- 17.3 Admin: stats grid ---------- */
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
    <div class="admin-stat"><span>Platform Fees</span><strong>₦${Number(data.total_platform_fees || 0).toLocaleString()}</strong></div>
  `;
}

/* ---------- 17.4 Admin: payments list ---------- */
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
            <div style="font-size:12px;color:var(--muted)">Tier: ${escapeHtml(payment.tier || '')} · Method: ${escapeHtml(payment.payment_method || '')}</div>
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

/* ---------- 17.5 Admin: approve payment (registration OR upgrade) ---------- */
async function adminApprovePayment(id, method) {
  if (!currentProfile || currentProfile.role !== 'admin') { alert('Admin access only.'); return; }

  const approvalFunction = method === 'upgrade' ? 'approve_upgrade_payment' : 'approve_payment';
  const { data, error } = await supabaseClient.rpc(approvalFunction, {
    p_payment_id: id, p_admin_id: currentUser.id
  });

  if (error) { alert('Error: ' + error.message); return; }
  alert('Approved: ' + JSON.stringify(data));
  adminSub('payments');
  await loadAdminStats();
}

/* ---------- 17.6 Admin: reject payment ---------- */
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

  el.innerHTML = data.map(withdrawal => {
    const member = withdrawal.users || {};
    const canAct = withdrawal.status === 'pending';

    return `
      <div class="stat" style="margin-bottom:10px">
        <div style="display:flex;justify-content:space-between">
          <div>
            <strong>${member.full_name || '—'} <span class="pill ${withdrawal.status}">${withdrawal.status}</span></strong>
            <div style="font-size:12px;color:var(--muted)">${member.email || ''}</div>
            <div style="font-size:12px;color:var(--muted)">${withdrawal.bank_name} · ${withdrawal.account_number} · ${withdrawal.account_name}</div>
          </div>
          <strong style="color:var(--accent)">₦${Number(withdrawal.requested_amount).toLocaleString()}</strong>
        </div>
        <div style="font-size:12px;color:var(--muted)">Net: ₦${Number(withdrawal.net_payout).toLocaleString()} (fee ₦${withdrawal.withdrawal_fee})</div>
        ${canAct ? `
          <div style="display:flex;gap:8px;margin-top:8px">
            <button class="small" style="flex:1" onclick="adminApproveWithdrawal('${withdrawal.id}')">Mark Paid</button>
            <button class="small danger" style="flex:1" onclick="adminRejectWithdrawal('${withdrawal.id}')">Reject</button>
          </div>` : ''}
      </div>
    `;
  }).join('');
}

/* ---------- 17.8 Admin: mark withdrawal paid ---------- */
async function adminApproveWithdrawal(id) {
  const proof = prompt('Proof / transfer ref (optional):') || '';
  const { data, error } = await supabaseClient.rpc('process_withdrawal', {
    p_withdrawal_id: id,
    p_admin_id: currentUser.id,
    p_payment_proof: proof,
    p_admin_note: null
  });
  if (error) { alert('Error: ' + error.message); return; }
  alert('Paid: ' + JSON.stringify(data));
  adminSub('withdrawals');
  await loadAdminStats();
}

/* ---------- 17.9 Admin: reject withdrawal ---------- */
async function adminRejectWithdrawal(id) {
  const note = prompt('Reason (optional):') || '';
  const { error } = await supabaseClient.rpc('reject_withdrawal', {
    p_withdrawal_id: id,
    p_admin_id: currentUser.id,
    p_admin_note: note
  });
  if (error) { alert('Error: ' + error.message); return; }
  alert('Rejected.');
  adminSub('withdrawals');
  await loadAdminStats();
}

/* ---------- 17.10 Admin: members list ---------- */
async function loadAdminMembers(el) {
  el.innerHTML = data.map(member => `
  <div class="stat" style="margin-bottom:8px">
    <div style="display:flex;justify-content:space-between">
      <div>
        <strong>${member.full_name || '—'} <span class="pill ${member.status}">${member.status}</span></strong>
        <div style="font-size:12px;color:var(--muted)">${member.email || ''} · ${member.referral_code || ''} · L${member.level}</div>
        <div style="font-size:11.5px;color:var(--muted);margin-top:2px">
          <span class="${tierClass(member.tier)}">${tierLabel(member.tier)}</span>
        </div>
      </div>
      <strong style="color:var(--accent)">₦${Number(member.wallet_balance || 0).toLocaleString()}</strong>
    </div>
    <div style="display:flex;gap:6px;margin-top:8px">
      <button class="small" style="flex:1" onclick="adminReseatUser('${member.id}', '${escapeHtml(member.full_name || member.email || '')}')">Re-seat in Galaxy</button>
    </div>
  </div>
`).join('');

/* ---------- Admin: re-seat a user into another Galaxy ---------- */
async function adminReseatUser(userId, userName) {
  if (!currentProfile || currentProfile.role !== 'admin') {
    alert('Admin only.'); return;
  }

  const targetGalaxyId = prompt(
    `Re-seat "${userName}" into which Galaxy?\n\n` +
    `Paste the full Galaxy ID (UUID) — you can find it on the member's Rush Hour page.\n` +
    `e.g. copy the #xxxxxx short ID → but paste the FULL uuid here.`
  );
  if (!targetGalaxyId) return;

  const trimmed = targetGalaxyId.trim();
  /* Basic uuid format check */
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRe.test(trimmed)) {
    alert('That does not look like a valid Galaxy UUID.\n\nTip: open the target user\'s Rush Hour page in another tab, open DevTools (or inspect), and copy the full galaxy id from the request. Or run this in Supabase:\n\nselect id, root_user_id, cycle_number, filled_slots from galaxies order by created_at desc limit 10;');
    return;
  }

  if (!confirm(`Move "${userName}" into Galaxy ${trimmed.slice(0,8)}…?\n\nThis will:\n• Remove them from their current Galaxy\n• Place them in the target Galaxy (next free slot)\n• Set their upline = the target Galaxy\'s root\n\nTheir wallet, level, points are NOT affected.`)) return;

  const { data, error } = await supabaseClient.rpc('reseat_user', {
    p_user_id: userId,
    p_target_galaxy_id: trimmed
  });

  if (error) { alert('Error: ' + error.message); return; }
  alert('Re-seated: ' + JSON.stringify(data));
  loadAdminMembers(document.getElementById('adminPanel'));
}


/* ---------- 17.11 Admin: platform ledger ---------- */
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

/* ---------- 17.12 Admin: settings editor ---------- */
async function loadAdminSettings(el) {
  el.innerHTML = '<p class="small-note">Loading settings...</p>';

  const { data, error } = await supabaseClient
    .from('settings').select('key, value, description').order('key');

  if (error) { el.innerHTML = `<p class="msg error">${error.message}</p>`; return; }
  if (!data || data.length === 0) { el.innerHTML = '<p class="small-note">No settings found.</p>'; return; }

  el.innerHTML = data.map(setting => `
    <div class="stat" style="margin-bottom:10px">
      <strong style="font-size:13px">${setting.key}</strong>
      <div style="font-size:11.5px;color:var(--muted);margin-bottom:6px">${setting.description || ''}</div>
      <input type="text" id="set-${setting.key}" value='${JSON.stringify(setting.value).replace(/'/g, "&#39;")}' />
      <button class="small" style="margin-top:6px" onclick="adminSaveSetting('${setting.key}')">Save</button>
    </div>
  `).join('');
}

/* ---------- 17.13 Admin: save a setting ---------- */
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
    showTab('signup');
  }
})();

boot();

/* ============================================================
   END PRINCEWORDHUB — APP JS
   ============================================================ */