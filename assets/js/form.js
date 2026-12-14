const form = document.querySelector('[data-web3form]');
if (form) {
  const status = form.querySelector('.form__status');
  const button = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    button.disabled = true;
    status.dataset.state = '';
    status.textContent = 'Sending…';
    try {
      const res = await fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new FormData(form),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      form.reset();
      status.dataset.state = 'success';
      status.textContent = 'Thanks! I’ll get back to you soon.';
    } catch {
      status.dataset.state = 'error';
      status.textContent = `Something went wrong. Please email me at ${form.dataset.email} instead.`;
    } finally {
      button.disabled = false;
    }
  });
}