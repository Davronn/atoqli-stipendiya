import {getDatabase} from '@netlify/database';
import {createHandler} from '../../lib/handler.mjs';
import {createRepository} from '../../lib/repository.mjs';

let handler;
export default async function(request,context) {
  try {
    handler ??= createHandler({repository:createRepository(getDatabase()),getPassword:()=>process.env.ADMIN_PASSWORD});
    return await handler(request,context);
  } catch {
    return new Response(JSON.stringify({error:'Baza hali tayyor emas. Netlify Database va deploy holatini tekshiring.'}),{
      status:503,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}
    });
  }
}
export const config={path:'/api/*'};
