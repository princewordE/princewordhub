/* ============================================================
   PRINCEWORDHUB — DELIVERY PAGE JS
   Purpose: public page where a buyer opens the product using
   a sale id (UUID token) shared by the seller.
   ============================================================ */

const SUPABASE_URL = "https://eapqhsewqefusmefezvb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_r579OoDM_3o29UumPSoihw_JEo3niob";
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function load() {
  const card = document.getElementById('contentCard');
  const params = new URLSearchParams(location.search);
  const saleId = params.get('sale');

  if (!saleId) {
    card.innerHTML = `<p class="msg error">Missing sale reference. Please use the full link from your seller.</p>`;
    return;
  }

  /* Look up the sale + related product */
  const { data: sale, error } = await supabaseClient
    .from('sales')
    .select('id, sale_amount, created_at, product_id, products(title, description, file_url)')
    .eq('id', saleId)
    .single();

  if (error || !sale) {
    card.innerHTML = `<p class="msg error">This sale link is invalid or has expired.</p>`;
    return;
  }

  const product = sale.products || {};
  const fileUrl = product.file_url || '';

  if (!fileUrl) {
    card.innerHTML = `
      <div class="section-title">${escapeHtml(product.title || 'Product')}</div>
      <p class="small-note">${escapeHtml(product.description || '')}</p>
      <p class="msg error">Delivery link not set for this product. Please contact the seller.</p>
    `;
    return;
  }

  card.innerHTML = `
    <div class="section-title">${escapeHtml(product.title || 'Your Product')}</div>
    <p class="small-note">${escapeHtml(product.description || '')}</p>
    <div class="small-note">Purchased on ${new Date(sale.created_at).toLocaleString()}</div>

    <div class="section-title">Access</div>
    <a href="${escapeHtml(fileUrl)}" target="_blank" rel="noopener" style="text-decoration:none">
      <button style="width:100%">📥 Open / Download</button>
    </a>
    <p class="small-note" style="margin-top:10px">If the button doesn't open, copy this link:</p>
    <div class="ref-link">${escapeHtml(fileUrl)}</div>
  `;
}

load();