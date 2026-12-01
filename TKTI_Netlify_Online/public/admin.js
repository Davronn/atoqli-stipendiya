'use strict';
let registrationsList=[];
let adminActive=false;
let refreshing=false;
const $=id=>document.getElementById(id);

function showLogin() {
  adminActive=false;
  registrationsList=[];
  $('admin-dashboard').classList.add('hidden');
  $('admin-login').classList.remove('hidden');
  $('admin-table-body').innerHTML='';
  $('admin-stats-grid').innerHTML='';
  $('admin-password-input').value='';
}
function showDashboard() {
  $('admin-login').classList.add('hidden');
  $('admin-dashboard').classList.remove('hidden');
  $('admin-auth-error').classList.add('hidden');
  $('admin-password-input').value='';
}
function showError(id,message) {
  $(id).textContent=message;
  $(id).classList.remove('hidden');
}
async function api(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'same-origin', cache: 'no-store', ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers }
  });
  let body;
  try { body = await response.json(); }
  catch { throw new Error('Sayt bilan aloqa o‘rnatilmadi. Keyinroq qayta urinib ko‘ring.'); }
  if (!response.ok) {
    if (response.status === 401) showLogin();
    throw new Error(body.error || 'So‘rov bajarilmadi.');
  }
  return body;
}


$('admin-auth-form').addEventListener('submit',async event=>{
  event.preventDefault();
  const button=$('admin-login-button');
  if(button.disabled)return;
  button.disabled=true; button.textContent='Tekshirilmoqda...';
  $('admin-auth-error').classList.add('hidden');
  try {
    await api('/api/login',{method:'POST',body:JSON.stringify({password:$('admin-password-input').value})});
    adminActive=true;
    showDashboard();
    await refreshRegistrations();
  } catch(error) {showError('admin-auth-error',error.message);}
  finally {button.disabled=false;button.textContent='Kirish';}
});

window.logoutAdmin=async function() {
  const button=$('admin-logout');button.disabled=true;
  try {
    await api('/api/logout',{method:'POST',body:'{}'});
    showLogin();$('admin-password-input').focus();
  } catch(error){showError('admin-data-error',error.message);}
  finally {button.disabled=false;}
};

async function refreshRegistrations() {
  if(refreshing||!adminActive)return;
  refreshing=true;
  $('admin-data-error').classList.add('hidden');
  try {
    const result=await api('/api/registrations');
    if(!adminActive)return;
    registrationsList=result.items;
    renderAdminTable();
  } catch(error) {
    showError(adminActive?'admin-data-error':'admin-auth-error',error.message);
  } finally {refreshing=false;}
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


$('admin-refresh').addEventListener('click',()=>refreshRegistrations());
async function initAdmin() {
  try {
    const session=await api('/api/session');
    adminActive=session.authenticated===true;
    if(adminActive){showDashboard();await refreshRegistrations();}
    else showLogin();
  } catch(error){showLogin();showError('admin-auth-error',error.message);}
  finally {$('admin-loading').classList.add('hidden');}
}
initAdmin();
setInterval(()=>{if(adminActive&&!document.hidden)refreshRegistrations();},15000);
