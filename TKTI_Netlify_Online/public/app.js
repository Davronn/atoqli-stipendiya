'use strict';
const $ = id => document.getElementById(id);

async function api(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'same-origin', cache: 'no-store', ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers }
  });
  let body;
  try { body = await response.json(); }
  catch { throw new Error('Sayt bilan aloqa o‘rnatilmadi. Keyinroq qayta urinib ko‘ring.'); }
  if (!response.ok) {
    
    throw new Error(body.error || 'So‘rov bajarilmadi.');
  }
  return body;
}

function feedback(text, ok) {
  const el = $('reg-feedback');
  el.className = 'rounded-xl border p-3.5 text-sm font-medium ' +
    (ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800');
  el.textContent = text;
}

$('registration-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = $('reg-submit-btn');
  if(button.disabled) return;
  const payload = {
    fullName: $('reg-fullname').value.trim(), faculty: $('reg-faculty').value.trim(),
    group: $('reg-group').value.trim(), scholarship: $('reg-scholarship').value,
    phone: $('reg-phone').value.trim()
  };
  button.disabled = true; button.textContent = 'Saqlanmoqda...';
  try {
    const result = await api('/api/registrations', {method: 'POST', body: JSON.stringify(payload)});
    feedback('Arizangiz qabul qilindi! Ariza raqami: ' + result.id + '. Mutaxassislar siz bilan bog‘lanadi.', true);
    event.target.reset();
  } catch(error) {feedback(error.message === 'Failed to fetch' ? 'Server bilan aloqa yo‘q. Internet aloqasini tekshiring.' : error.message, false);}
  finally {button.disabled = false; button.textContent = 'Ro‘yxatdan o‘tish va yuborish';}
});


document.addEventListener('keydown', event => {
  if(event.key === 'Escape') closeRulesModal();
});
$('rules-modal').addEventListener('click', event => {
  if(event.target === $('rules-modal')) closeRulesModal();
});
