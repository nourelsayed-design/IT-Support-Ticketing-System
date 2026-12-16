const form = document.getElementById('login-form');
const messageEl = document.getElementById('message');

function showError(text) {
  messageEl.className = 'message error';
  messageEl.textContent = text; // textContent keeps server text from being treated as HTML
  messageEl.hidden = false;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: form.username.value,
        password: form.password.value
      })
    });

    const body = await res.json();

    if (res.ok) {
      window.location.href = 'index.html';
    } else {
      showError(body.error || 'Login failed.');
    }
  } catch (err) {
    showError('Error: ' + err.message);
  }
});