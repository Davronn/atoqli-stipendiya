import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';

export const scholarships = [
  'Prezident davlat stipendiyasi', 'Islom Karimov nomli stipendiya',
  'Abu Rayhon Beruniy nomli stipendiya', 'Atoqli olimlar stipendiyasi (TKTI ichki)'
];
const hash=value=>createHash('sha256').update(value).digest('hex');
const ttl=8*60*60*1000;
class InputError extends Error {}

function json(status,body,headers={}) {
  return new Response(JSON.stringify(body),{status,headers:{
    'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff',...headers
  }});
}
async function readJSON(request) {
  if(!request.headers.get('content-type')?.startsWith('application/json')) throw new InputError('JSON formatida yuboring.');
  const reader=request.body?.getReader();
  if(!reader) throw new InputError('Ma’lumotlar bo‘sh.');
  const chunks=[];let length=0;
  try {
    while(true) {
      const {done,value}=await reader.read();if(done)break;
      length+=value.byteLength;if(length>8192){await reader.cancel();throw new InputError('Ma’lumot hajmi juda katta.');}
      chunks.push(value);
    }
    const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!body||typeof body!=='object'||Array.isArray(body))throw new InputError('Ma’lumot formati noto‘g‘ri.');
    return body;
  } catch(error) {
    if(error instanceof InputError)throw error;
    throw new InputError('Ma’lumot formati noto‘g‘ri.');
  } finally {reader.releaseLock();}
}

function validate(data) {
  const result={};
  for(const [key,min,max] of [['fullName',3,120],['faculty',2,160],['group',1,40],['scholarship',1,100],['phone',7,30]]) {
    if(typeof data[key]!=='string')throw new InputError('Barcha maydonlarni to‘ldiring.');
    const value=data[key].trim().replace(/\s+/g,' ');
    if(value.length<min||value.length>max||/[\x00-\x1f\x7f]/.test(value))throw new InputError('Maydon uzunligi yoki qiymatini tekshiring: '+key);
    result[key]=value;
  }
  if(!scholarships.includes(result.scholarship))throw new InputError('Stipendiyani ro‘yxatdan tanlang.');
  if(!/^[+\d\s()-]+$/.test(result.phone))throw new InputError('Telefon raqamini tekshiring.');
  let digits=result.phone.replace(/\D/g,'');
  if(digits.length===9)digits='998'+digits;
  if(!/^998\d{9}$/.test(digits))throw new InputError('Telefonni +998 90 123 45 67 ko‘rinishida kiriting.');
  result.phone='+'+digits;
  return result;
}

function tokenFrom(request) {
  const match=request.headers.get('cookie')?.match(/(?:^|;\s*)tkti_session=([A-Za-z0-9_-]{43})(?:;|$)/);
  return match?.[1]||'';
}
function cookie(request,token,expire=false) {
  return 'tkti_session='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(expire?0:28800)
    +(new URL(request.url).protocol==='https:'?'; Secure':'');
}

export function createHandler({repository,getPassword,now=Date.now,log=console.error}) {
  return async function handle(request,context={}) {
    const url=new URL(request.url),path=url.pathname.replace(/\/$/,'');
    const method=request.method;
    if(!['GET','POST','DELETE'].includes(method))return json(405,{error:'Bu amal qo‘llab-quvvatlanmaydi.'},{Allow:'GET, POST, DELETE'});
    if(method!=='GET') {
      const origin=request.headers.get('origin');
      if(request.headers.get('sec-fetch-site')==='cross-site'||(origin&&origin!==url.origin))return json(403,{error:'So‘rov manbasi ruxsat etilmagan.'});
    }
    try {
      const password=getPassword();
      if(typeof password!=='string'||password.length<12||password.length>200)
        return json(503,{error:'Administrator sayt sozlamalarini yakunlashi kerak.'});
      const fingerprint=hash('tkti-admin-v1:'+password);
      const time=now();
      const token=tokenFrom(request);
      const authenticated=async()=>!!token&&repository.hasSession(hash(token),fingerprint,time);
      const limited=async(kind,minutes,max)=> {
        const minute=Math.floor(time/60000);
        const bucket=Math.floor(minute/minutes)*minutes;
        const key=hash(kind+':'+(context.ip||'unknown'));
        return (await repository.hit(key,bucket))>max;
      };
      if(path==='/api/health'&&method==='GET') {
        await repository.health();return json(200,{ok:true});
      }
      if(path==='/api/session'&&method==='GET')return json(200,{authenticated:!!(await authenticated())});
      if(path==='/api/login'&&method==='POST') {
        if(await limited('login',5,10))return json(429,{error:'Urinishlar ko‘paydi. 5 daqiqadan so‘ng qayta urinib ko‘ring.'});
        const data=await readJSON(request);
        if(typeof data.password!=='string'||data.password.length>200||
          !timingSafeEqual(Buffer.from(hash(data.password),'hex'),Buffer.from(hash(password),'hex')))
          return json(401,{error:'Parol noto‘g‘ri.'});
        await repository.cleanup(time);
        const fresh=randomBytes(32).toString('base64url');
        await repository.addSession(hash(fresh),fingerprint,time+ttl);
        return json(200,{ok:true},{'Set-Cookie':cookie(request,fresh)});
      }
      if(path==='/api/logout'&&method==='POST') {
        if(token)await repository.removeSession(hash(token));
        return json(200,{ok:true},{'Set-Cookie':cookie(request,'',true)});
      }
      if(path==='/api/registrations'&&method==='POST') {
        const data=await readJSON(request);
        if(data.website)throw new InputError('Arizani qayta yuboring.');
        const values=validate(data);
        if(await limited('registration',60,20))return json(429,{error:'Ko‘p ariza yuborildi. Keyinroq qayta urinib ko‘ring.'});
        const date=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tashkent',day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(time)).replaceAll('/','.');
        const id=await repository.insert(values,time,date);
        if(id===null)return json(409,{error:'Bu telefon bilan ushbu stipendiyaga ariza yuborilgan.'});
        return json(201,{ok:true,id:Number(id)});
      }
      if(path==='/api/registrations'&&method==='GET') {
        if(!await authenticated())return json(401,{error:'Admin sifatida kiring.'});
        return json(200,{items:await repository.list()});
      }
      if(/^\/api\/registrations\/\d+$/.test(path)&&method==='DELETE') {
        if(!await authenticated())return json(401,{error:'Admin sifatida kiring.'});
        const id=Number(path.split('/').pop());
        if(!Number.isSafeInteger(id)||id<1)return json(400,{error:'Ariza raqami noto‘g‘ri.'});
        const removed=await repository.remove(id);
        return json(removed?200:404,removed?{ok:true}:{error:'Ariza topilmadi.'});
      }
      return json(404,{error:'Manzil topilmadi.'});
    } catch(error) {
      if(error instanceof InputError)return json(400,{error:error.message});
      // Do not log passwords, tokens, personal data or database connection details.
      log('TKTI API error', {type:error?.constructor?.name,code:error?.code||'UNKNOWN'});
      return json(503,{error:'Baza bilan aloqa o‘rnatilmadi. Keyinroq urinib ko‘ring.'});
    }
  };
}
