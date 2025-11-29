
// public/js/register.js
document.getElementById('registerForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;

  try {
    const res = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include', // include session cookie
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (res.ok) {
      window.location = '/index.html';
    } else {
      document.getElementById('msg').textContent = data.error || 'Registration failed';
    }
  } catch (err) {
    document.getElementById('msg').textContent = 'Network error';
    console.error(err);
  }
});
