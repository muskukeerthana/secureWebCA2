
// Common vulnerabilities shown (in comments):
// - using innerHTML with unsanitized server values (DOM XSS)
// - trusting client-side string interpolation into DOM



(function initAuth() {
  const loginCard = document.getElementById('login-card');
  const heroLeft = document.querySelector('.hero-left');
  const userNav = document.getElementById('user-nav');
  const dashboardPanel = document.getElementById('dashboard-panel');
  const adminPanel = document.getElementById('admin-panel');

  // safe escaping helper (extra layer) — prefer textContent / createElement when possible
  function escapeHtml(s) {
    if (!s) return '';
    return s.replaceAll('&','&amp;')
            .replaceAll('<','&lt;')
            .replaceAll('>','&gt;')
            .replaceAll('"','&quot;')
            .replaceAll("'", '&#39;');
  }

  
  async function run() {
    // default visible state for not-logged-in
    if (loginCard) loginCard.style.display = 'block';
    if (heroLeft) heroLeft.style.display = 'block';
    if (dashboardPanel) dashboardPanel.style.display = 'none';
    if (userNav) userNav.textContent = ''; // clear nav

    try {
      const res = await fetch('/api/profile', { credentials: 'include' });

      // If not ok (401 or other), keep login visible and stop
      if (!res.ok) {
        // Optionally clear any stale session UI
        return;
      }

      // parse JSON safely
      const payload = await res.json();
      if (!payload || !payload.user) {
        // unexpected response shape
        console.warn('Unexpected /api/profile payload', payload);
        return;
      }

      const user = payload.user;

      // Hide login UI and show dashboard panel
      if (loginCard) loginCard.style.display = 'none';
      if (heroLeft) heroLeft.style.display = 'none';

    
      if (dashboardPanel) {
        dashboardPanel.style.display = 'block';

        // clear existing children
        while (dashboardPanel.firstChild) dashboardPanel.removeChild(dashboardPanel.firstChild);

        const h2 = document.createElement('h2');
        h2.textContent = `Welcome back, ${user.username || 'user'}!`; 
        dashboardPanel.appendChild(h2);

        const pRole = document.createElement('p');
        pRole.textContent = 'Your role: ';
        const strong = document.createElement('strong');
        strong.textContent = user.role || 'ROLE_USER';
        pRole.appendChild(strong);
        dashboardPanel.appendChild(pRole);

        const pInfo = document.createElement('p');
        pInfo.style.marginTop = '6px';
        const aDash = document.createElement('a');
        aDash.href = '/dashboard';
        aDash.textContent = 'Open full dashboard';
        pInfo.appendChild(aDash);
        dashboardPanel.appendChild(pInfo);
      }

  
      if (userNav) {
       
        while (userNav.firstChild) userNav.removeChild(userNav.firstChild);

        const span = document.createElement('span');
        span.className = 'nav-user';
        span.textContent = `Hello, ${user.username || 'user'}`; 

        const btn = document.createElement('button');
        btn.id = 'btn-logout';
        btn.className = 'btn small';
        btn.style.marginLeft = '12px';
        btn.type = 'button';
        btn.textContent = 'Logout';

        // attach logout handler
        btn.addEventListener('click', async () => {
          try {
            await fetch('/api/logout', { method: 'POST', credentials: 'include' });
          } catch (err) {
            console.warn('Logout request failed', err);
          } finally {
            // after logout, navigate to home/login
            window.location = '/index.html';
          }
        });

        userNav.appendChild(span);
        userNav.appendChild(btn);
      }

      // Shows admin controls only if server says user is admin (server-side authority)
      if (adminPanel) {
        // Remove previous content
        adminPanel.style.display = 'none';
        while (adminPanel.firstChild) adminPanel.removeChild(adminPanel.firstChild);

        if (user.role === 'ROLE_ADMIN') {
          adminPanel.style.display = 'block';
          const h3 = document.createElement('h3');
          h3.textContent = 'Admin Tools';

          const p = document.createElement('p');
          p.textContent = 'Admin controls are visible because server confirms your role.';

          const addBtn = document.createElement('button');
          addBtn.id = 'btn-admin-add';
          addBtn.type = 'button';
          addBtn.textContent = 'Add Equipment';
          addBtn.addEventListener('click', () => {
          
            alert('Admin action: open add equipment modal (implement securely).');
          });

          adminPanel.appendChild(h3);
          adminPanel.appendChild(p);
          adminPanel.appendChild(addBtn);
        }
      }

    } catch (err) {
     
      console.warn('Auth init failed', err);
     
      return;
    }
  }

  // run on load (no blocking)
  run();
})();
