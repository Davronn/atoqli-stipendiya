'use strict';
let registrationsList = [];
let adminActive = false;
let refreshing = false;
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
    if (response.status === 401) {adminActive = false; registrationsList = []; renderAdminTable();}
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
    if(adminActive) await refreshRegistrations();
  } catch(error) {feedback(error.message === 'Failed to fetch' ? 'Server bilan aloqa yo‘q. Internet aloqasini tekshiring.' : error.message, false);}
  finally {button.disabled = false; button.textContent = 'Ro‘yxatdan o‘tish va yuborish';}
});

$('admin-auth-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.target.querySelector('button[type="submit"]');
  button.disabled = true; $('admin-auth-error').classList.add('hidden');
  try {
    await api('/api/login', {method: 'POST', body: JSON.stringify({password: $('admin-password-input').value})});
    adminActive = true; $('admin-password-input').value = '';
    closeAdminAuth();
    $('admin-dashboard-modal').classList.remove('hidden');
    $('admin-dashboard-modal').classList.add('flex');
    await refreshRegistrations();
  } catch(error) {
    $('admin-auth-error').textContent = error.message;
    $('admin-auth-error').classList.remove('hidden');
  } finally {button.disabled = false;}
});

window.logoutAdmin = async function() {
  try {
    await api('/api/logout', {method: 'POST', body: '{}'});
    adminActive = false; registrationsList = []; renderAdminTable(); closeAdminDashboard();
  } catch(error) {alert(error.message);}
};

async function refreshRegistrations() {
  if(refreshing || !adminActive) return;
  refreshing = true;
  try {registrationsList = (await api('/api/registrations')).items; renderAdminTable();}
  catch(error) {
    $('admin-table-body').innerHTML = '<tr><td colspan="8" class="py-8 text-center text-rose-600">' + escapeHtml(error.message) + '</td></tr>';
  } finally {refreshing = false;}
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}

function filteredRegistrations() {
  const search = $('admin-search').value.toLocaleLowerCase();
  const scholarship = $('admin-filter-scholarship').value;
  return registrationsList.filter(row => (scholarship === 'all' || row.scholarship === scholarship)
    && [row.fullName, row.faculty, row.group, row.phone, row.scholarship].join(' ').toLocaleLowerCase().includes(search));
}

window.renderAdminTable = function() {
  const names = ['Prezident davlat stipendiyasi','Islom Karimov nomli stipendiya','Abu Rayhon Beruniy nomli stipendiya','Atoqli olimlar stipendiyasi (TKTI ichki)'];
  const stats = [['Jami arizalar', registrationsList.length], ...names.map((name,i) => [
    ['Prezident','I. Karimov','A.R. Beruniy','Atoqli olimlar'][i], registrationsList.filter(r=>r.scholarship===name).length])];
  $('admin-stats-grid').innerHTML = stats.map(([name,count]) => '<div class="rounded-xl border border-slate-200 bg-white p-2.5"><p class="text-[11px] text-slate-500">'+name+'</p><p class="text-lg font-black text-slate-900">'+count+'</p></div>').join('');
  const rows = filteredRegistrations();
  $('admin-table-body').innerHTML = rows.length ? rows.map((row,i) => '<tr class="hover:bg-slate-50">'
    +'<td class="px-3 py-2.5 text-slate-500">'+(i+1)+'</td>'
    +'<td class="px-3 py-2.5 font-bold">'+escapeHtml(row.fullName)+'</td>'
    +'<td class="px-3 py-2.5">'+escapeHtml(row.faculty)+'</td>'
    +'<td class="px-3 py-2.5">'+escapeHtml(row.group)+'</td>'
    +'<td class="px-3 py-2.5"><span class="rounded-lg bg-blue-50 px-2 py-1 text-blue-800">'+escapeHtml(row.scholarship)+'</span></td>'
    +'<td class="px-3 py-2.5">'+escapeHtml(row.phone)+'</td>'
    +'<td class="px-3 py-2.5">'+escapeHtml(row.dateString)+'</td>'
    +'<td class="px-3 py-2.5 text-right"><button type="button" data-delete="'+Number(row.id)+'" class="rounded-lg bg-rose-50 px-2.5 py-1 font-bold text-rose-600">O‘chirish</button></td></tr>').join('')
    : '<tr><td colspan="8" class="py-8 text-center text-slate-400">'+(adminActive?'Mos ariza topilmadi.':'Admin sifatida kiring.')+'</td></tr>';
};

$('admin-table-body').addEventListener('click', async event => {
  const button = event.target.closest('[data-delete]');
  if(!button || !confirm('Ushbu arizani o‘chirmoqchimisiz?')) return;
  button.disabled = true;
  try {await api('/api/registrations/'+button.dataset.delete, {method:'DELETE'}); await refreshRegistrations();}
  catch(error) {alert(error.message); button.disabled = false;}
});

window.exportRegistrationsCSV = function() {
  const items = filteredRegistrations();
  if(!items.length) {alert('Yuklab olish uchun ariza topilmadi.'); return;}
  const rows = [['T/r','Ism va familiya','Fakultet','Guruh','Stipendiya turi','Telefon','Sana'],
    ...items.map((r,i)=>[i+1,r.fullName,r.faculty,r.group,r.scholarship,r.phone,r.dateString])];
  const cell = value => {
    let text = String(value ?? '');
    if(/^[\s]*[=+\-@]/.test(text)) text = "'"+text;
    return '"'+text.replace(/"/g,'""')+'"';
  };
  const csv = '\uFEFF'+rows.map(row=>row.map(cell).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], {type:'text/csv;charset=utf-8;'}));
  const link = document.createElement('a'); link.href = url; link.download = 'TKTI_Nomzodlar_'+new Date().toISOString().slice(0,10)+'.csv';
  document.body.appendChild(link); link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
};

document.addEventListener('keydown', event => {
  if(event.key === 'Escape') {closeRulesModal(); closeAdminAuth(); closeAdminDashboard();}
});
for(const id of ['rules-modal','admin-auth-modal','admin-dashboard-modal']) {
  $(id).addEventListener('click', event => {if(event.target === $(id)) {$(id).classList.add('hidden'); $(id).classList.remove('flex');}});
}
api('/api/session').then(result => {adminActive=result.authenticated; if(adminActive) refreshRegistrations();}).catch(()=>{});
setInterval(()=>{if(adminActive && !$('admin-dashboard-modal').classList.contains('hidden')) refreshRegistrations();},15000);
