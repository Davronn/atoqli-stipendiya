import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createRepository} from '../lib/repository.mjs';
import {createHandler,scholarships} from '../lib/handler.mjs';

// Run the real repository SQL against SQLite for request-level checks.
// Only SERIAL syntax is adapted. This does not replace a live Postgres check.
function setup() {
  const db=new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../netlify/database/migrations/0001_create_tkti.sql',import.meta.url),'utf8')
    .replace('id SERIAL PRIMARY KEY','id INTEGER PRIMARY KEY AUTOINCREMENT'));
  const client={sql:async(parts,...values)=>db.prepare(parts.join('?')).all(...values)};
  const repository=createRepository(client);
  let clock=Date.parse('2026-12-01T20:30:00Z'),password='TestsOnly-NotARealPassword';
  const options={repository,getPassword:()=>password,now:()=>clock,log:()=>{}};
  let handler=createHandler(options);
  const request=async(path,method='GET',body,cookie='',headers={},ip='127.0.0.1')=> {
    const response=await handler(new Request('https://test.netlify.app'+path,{
      method,headers:{'Content-Type':'application/json',Cookie:cookie,...headers},
      ...(body===undefined?{}:{body:JSON.stringify(body)})
    }),{ip});
    return {status:response.status,body:await response.json(),cookie:response.headers.get('set-cookie')};
  };
  const login=async()=>{
    const response=await request('/api/login','POST',{password});assert.equal(response.status,200);
    assert.match(response.cookie,/HttpOnly/);assert.match(response.cookie,/Secure/);
    return response.cookie.split(';')[0];
  };
  return {db,request,login,coldStart:()=>{handler=createHandler(options);},advance:ms=>{clock+=ms;},rotate:()=>{password+='New';}};
}
const registration={fullName:'Test Talaba',faculty:'SMM',group:'ATT-21',phone:'+998 90 123 45 67',scholarship:scholarships[0]};

test('cloud-style lifecycle: sessions survive new handler, duplicate protection, protected reads/deletes, logout',async()=>{
  const app=setup();try {
    assert.equal((await app.request('/api/health')).status,200);
    assert.equal((await app.request('/api/registrations')).status,401);
    assert.equal((await app.request('/api/login','POST',{password:'wrong'})).status,401);
    const cookie=await app.login();
    const created=await app.request('/api/registrations','POST',registration);
    assert.equal(created.status,201);assert.equal(created.body.id,1);
    assert.equal((await app.request('/api/registrations','POST',registration)).status,409);
    app.coldStart();
    const listed=await app.request('/api/registrations','GET',undefined,cookie);
    assert.equal(listed.body.items.length,1);
    assert.equal(listed.body.items[0].phone,'+998901234567');
    assert.equal(listed.body.items[0].dateString,'02.12.2026');
    assert.equal((await app.request('/api/registrations/1','DELETE')).status,401);
    assert.equal((await app.request('/api/registrations/1','DELETE',undefined,cookie)).status,200);
    assert.equal((await app.request('/api/registrations','GET',undefined,cookie)).body.items.length,0);
    assert.equal((await app.request('/api/logout','POST',{},cookie)).status,200);
    app.coldStart();
    assert.equal((await app.request('/api/session','GET',undefined,cookie)).body.authenticated,false);
  }finally{app.db.close();}
});

test('validation, CSRF, wrong route/method and SQL injection input',async()=>{
  const app=setup();try {
    assert.equal((await app.request('/api/registrations','POST',registration,'',{Origin:'https://other.example'})).status,403);
    assert.equal((await app.request('/api/registrations','POST',registration,'',{'Sec-Fetch-Site':'cross-site'})).status,403);
    for(const patch of [{phone:'bad'},{scholarship:'Fake'},{fullName:'ab'},{faculty:'x'.repeat(161)},{website:'spam'}])
      assert.equal((await app.request('/api/registrations','POST',{...registration,...patch})).status,400);
    assert.equal((await app.request('/api/registrations','POST',Array(50).fill('x'))).status,400);
    assert.equal((await app.request('/api/registrations','POST',{...registration,fullName:'x'.repeat(9000)})).status,400);
    assert.equal((await app.request('/api/no-such-path')).status,404);
    assert.equal((await app.request('/api/health','PUT',{})).status,405);
    const attack="Robert'); DROP TABLE tkti_registrations;--";
    assert.equal((await app.request('/api/registrations','POST',{...registration,fullName:attack})).status,201);
    const cookie=await app.login();
    const rows=(await app.request('/api/registrations','GET',undefined,cookie)).body.items;
    assert.equal(rows[0].fullName,attack);
  }finally{app.db.close();}
});

test('rate limit persists across cold start; expiration and password rotation revoke sessions',async()=>{
  const app=setup();try {
    let cookie=await app.login();
    app.advance(8*3600000+1);
    assert.equal((await app.request('/api/session','GET',undefined,cookie)).body.authenticated,false);
    cookie=await app.login();app.rotate();
    assert.equal((await app.request('/api/registrations','GET',undefined,cookie)).status,401);
    for(let i=0;i<10;i++) {
      app.coldStart();
      assert.equal((await app.request('/api/login','POST',{password:'incorrect'},'',{},'other-ip')).status,401);
    }
    assert.equal((await app.request('/api/login','POST',{password:'incorrect'},'',{},'other-ip')).status,429);
  }finally{app.db.close();}
});

test('missing configuration and unavailable database fail without leaking secrets',async()=>{
  const request=()=>new Request('https://test.netlify.app/api/health');
  const missing=createHandler({repository:{},getPassword:()=>'',log:()=>{}});
  assert.equal((await missing(request())).status,503);
  const broken=createHandler({repository:{health(){throw Error('postgres://secret-url');}},getPassword:()=>registration.fullName+'secret',log:()=>{}});
  const response=await broken(request());assert.equal(response.status,503);
  assert.ok(!(await response.text()).includes('secret-url'));
});

test('frontend escapes names, filters rows and escapes CSV formulas',async()=>{
  const elements=new Map();let downloaded;
  const el=id=>{
    if(!elements.has(id))elements.set(id,{value:id==='admin-filter-scholarship'?'all':'',innerHTML:'',addEventListener(){},classList:{contains:()=>true,add(){},remove(){}},focus(){}});
    return elements.get(id);
  };
  const context=vm.createContext({document:{getElementById:el,addEventListener(){},createElement:()=>({click(){},remove(){}}),body:{appendChild(){}}},
    setInterval(){},setTimeout(fn){fn();},URL:{createObjectURL(blob){downloaded=blob;return 'blob:test';},revokeObjectURL(){}},Blob,
    fetch:async()=>({ok:true,json:async()=>({authenticated:false})}),alert(){}});
  context.window=context;
  vm.runInContext(readFileSync(new URL('../public/admin.js',import.meta.url),'utf8'),context);
  vm.runInContext(`registrationsList=[{id:1,fullName:'<img src=x onerror=alert(1)>',faculty:'=1+1',group:'ATT',scholarship:'${scholarships[0]}',phone:'+998901234567',dateString:'01.12.2026'}];renderAdminTable();exportRegistrationsCSV();`,context);
  assert.ok(!el('admin-table-body').innerHTML.includes('<img'));
  assert.match(el('admin-table-body').innerHTML,/&lt;img/);
  assert.ok((await downloaded.text()).includes("'=1+1"));
  el('admin-search').value='no-match';context.renderAdminTable();
  assert.match(el('admin-table-body').innerHTML,/Mos ariza|Admin sifatida/);
});
