// Phone layout helpers: bottom navigation, drawer closing and card labels for tables.
// Everything here is inert on wide screens; mobile.css decides what is shown.
const PHONE = '(max-width: 850px)';
const SHORT = {import: 'Import', followups: 'Follow-ups', agentreports: 'Reports', settings: 'Settings', accounts: 'Access', team: 'Team', profit: 'Profit', dashboard: 'Home', products: 'Products', orders: 'Orders'};
const TITLE = /^(product|customer|name|agent|user|business|account|admin|order \/ customer)/i;
const MORE_ICON = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 6h16 M4 12h16 M4 18h10"></path></svg>';

export function shortLabel(section, text) {
  return SHORT[section] || String(text || '').trim().split(/\s+/).slice(0, 2).join(' ');
}

// Copy each header cell's text onto the matching body cells so CSS can show "Label: value" cards.
export function labelTable(table) {
  const heads = [...table.querySelectorAll(':scope > thead > tr > th')].map(th => th.textContent.trim());
  if (!heads.length) return false;
  const key = heads.join('|');
  const rows = table.querySelectorAll(':scope > tbody > tr');
  if (table.dataset.jfLabels === key && table.dataset.jfRows === String(rows.length)) return false;
  rows.forEach(tr => {
    [...tr.children].forEach((td, i) => {
      const label = heads[i] || '';
      if (td.dataset.label !== label) td.dataset.label = label;
      const col = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (td.dataset.col !== col) td.dataset.col = col;
      td.classList.toggle('jf-cell-select', !label && !!td.querySelector('input[type=checkbox]'));
      td.classList.toggle('jf-cell-actions', /^actions?$/i.test(label));
    });
    // The first name-like column (Product, Customer…) becomes the card's title and moves to the top.
    const title = [...tr.children].find(td => TITLE.test(td.dataset.label || ''));
    [...tr.children].forEach(td => td.classList.toggle('jf-cell-title', td === title));
  });
  table.dataset.jfLabels = key;
  table.dataset.jfRows = String(rows.length);
  table.classList.add('jf-cards');
  return true;
}

function buildNav(doc, sidebar, nav) {
  const buttons = [...sidebar.querySelectorAll('button[data-section]')];
  const main = buttons.slice(0, 4);
  const signature = buttons.map(b => b.dataset.section + (b.classList.contains('active') ? '*' : '')).join(',');
  if (nav.dataset.signature === signature) return;
  nav.dataset.signature = signature;
  nav.replaceChildren();
  for (const source of main) {
    const item = doc.createElement('button');
    item.type = 'button';
    item.dataset.jfSection = source.dataset.section;
    if (source.classList.contains('active')) item.setAttribute('aria-current', 'page');
    const icon = source.querySelector('svg');
    if (icon) item.append(icon.cloneNode(true));
    const label = doc.createElement('span');
    label.textContent = shortLabel(source.dataset.section, source.textContent);
    item.append(label);
    item.addEventListener('click', () => sidebar.querySelector(`button[data-section="${source.dataset.section}"]`)?.click());
    nav.append(item);
  }
  const more = doc.createElement('button');
  more.type = 'button';
  more.className = 'jf-nav-more';
  const activeElsewhere = buttons.slice(4).some(b => b.classList.contains('active'));
  if (activeElsewhere) more.setAttribute('aria-current', 'page');
  more.innerHTML = MORE_ICON + '<span>More</span>';
  more.addEventListener('click', () => sidebar.classList.toggle('open'));
  nav.append(more);
}

export function initMobile(doc = globalThis.document) {
  const win = doc?.defaultView;
  if (!doc || !win || doc.documentElement.dataset.jfMobile === '1') return;
  doc.documentElement.dataset.jfMobile = '1';
  const nav = doc.createElement('nav');
  nav.className = 'jf-bottom-nav';
  nav.setAttribute('aria-label', 'Main sections');
  let queued = false;
  const refresh = () => {
    queued = false;
    const sidebar = doc.querySelector('aside.sidebar');
    const phone = win.matchMedia(PHONE).matches;
    if (sidebar && sidebar.querySelector('button[data-section]')) {
      if (!nav.isConnected) doc.body.append(nav);
      buildNav(doc, sidebar, nav);
      doc.body.classList.add('jf-has-bottom-nav');
    } else {
      nav.remove();
      doc.body.classList.remove('jf-has-bottom-nav');
    }
    if (phone) doc.querySelectorAll('#view table').forEach(t => { if (!t.closest('.import-popup138')) labelTable(t); });
  };
  const queue = () => { if (!queued) { queued = true; win.requestAnimationFrame(refresh); } };
  new win.MutationObserver(queue).observe(doc.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['class']});
  win.matchMedia(PHONE).addEventListener?.('change', queue);
  // Close the drawer after choosing a section, or when tapping outside it.
  doc.addEventListener('click', e => {
    const sidebar = doc.querySelector('aside.sidebar.open');
    if (!sidebar || !win.matchMedia(PHONE).matches) return;
    if (e.target.closest?.('#workspace-menu, .jf-nav-more')) return;
    if (!sidebar.contains(e.target)) {
      // A tap outside only closes the drawer; it must not also press what is underneath.
      e.preventDefault();
      e.stopPropagation();
      sidebar.classList.remove('open');
    } else if (e.target.closest('button[data-section], a.brand')) sidebar.classList.remove('open');
  }, true);
  queue();
}

if (globalThis.document) {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => initMobile(document), {once: true});
  else initMobile(document);
}
