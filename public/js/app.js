const listEl = document.getElementById('ticket-list');
const searchEl = document.getElementById('search');
const statusEl = document.getElementById('status');
const categoryEl = document.getElementById('category');

let currentUser = null;

// Escape text so ticket content can't inject HTML into the page
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function staffControls(ticket) {
  if (!currentUser || currentUser.role !== 'staff') return '';

  const options = ['Open', 'In Progress', 'Resolved']
    .map(s => `<option value="${s}"${s === ticket.status ? ' selected' : ''}>${s}</option>`)
    .join('');

  // The delete button only appears for resolved tickets (the server enforces this too)
  const deleteButton = ticket.status === 'Resolved'
    ? `<button type="button" class="delete-btn" data-id="${ticket.id}">Delete ticket</button>`
    : '';

  return `
    <div class="staff-controls">
      <label>Update status:
        <select class="status-select" data-id="${ticket.id}">${options}</select>
      </label>
      ${deleteButton}
      <span class="update-note" id="note-${ticket.id}"></span>
    </div>`;
}

function renderTickets(tickets) {
  if (tickets.length === 0) {
    listEl.innerHTML = '<p class="empty">No tickets found.</p>';
    return;
  }

  listEl.innerHTML = tickets.map(t => `
    <article class="ticket-card">
      <h3>#${t.id} ${escapeHtml(t.title)}</h3>
      <p>${escapeHtml(t.description)}</p>
      <span class="badge status-${t.status.replace(/ /g, '-')}">${escapeHtml(t.status)}</span>
      <span class="badge">${escapeHtml(t.category)}</span>
      <span class="badge">Priority: ${escapeHtml(t.priority)}</span>
      ${staffControls(t)}
    </article>
  `).join('');
}

async function loadTickets() {
  const params = new URLSearchParams();
  if (searchEl.value.trim()) params.set('search', searchEl.value.trim());
  if (statusEl.value) params.set('status', statusEl.value);
  if (categoryEl.value) params.set('category', categoryEl.value);

  try {
    const res = await fetch('/api/tickets?' + params.toString());
    if (!res.ok) throw new Error('Request failed');
    renderTickets(await res.json());
  } catch (err) {
    listEl.innerHTML = '<p class="empty">Could not load tickets.</p>';
  }
}

// Staff: change a ticket's status
listEl.addEventListener('change', async (event) => {
  if (!event.target.classList.contains('status-select')) return;

  const id = event.target.dataset.id;
  const note = document.getElementById('note-' + id);

  try {
    const res = await fetch(`/api/tickets/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: event.target.value })
    });
    const body = await res.json();

    if (res.ok) {
      loadTickets(); // redraw so the badge shows the new status
    } else {
      note.textContent = body.error || 'Update failed.';
    }
  } catch (err) {
    note.textContent = 'Could not reach the server.';
  }
});

// Staff: delete a resolved ticket
listEl.addEventListener('click', async (event) => {
  if (!event.target.classList.contains('delete-btn')) return;

  const id = event.target.dataset.id;
  const note = document.getElementById('note-' + id);

  if (!window.confirm(`Delete ticket #${id}? This cannot be undone.`)) return;

  try {
    const res = await fetch(`/api/tickets/${id}`, { method: 'DELETE' });

    if (res.status === 204) {
      loadTickets(); // the ticket is gone, so redraw the list
    } else {
      const body = await res.json();
      note.textContent = body.error || 'Delete failed.';
    }
  } catch (err) {
    note.textContent = 'Could not reach the server.';
  }
});

async function loadCurrentUser() {
  try {
    const res = await fetch('/api/me');
    currentUser = res.ok ? await res.json() : null;
  } catch (err) {
    currentUser = null;
  }
}

searchEl.addEventListener('input', loadTickets);
statusEl.addEventListener('change', loadTickets);
categoryEl.addEventListener('change', loadTickets);

loadCurrentUser().then(loadTickets);