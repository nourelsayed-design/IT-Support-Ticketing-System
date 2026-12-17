(async function () {
  const nav = document.getElementById('nav');
  if (!nav) return;

  let user = null;
  try {
    const res = await fetch('/api/me');
    if (res.ok) user = await res.json();
  } catch (err) {
    user = null;
  }

  function addLink(href, text) {
    const a = document.createElement('a');
    a.href = href;
    a.textContent = text;
    nav.appendChild(a);
  }

  nav.innerHTML = '';
  addLink('index.html', 'All tickets');
  addLink('new-ticket.html', 'New ticket');

  const spacer = document.createElement('span');
  spacer.className = 'nav-spacer';
  nav.appendChild(spacer);

  if (user) {
    const label = document.createElement('span');
    label.className = 'nav-user';
    label.textContent = `${user.username} (${user.role})`; // textContent: never treated as HTML
    nav.appendChild(label);

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'nav-logout';
    button.textContent = 'Log out';
    button.addEventListener('click', async () => {
      try {
        await fetch('/api/logout', { method: 'POST' });
      } finally {
        window.location.href = 'login.html';
      }
    });
    nav.appendChild(button);
  } else {
    addLink('login.html', 'Log in');
  }
})();