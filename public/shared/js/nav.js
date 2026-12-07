// The Burdak_Bros — 1519151.xyz Navigation, Multi-Provider Auth & Daily Mail Subscription
(function () {
  const host = window.location.hostname;
  const isLocal = host === 'localhost' || host === '127.0.0.1' || window.location.protocol === 'file:';

  const links = [
    { key: 'root', label: '1519151.xyz Hub', prod: 'https://1519151.xyz', local: '../root-1519151.xyz/index.html' },
    { key: 'ai', label: 'ai.1519151.xyz', prod: 'https://ai.1519151.xyz', local: '../ai.1519151.xyz/index.html' },
    { key: 'media', label: 'media.1519151.xyz', prod: 'https://media.1519151.xyz', local: '../media.1519151.xyz/index.html' },
    { key: 'pdf', label: 'pdf.1519151.xyz', prod: 'https://pdf.1519151.xyz', local: '../pdf.1519151.xyz/index.html' },
    { key: 'zip', label: 'zip.1519151.xyz', prod: 'https://zip.1519151.xyz', local: '../zip.1519151.xyz/index.html' },
    { key: 'dev', label: 'dev.1519151.xyz', prod: 'https://dev.1519151.xyz', local: '../dev.1519151.xyz/index.html' }
  ];

  const activeKey = document.body.dataset.subdomain || 'root';
  const nav = document.getElementById('subNav');
  if (nav) {
    nav.innerHTML = links.map(item => {
      const href = isLocal ? item.local : item.prod;
      const cls = item.key === activeKey ? 'active' : '';
      return `<a href="${href}" class="${cls}">${item.label}</a>`;
    }).join('');
  }
})();

// =========================================================================
// SUPABASE CONFIG — The Burdak_Bros (1519151.xyz)
// =========================================================================
const SUPABASE_URL = window.BURDAK_SUPABASE_URL || "https://zqebkznhiggqfnovuzog.supabase.co";
const SUPABASE_ANON_KEY = window.BURDAK_SUPABASE_ANON_KEY || "sb_publishable_XRRlCEfrSO9m0Ay3ikXTYA_9LTbkXrH";
let sbClient = null;

function initSupabaseAuth() {
  if (typeof window.supabase !== 'undefined' && SUPABASE_URL.startsWith('https://')) {
    sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    sbClient.auth.getSession().then(({ data }) => {
      if (data && data.session && data.session.user) {
        updateAuthUI(data.session.user);
        syncSubscriberToWorker(data.session.user.email, data.session.user.user_metadata?.full_name || 'Member', true);
      }
    });
    sbClient.auth.onAuthStateChange((_event, session) => {
      if (session && session.user) {
        updateAuthUI(session.user);
        syncSubscriberToWorker(session.user.email, session.user.user_metadata?.full_name || 'Member', true);