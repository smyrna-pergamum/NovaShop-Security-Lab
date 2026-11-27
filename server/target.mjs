// Intentionally vulnerable, synthetic data only. Never expose this service publicly.
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {serve,json,body,secret,equal,token,sign,verify} from './common.mjs';
const engine=process.env.ENGINE_URL||'http://engine:4101';
async function call(path,data){const r=await fetch(engine+path,{method:data?'POST':'GET',headers:{'x-internal-key':secret,'content-type':'application/json'},body:data?JSON.stringify(data):undefined});return r.json();}
const dir=process.env.DATA_DIR||'/data';mkdirSync(dir,{recursive:true});
const db=new DatabaseSync(dir+'/shop.sqlite');let state;let captured=null;let cookie;let jwtKey;
async function reset(){
 state=await call('/internal/state');captured=null;cookie=token();jwtKey=token();
 db.exec('DROP TABLE IF EXISTS users; DROP TABLE IF EXISTS products; DROP TABLE IF EXISTS reviews; DROP TABLE IF EXISTS master_secrets; CREATE TABLE users(id INTEGER PRIMARY KEY,email TEXT,password TEXT,role TEXT); CREATE TABLE products(id INTEGER,name TEXT,price REAL,category TEXT); CREATE TABLE reviews(id INTEGER PRIMARY KEY,content TEXT); CREATE TABLE master_secrets(id INTEGER,secret TEXT);');
 db.prepare('INSERT INTO users VALUES(1,?,?,?)').run('admin@novashop.lab',token(),'admin');
 db.prepare('INSERT INTO master_secrets VALUES(1,?)').run(state.flags[4]);
 const insert=db.prepare('INSERT INTO products VALUES(?,?,?,?)');
 [[1,'Studio headphones',39,'tech'],[2,'Everyday backpack',24,'travel'],[3,'Ceramic mug',12,'home'],[4,'Desk lamp',29,'home'],[5,'Everyday sneakers',45,'style'],[6,'Analog watch',32,'style']].forEach(p=>insert.run(...p));
}
await reset();
const event=step=>call('/event',{step});
const auth=req=>verify((req.headers.authorization||'').replace('Bearer ',''),jwtKey)?.role==='admin';
serve(async(req,res,url)=>{
 const path=url.pathname;
 if(path==='/health')return json(res,200,{ok:true});
 if(path.startsWith('/internal/')||path==='/bot/reviews'){
  if(!equal(req.headers['x-internal-key']||'',secret))return json(res,403,{error:'forbidden'});
  if(path==='/internal/reset'){await reset();return json(res,200,{ok:true});}
  if(path==='/bot/reviews'){
   res.writeHead(200,{'content-type':'text/html','set-cookie':`session_id=${cookie}; Path=/; SameSite=Strict`,'cache-control':'no-store'});
   return res.end('<!doctype html><title>Synthetic review bot</title>'+db.prepare('SELECT content FROM reviews').all().map(r=>r.content).join('\n'));
  }
 }
 if(path==='/robots.txt'){res.writeHead(200,{'content-type':'text/plain'});return res.end('User-agent: *\nDisallow: /backup-config/');}
 if(path==='/backup-config/'||path==='/backup-config'){return json(res,200,{files:['.env.bak']});}
 if(path==='/backup-config/.env.bak'){await event(1);res.writeHead(200,{'content-type':'text/plain'});return res.end(`APP_ENV=training\nADMIN_EMAIL=admin@novashop.lab\nDISCOVERY_KEY=${state.flags[0]}\n# Synthetic lab data only`);}
 if(path==='/api/v1/login'&&req.method==='POST'){
  const {email='',password=''}=await body(req);
  try{const user=db.prepare(`SELECT * FROM users WHERE email = '${email}' AND password = '${password}'`).get();
   if(!user)return json(res,401,{error:'invalid_login'});
   await event(2);return json(res,200,{token:sign({sub:user.id,role:user.role,exp:Math.floor(Date.now()/1000)+1800},jwtKey),flag:state.flags[1],role:user.role});
  }catch{return json(res,400,{error:'sql_error'});}
 }
 if(path==='/api/v1/vault-unlock'&&req.method==='POST'){
  if(!auth(req))return json(res,401,{error:'login_required'});
  const {password}=await body(req);if(password!=='summer2024')return json(res,401,{error:'wrong_password'});
  await event(3);return json(res,200,{flag:state.flags[2],report:'Synthetic training report: no real financial data.'});
 }
 if(path==='/api/v1/reviews'&&req.method==='POST'){
  if(!auth(req))return json(res,401,{error:'login_required'});const {content=''}=await body(req);
  db.prepare('INSERT INTO reviews(content) VALUES(?)').run(String(content));return json(res,201,{saved:true});
 }
 if(path==='/api/v1/collect'){
  if(url.searchParams.get('cookie')!==`session_id=${cookie}`)return json(res,422,{error:'synthetic_cookie_required'});
  await event(4);captured={flag:state.flags[3],cookie:`session_id=${cookie}`};return json(res,200,{captured:true});
 }
 if(path==='/api/v1/capture'){if(!auth(req))return json(res,401,{error:'login_required'});return json(res,200,captured||{waiting:true});}
 if(path==='/api/v1/products'){
  const category=url.searchParams.get('category')||'tech';
  try{const rows=db.prepare(`SELECT id,name,price FROM products WHERE category = '${category}'`).all();if(rows.some(r=>r.name===state.flags[4]))await event(5);return json(res,200,{rows});}
  catch{return json(res,400,{error:'sql_error',detail:'The query returns 3 columns: id, name, price.'});}
 }
 json(res,404,{error:'not_found'});
},Number(process.env.PORT||4102));
