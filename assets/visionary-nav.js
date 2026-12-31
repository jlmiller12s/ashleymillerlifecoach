(() => {
  const header = document.querySelector('.am-header');
  if (!header) return;
  const toggle = header.querySelector('.am-toggle');
  const resources = header.querySelector('.am-resources');
  const summary = resources.querySelector('summary');
  const mobile = matchMedia('(max-width: 1000px)');
  function close() {
    resources.open = false;
    toggle.setAttribute('aria-expanded', 'false');
  }
  toggle.addEventListener('click', () => {
    if (toggle.getAttribute('aria-expanded') === 'true') close();
    else toggle.setAttribute('aria-expanded', 'true');
  });
  function dismiss(event) {
    if (!resources.contains(event.target)) resources.open = false;
    if (!header.contains(event.target) || event.target.closest('.am-brand')) close();
  }
  document.addEventListener('click', dismiss);
  document.addEventListener('focusin', dismiss);
  header.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' && event.target === summary) {
      event.preventDefault();
      resources.open = true;
      resources.querySelector('a').focus();
    }
    if (event.key !== 'Escape') return;
    if (resources.open) {
      resources.open = false;
      summary.focus();
    } else if (mobile.matches) {
      close();
      toggle.focus();
    }
  });
  header.querySelector('nav').addEventListener('click', event => {
    if (event.target.closest('a')) close();
  });
  mobile.addEventListener('change', close);
})();
