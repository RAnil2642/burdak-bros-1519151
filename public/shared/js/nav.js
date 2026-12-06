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
// SUPABASE CONFIG: Paste your free Supabase Project URL & Anon Public Key
// =========================================================================
const SUPABASE_URL = window.BURDAK_SUPABASE_URL || "https://YOUR_PROJECT_ID.supabase.co";
const SUPABASE_ANON_KEY = window.BURDAK_SUPABASE_ANON_KEY || "YOUR_SUPABASE_ANON_KEY";
let sbClient = null;

function initSupabaseAuth() {
  if (typeof window.supabase !== 'undefined' && SUPABASE_URL.startsWith('https://') && !SUPABASE_URL.includes('YOUR_PROJECT_ID')) {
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
      } else {
        updateAuthUI(null);
      }
    });
  } else {
    const saved = localStorage.getItem('burdak_demo_user');
    if (saved) updateAuthUI(JSON.parse(saved));
  }
}

function updateAuthUI(user) {
  const btn = document.getElementById('openAuthBtn');
  const loggedInPanel = document.getElementById('authLoggedInPanel');
  const loggedOutPanel = document.getElementById('authLoggedOutPanel');
  const userEmailDisplay = document.getElementById('userEmailDisplay');
  if (!btn) return;
  if (user) {
    const label = user.email ? user.email.split('@')[0] : 'Account';
    btn.innerHTML = `&#9989; ${label}`;
    if (loggedInPanel) loggedInPanel.style.display = 'block';
    if (loggedOutPanel) loggedOutPanel.style.display = 'none';
    if (userEmailDisplay) userEmailDisplay.textContent = user.email || 'Signed-in User';
  } else {
    btn.innerHTML = `&#128274; Sign In / Register`;
    if (loggedInPanel) loggedInPanel.style.display = 'none';
    if (loggedOutPanel) loggedOutPanel.style.display = 'block';
  }
}

function openAuthModal(tab = 'signup') {
  const modal = document.getElementById('authModal');
  if (!modal) return;
  modal.style.display = 'flex';
  switchAuthTab(tab);
}

function closeAuthModal() {
  const modal = document.getElementById('authModal');
  if (modal) modal.style.display = 'none';
}

function switchAuthTab(tab) {
  const tSign = document.getElementById('tabSignup');
  const tLog = document.getElementById('tabLogin');
  const nameField = document.getElementById('authNameGroup');
  const submitBtn = document.getElementById('authSubmitBtn');
  if (!tSign) return;
  if (tab === 'signup') {
    tSign.classList.add('active');
    tLog.classList.remove('active');
    nameField.style.display = 'block';
    submitBtn.textContent = 'Create Account & Send Verification Mail';
    submitBtn.dataset.mode = 'signup';
  } else {
    tLog.classList.add('active');
    tSign.classList.remove('active');
    nameField.style.display = 'none';
    submitBtn.textContent = 'Sign In to Account';
    submitBtn.dataset.mode = 'login';
  }
}

async function handleOAuthLogin(provider) {
  const status = document.getElementById('authStatus');
  if (!sbClient) {
    status.textContent = `Configure your Supabase URL & Anon Key in /shared/js/nav.js to enable live ${provider.toUpperCase()} OAuth redirect.`;
    return;
  }
  status.textContent = `Redirecting to ${provider.toUpperCase()}...`;
  const { error } = await sbClient.auth.signInWithOAuth({
    provider: provider,
    options: { redirectTo: window.location.origin }
  });
  if (error) status.textContent = error.message;
}

async function handleEmailAuth(e) {
  e.preventDefault();
  const mode = document.getElementById('authSubmitBtn').dataset.mode || 'signup';
  const name = document.getElementById('authName').value.trim();
  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value;
  const dailyOptIn = document.getElementById('dailyMailCheck').checked;
  const status = document.getElementById('authStatus');

  if (!email || !password) {
    status.textContent = 'Please enter both email and password.';
    return;
  }

  if (sbClient) {
    status.textContent = mode === 'signup' ? 'Creating account & sending verification email...' : 'Signing in...';
    if (mode === 'signup') {
      const { data, error } = await sbClient.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name, daily_updates: dailyOptIn },
          emailRedirectTo: window.location.origin
        }
      });
      if (error) { status.textContent = error.message; return; }
      await syncSubscriberToWorker(email, name, dailyOptIn);
      status.textContent = 'Verification link sent to ' + email + '! Check your inbox to verify.';
    } else {
      const { data, error } = await sbClient.auth.signInWithPassword({ email, password });
      if (error) { status.textContent = error.message; return; }
      status.textContent = 'Signed in successfully!';
      setTimeout(closeAuthModal, 800);
    }
  } else {
    // Registers subscriber directly with Cloudflare Worker KV API if Supabase isn't linked yet
    await syncSubscriberToWorker(email, name, dailyOptIn);
    const localUser = { email, name: name || email.split('@')[0], daily: dailyOptIn };
    localStorage.setItem('burdak_demo_user', JSON.stringify(localUser));
    updateAuthUI(localUser);
    status.textContent = 'Registered! Subscribed to daily updates & verification flow ready.';
  }
}

async function syncSubscriberToWorker(email, name, subscribed) {
  try {
    await fetch('https://1519151.xyz/api/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, name, subscribed })
    });
  } catch (_err) {}
}

async function handleSignOut() {
  if (sbClient) await sbClient.auth.signOut();
  localStorage.removeItem('burdak_demo_user');
  updateAuthUI(null);
  closeAuthModal();
}

window.addEventListener('DOMContentLoaded', initSupabaseAuth);

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function triggerDownload(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}

function openPolicyModal(type) {
  const modal = document.getElementById('policyModal');
  const title = document.getElementById('policyTitle');
  const body = document.getElementById('policyBody');
  if (!modal) return;
  const content = {
    privacy: {
      t: 'Privacy Policy — The Burdak_Bros (1519151.xyz)',
      b: '1519151.xyz by The Burdak_Bros (Made_By_Anil) processes all images, audio, video, PDFs, spreadsheets, and archives locally inside your browser using Web APIs. Your files are never uploaded to external storage servers. Account emails are used solely for authentication and opted-in daily utility updates.'
    },
    terms: {
      t: 'Terms of Service — The Burdak_Bros (1519151.xyz)',
      b: 'All AI and daily file utilities on 1519151.xyz and its subdomains (ai, media, pdf, zip, dev) are provided free of charge by The Burdak_Bros for lawful personal and commercial productivity.'
    },
    about: {
      t: 'About the Creator — Mr. Anil (The Burdak_Bros)',
      b: 'Created by Anil Kumar Burdak (Mr. Anil) — B.C.A. Graduate, AI Enthusiast & Software Developer under The Burdak_Bros brand. Connect on YouTube (@Burdak_Bros), Instagram (@aburdak26), Facebook (aburdak.dugoli), or email: aburdak26@gmail.com'
    }
  };
  const item = content[type] || content.about;
  title.textContent = item.t;
  body.textContent = item.b;
  modal.style.display = 'flex';
}

function closePolicyModal() {
  const modal = document.getElementById('policyModal');
  if (modal) modal.style.display = 'none';
}
