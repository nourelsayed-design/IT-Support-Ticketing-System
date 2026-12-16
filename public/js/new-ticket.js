const form = document.getElementById('ticket-form');
const messageEl = document.getElementById('message');

function showSuccess(ticket) {
  messageEl.className = 'message success';
  messageEl.textContent = `Ticket #${ticket.id} submitted. Status: ${ticket.status}.`;
  messageEl.hidden = false;
}

function showErrors(errors) {
  messageEl.className = 'message error';
  messageEl.innerHTML = '';

  const list = document.createElement('ul');
  errors.forEach(err => {
    const li = document.createElement('li');
    li.textContent = err; // textContent keeps server text from being treated as HTML
    list.appendChild(li);
  });

  messageEl.appendChild(list);
  messageEl.hidden = false;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  const data = {
    title: form.title.value,
    description: form.description.value,
    category: form.category.value,
    priority: form.priority.value
  };

  try {
    const res = await fetch('/api/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });

    const body = await res.json();

    if (res.ok) {
      showSuccess(body);
      form.reset();
    } else {
      showErrors(body.errors || [body.error || ('Something went wrong (status ' + res.status + ').')]);
    }
  } catch (err) {
    showErrors(['Could not reach the server.']);
  }
});