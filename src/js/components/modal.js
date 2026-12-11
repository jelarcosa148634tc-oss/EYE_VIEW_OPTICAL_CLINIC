import './ui.css';

export function openModal({ title, message = '', html, tone = 'info', confirmText = 'OK', cancelText, wide }) {
  const icons = { info: 'info-circle', success: 'check-circle', warning: 'exclamation-triangle', danger: 'exclamation-octagon' };
  const dialog = document.createElement('dialog');
  dialog.className = `app-modal ${tone}${wide ? ' wide' : ''}`;
  dialog.innerHTML = `
    <form method="dialog">
      <div class="app-modal-head"><i class="bi bi-${icons[tone]}"></i><h2></h2></div>
      <div class="app-modal-body"></div>
      <div class="app-modal-actions">
        ${cancelText ? '<button class="btn btn-light" value="cancel"></button>' : ''}
        <button class="btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}" value="ok" autofocus></button>
      </div>
    </form>`;
  dialog.querySelector('h2').textContent = title;
  const body = dialog.querySelector('.app-modal-body');
  if (html) body.innerHTML = html; // pass only escaped markup
  else body.textContent = message;
  dialog.querySelector('[value="ok"]').textContent = confirmText;
  if (cancelText) dialog.querySelector('[value="cancel"]').textContent = cancelText;
  document.body.append(dialog);
  dialog.showModal();
  return new Promise(resolve => dialog.addEventListener('close', () => {
    dialog.remove();
    resolve(dialog.returnValue === 'ok');
  }, { once: true }));
}

export function showAlert(message) {
  const text = String(message);
  const [title, tone] = /^unable|error|failed/i.test(text) ? ['Something went wrong', 'danger']
    : /success|updated\.$/i.test(text) ? ['Done', 'success']
    : /^order:/i.test(text) ? ['Order details', 'info']
    : ['Please check', 'warning'];
  return openModal({ title, tone, message: text });
}

export function showConfirm(message, options = {}) {
  return openModal({ title: 'Please confirm', tone: 'warning', confirmText: 'Confirm', cancelText: 'Cancel', message, ...options });
}
