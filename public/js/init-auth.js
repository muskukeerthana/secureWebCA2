// public/js/init-auth.js
(async function initAuth() {
  const loginCard = document.getElementById('login-card');
  const heroLeft = document.querySelector('.hero-left');
  const userNav = document.getElementById('user-nav');
  const dashboardPanel = document.getElementById('dashboard-panel');
  const adminPanel = document.getElementById('admin-panel');

  function escapeHtml(s) {
    if (!s) return '';
    return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  }

  try {
    const res = await fetch('/api/profile', { credentials: 'include' });
    if (!res.ok) {
      // Not logged in: show login, hide dashboard
      if (loginCard) loginCard.style.display = 'block';
      if (heroLeft) heroLeft.style.display = 'block';
      if (dashboardPanel) dashboardPanel.style.display = 'none';
      if (userNav) userNav.innerHTML = '';
      return;
    }
    const { user } = await res.json();

    // Hide login card / hero-left, show dashboard panel
    if (loginCard) loginCard.style.display = 'none';
    if (heroLeft) heroLeft.style.display = 'none';
    if (dashboardPanel) {
      dashboardPanel.style.display = 'block';
      dashboardPanel.innerHTML = `
        <h2>Welcome back, ${escapeHtml(user.username)}!</h2>
        <p>Your role: <strong>${escapeHtml(user.role)}</strong></p>
        <p>Use the <a href="/dashboard">Dashboard</a> link to open the full dashboard page.</p>
      `;
    }

    // Update navbar: show user and logout
    if (userNav) {
      userNav.innerHTML = `
        <span class="nav-user">Hello, ${escapeHtml(user.username)}</span>
        <button id="btn-logout" class="btn small" style="margin-left:12px">Logout</button>
      `;
      document.getElementById('btn-logout').addEventListener('click', async () => {
        await fetch('/api/logout', { method: 'POST', credentials: 'include' });
        window.location = '/index.html';
      });
    }

    // Show admin panel if admin
    if (adminPanel) {
      if (user.role === 'ROLE_ADMIN') adminPanel.style.display = 'block';
      else adminPanel.style.display = 'none';
    }
  } catch (err) {
    console.warn('Auth init failed', err);
  }
})();


