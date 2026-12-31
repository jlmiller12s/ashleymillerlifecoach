(() => {
  const form = document.querySelector('#ve-form');
  const button = form.querySelector('button');
  const status = document.querySelector('#ve-status');
  const thanks = document.querySelector('#thanks');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    status.textContent = 'Signing you up…';
    try {
      const fields = new FormData(form);
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: fields.get('firstName'), email: fields.get('email'),
          consent: fields.has('consent'), website: fields.get('website')
        })
      });
      const data = await response.json();
      if (!response.ok || data.ok !== true) {
        status.textContent = data.message || 'Please try again in a few minutes.';
        if (response.status === 409) document.querySelector('#ve-help').hidden = false;
        return;
      }
      form.reset();
      document.querySelector('#join').hidden = true;
      thanks.hidden = false;
      thanks.querySelector('h2').focus();
    } catch {
      status.textContent = 'We couldn’t confirm your signup. Check your connection and try again.';
    } finally {
      button.disabled = false;
    }
  });
})();
