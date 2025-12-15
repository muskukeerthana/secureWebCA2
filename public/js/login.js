 // public/js/login.js


//   try {
//     const res = await fetch('/api/login', {
//       method: 'POST',
//       headers: { 'Content-Type': 'application/json' },
//       credentials: 'include',
//       body: JSON.stringify({ username, password })
//     });

//     const data = await res.json();
//     if (res.ok) {
//       // Redirect to separate dashboard page (clear difference)
//       window.location = '/dashboard.html';
//     } else {
//       document.getElementById('msg').textContent = data.message || data.error || 'Login failed';
//     }
//   } catch (err) {
//     console.error(err);
//     document.getElementById('msg').textContent = 'Network error';
//   }
// });

// public/js/login.js 
document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = (document.getElementById('username')?.value || '').trim();
  const password = (document.getElementById('password')?.value || '');

  // Client-side validation (UX only; server must re-validate)
  if (!username || username.length < 3 || username.length > 30) {
    document.getElementById('msg').textContent = 'Username must be 3–30 characters';
    return;
  }
  if (!password || password.length < 8) {
    document.getElementById('msg').textContent = 'Password must be at least 8 characters';
    return;
  }

  // read CSRF token cookie (if server sets one for double-submit)
  function getCookie(name) {
    return document.cookie.split('; ').reduce((acc, pair) => {
      const [k, v] = pair.split('=');
      return k === name ? decodeURIComponent(v) : acc;
    }, '');
  }
  const csrfToken = getCookie('csrfToken');

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (csrfToken) headers['X-CSRF-Token'] = csrfToken;

    const res = await fetch('/api/login', {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify({ username, password })
    });

    const text = await res.text();
    let data;
    try { data = text ? JSON.parse(text) : {}; } catch (e) { data = { message: text }; }

    if (res.ok) {
      window.location = '/dashboard.html';
    } else {
      //safe message
      document.getElementById('msg').textContent = data.message || 'Invalid username or password';
    }
  } catch (err) {
    console.error(err);
    document.getElementById('msg').textContent = 'Network error';
  }
});
