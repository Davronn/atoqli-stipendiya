import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const settle=()=>new Promise(resolve=>setImmediate(resolve));

function domHarness(fetch) {
  const elements=new Map();
  const el=id=>{
    if(!elements.has(id)) {
      const classes=new Set(['admin-login','admin-dashboard','admin-auth-error','admin-data-error'].includes(id)?['hidden']:[]);
      elements.set(id,{value:id==='admin-filter-scholarship'?'all':'',innerHTML:'',disabled:false,textContent:'',listeners:{},
        classList:{add:c=>classes.add(c),remove:c=>classes.delete(c),contains:c=>classes.has(c)},
        addEventListener(name,fn){this.listeners[name]=fn;},focus(){},reset(){this.wasReset=true;}});
    }
    return elements.get(id);
  };
  const context=vm.createContext({fetch,document:{hidden:false,getElementById:el,addEventListener(){},
    createElement:()=>({click(){},remove(){}}),body:{appendChild(){}}},
    setInterval(){},setTimeout(){},Blob,URL,alert(){},confirm(){return false;}});
  context.window=context;
  return {context,el};
}
const response=(body,status=200)=>({ok:status<400,status,json:async()=>body});

test('public page contains no admin entry, markup, script or session request; /admin has its own route',()=>{
  const html=read('public/index.html'),site=read('public/app.js'),admin=read('public/admin.html'),config=read('netlify.toml');
  assert.doesNotMatch(html,/openAdminAuth|admin-auth|admin-dashboard|admin\.js|Admin panel/);
  assert.doesNotMatch(site,/api\/session|api\/registrations.*GET|admin-auth|registrationsList/);
  assert.match(admin,/id="admin-auth-form"/);assert.match(admin,/name="robots" content="noindex,nofollow"/);
  assert.match(config,/from = "\/admin"\s+to = "\/admin.html"\s+status = 200/);
});

test('admin login, refresh, expiration, restoration and logout clear sensitive DOM',async()=>{
  let loggedIn=false,expired=false;const calls=[];
  const request=async(path,options={})=>{
    calls.push(path);
    if(path==='/api/session')return response({authenticated:loggedIn});
    if(path==='/api/login'){
      if(JSON.parse(options.body).password!=='test-only')return response({error:'Parol noto‘g‘ri.'},401);
      loggedIn=true;return response({ok:true});
    }
    if(path==='/api/registrations'){
      if(!loggedIn||expired)return response({error:'Admin sifatida kiring.'},401);
      return response({items:[{id:1,fullName:'Test Talaba',faculty:'SMM',group:'ATT',phone:'+998901234567',scholarship:'Prezident davlat stipendiyasi',dateString:'01.12.2026'}]});
    }
    if(path==='/api/logout'){loggedIn=false;return response({ok:true});}
    throw Error(path);
  };
  const app=domHarness(request);
  vm.runInContext(read('public/admin.js'),app.context);await settle();
  assert.equal(app.el('admin-login').classList.contains('hidden'),false);
  assert.equal(app.el('admin-dashboard').classList.contains('hidden'),true);
  assert.deepEqual(calls,['/api/session']);
  app.el('admin-password-input').value='incorrect';
  await app.el('admin-auth-form').listeners.submit({preventDefault(){}});
  assert.equal(app.el('admin-auth-error').classList.contains('hidden'),false);
  app.el('admin-password-input').value='test-only';
  await app.el('admin-auth-form').listeners.submit({preventDefault(){}});
  assert.equal(app.el('admin-login').classList.contains('hidden'),true);
  assert.equal(app.el('admin-password-input').value,'');
  assert.match(app.el('admin-table-body').innerHTML,/Test Talaba/);
  const restored=domHarness(request);
  vm.runInContext(read('public/admin.js'),restored.context);await settle();
  assert.equal(restored.el('admin-dashboard').classList.contains('hidden'),false);
  expired=true;await restored.context.refreshRegistrations();
  assert.equal(restored.el('admin-dashboard').classList.contains('hidden'),true);
  assert.equal(restored.el('admin-table-body').innerHTML,'');
  expired=false;
  await app.context.logoutAdmin();
  assert.equal(app.el('admin-dashboard').classList.contains('hidden'),true);
  assert.equal(app.el('admin-stats-grid').innerHTML,'');
});

test('public registration still submits correctly without any admin DOM',async()=>{
  let sent;
  const app=domHarness(async(path,options)=>{sent={path,payload:JSON.parse(options.body)};return response({ok:true,id:42});});
  for(const [id,value] of Object.entries({'reg-fullname':'Test Talaba','reg-faculty':'SMM','reg-group':'ATT','reg-scholarship':'Prezident davlat stipendiyasi','reg-phone':'+998901234567'}))app.el(id).value=value;
  vm.runInContext(read('public/app.js'),app.context);
  await app.el('registration-form').listeners.submit({preventDefault(){},target:app.el('registration-form')});
  assert.equal(sent.path,'/api/registrations');assert.equal(sent.payload.fullName,'Test Talaba');
  assert.equal(app.el('registration-form').wasReset,true);
  assert.match(app.el('reg-feedback').textContent,/42/);
});
