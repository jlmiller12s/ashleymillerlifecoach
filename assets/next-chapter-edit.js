(() => {
  const form = document.querySelector('form[data-edition], form[data-edit-action]');
  if (!form) return;
  const token = location.hash.slice(1);
  if (form.dataset.editAction) history.replaceState(null, '', location.pathname);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const button = form.querySelector('button');
    const status = form.querySelector('[role="status"]');
    button.disabled = true;
    status.textContent = 'One moment…';
    try {
      const data = new FormData(form);
      const body = form.dataset.editAction ? {action:form.dataset.editAction, token} : {
        resource: form.dataset.edition, firstName:data.get('firstName'), lastName:data.get('lastName'), email:data.get('email'),
        consent:data.get('consent') === 'on', website:data.get('website'),
      };
      const response = await fetch('/api/freebies', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      const result = await response.json();
      if (!response.ok) throw Error(result.message || 'Please try again shortly.');
      status.textContent = form.dataset.editAction === 'confirm' ? 'Your complimentary edition is on its way. Check your inbox, including your spam or promotions folder.' : form.dataset.editAction === 'unsubscribe' ? 'You’re unsubscribed from Ashley’s email community.' : 'Check your inbox! Confirm your email using the link we just sent, and your complimentary edition will follow. Already subscribed? Confirm this request to receive another copy.';
      if (!form.dataset.editAction) form.reset();
      button.hidden = true;
    } catch (error) {
      status.textContent = error.message || 'We couldn’t connect. Please try again.';
      button.disabled = false;
    }
  });
})();
