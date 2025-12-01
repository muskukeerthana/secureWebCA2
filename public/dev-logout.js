
// public/js/dev-logout.js
(async function devAutoLogout() {
try {
await fetch('/api/logout', { method: 'POST', credentials: 'include' });
// try to clear client cookie named sid (best-effort)
document.cookie.split(';').forEach(function(c) {
    const name = c.split('=')[0].trim();
    if (name === 'sid') {
    document.cookie = name + '=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/';
    }
    });
    console.log('Dev: forced logout completed.');
} catch (err) {
    console.warn('Dev: auto logout failed', err);
}
})();
