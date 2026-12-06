(() => {
  const form = document.querySelector('#case-access');
  const status = form.querySelector('[role="status"]');
  const field = form.querySelector('#case-password');
  const button = form.querySelector('button');
  const decode = value => Uint8Array.from(atob(value), character => character.charCodeAt(0));

  field.addEventListener('input', () => {
    field.removeAttribute('aria-invalid');
    status.textContent = '';
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!window.crypto?.subtle) {
      status.textContent = 'Open this page over HTTPS or localhost to unlock it.';
      return;
    }
    button.disabled = true;
    status.textContent = 'Unlocking…';
    try {
      const secret = await crypto.subtle.importKey('raw', new TextEncoder().encode(field.value), 'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey(
        {name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: decode(form.dataset.salt)},
        secret, {name: 'AES-GCM', length: 256}, false, ['decrypt']
      );
      const plaintext = await crypto.subtle.decrypt(
        {name: 'AES-GCM', iv: decode(form.dataset.iv)}, key, decode(form.dataset.content)
      );
      const main = form.closest('main');
      main.innerHTML = new TextDecoder().decode(plaintext);
      main.tabIndex = -1;
      main.focus();
    } catch {
      status.textContent = 'Incorrect password. Please try again.';
      field.setAttribute('aria-invalid', 'true');
      field.focus();
      field.select();
    } finally {
      button.disabled = false;
    }
  });
})();
