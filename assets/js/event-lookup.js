const form = document.querySelector('[data-lookup]');
if (form) {
  const status = form.querySelector('.form__status');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = form.querySelector('#code').value.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    const url = `${form.dataset.base}${code}/`;
    status.dataset.state = '';
    status.textContent = 'Searching…';
    try {
      const res = await fetch(url, { method: 'HEAD' });
      if (res.ok) { location.href = url; return; }
    } catch {}
    status.dataset.state = 'error';
    status.textContent = 'Code not found. Please check it and try again.';
  });
}