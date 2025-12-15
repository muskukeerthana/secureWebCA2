


//   try {
//     const res = await fetch('/api/register', {
//       method: 'POST',
//       headers: { 'Content-Type': 'application/json' },
//       credentials: 'include',
//       body: JSON.stringify({ username, password })
//     });
//     const data = await res.json();
//     if (res.ok) {
//       // After register, navigate to login page
//       window.location = '/index.html';
//       return;
//     }
//     // Build readable message if validation array present
//     let msg = data.error || 'Registration failed';
//     if (data.details && Array.isArray(data.details) && data.details.length) {
//       msg = data.details.map(d => `${d.param}: ${d.msg}`).join(' — ');
//     } else if (data.message) {
//       msg = data.message;
//     }
//     document.getElementById('msg').textContent = msg;
//   } catch (err) {
//     console.error(err);
//     document.getElementById('msg').textContent = 'Network error';
//   }
// });

// public/js/register.js
document.getElementById('registerForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = (document.getElementById('username')?.value || '').trim();
  const password = (document.getElementById('password')?.value || '');

  if (!username || username.length < 3 || username.length > 30) {
    document.getElementById('msg').textContent = 'Username must be 3–30 characters';
    return;
  }
  if (!password || password.length < 8) {
    document.getElementById('msg').textContent = 'Password must be at least 8 characters';
    return;
  }

  const getCookie = (name) => document.cookie.split('; ').reduce((acc, pair) => {
    const [k, v] = pair.split('=');
    return k === name ? decodeURIComponent(v) : acc;
  }, '');
  const csrfToken = getCookie('csrfToken');

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (csrfToken) headers['X-CSRF-Token'] = csrfToken;

    const res = await fetch('/api/register', {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify({ username, password })
    });

    const text = await res.text();
    let data;
    try { data = text ? JSON.parse(text) : {}; } catch (e) { data = { message: text }; }

    if (res.ok) {
      window.location = '/index.html';
      return;
    }

    let msg = data.error || 'Registration failed';
    if (data.details && Array.isArray(data.details) && data.details.length) {
      msg = data.details.map(d => `${d.param}: ${d.msg}`).join(' — ');
    } else if (data.message) {
      msg = data.message;
    }
    document.getElementById('msg').textContent = msg;
  } catch (err) {
    console.error(err);
    document.getElementById('msg').textContent = 'Network error';
  }
});