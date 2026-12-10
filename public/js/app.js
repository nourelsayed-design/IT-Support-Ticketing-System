const listEl = document.getElementById('ticket-list');
const searchEl = document.getElementById('search');
const statusEl = document.getElementById('status');
const categoryEl = document.getElementById('category');

// Escape text so ticket content can't inject HTML into the page
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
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

searchEl.addEventListener('input', loadTickets);
statusEl.addEventListener('change', loadTickets);
categoryEl.addEventListener('change', loadTickets);

loadTickets();