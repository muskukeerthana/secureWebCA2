// public/js/login.js
document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;

  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ username, password })
    });

    const data = await res.json();
    if (res.ok) {
      // Redirect to separate dashboard page (clear difference)
      window.location = '/dashboard.html';
    } else {
      document.getElementById('msg').textContent = data.message || data.error || 'Login failed';
    }
  } catch (err) {
    console.error(err);
    document.getElementById('msg').textContent = 'Network error';
  }
});

