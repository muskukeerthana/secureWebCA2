// public/js/register.js
document.getElementById('registerForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;

  try {
    const res = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (res.ok) {
      // After register, navigate to login page
      window.location = '/index.html';
      return;
    }
    // Build readable message if validation array present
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

