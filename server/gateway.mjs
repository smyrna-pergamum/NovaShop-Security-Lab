import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {serve,json,body,secret} from './common.mjs';
const root=resolve('dist'),engine=process.env.ENGINE_URL||'http://engine:4101',target=process.env.TARGET_URL||'http://target:4102';
const engineRoutes=new Set(['/lab/state','/lab/flag','/lab/hint','/lab/reset','/lab/activity']);
const targetRoutes=new Set(['/robots.txt','/backup-config','/backup-config/','/backup-config/.env.bak','/api/v1/login','/api/v1/vault-unlock','/api/v1/reviews','/api/v1/capture','/api/v1/products']);
serve(async(req,res,url)=>{
 const host=(req.headers.host||'').split(':')[0];if(!['localhost','127.0.0.1','gateway'].includes(host))return json(res,403,{error:'host_not_allowed'});
 if(req.headers.origin&&req.headers.origin!==`http://${req.headers.host}`)return json(res,403,{error:'origin_not_allowed'});
 const p=url.pathname;
 res.setHeader('x-content-type-options','nosniff');res.setHeader('referrer-policy','no-referrer');
 res.setHeader('content-security-policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
 if(p==='/lab/config')return json(res,200,{mode:'docker'});
 if(engineRoutes.has(p)||targetRoutes.has(p)){
  const isEngine=engineRoutes.has(p);const method=req.method;
  if(!['GET','POST'].includes(method))return json(res,405,{error:'method_not_allowed'});
  if(method==='POST'&&req.headers['x-lab-request']!=='1')return json(res,403,{error:'request_header_required'});
  if(p!='/lab/state')await fetch(engine+'/activity',{method:'POST',headers:{'x-internal-key':secret}});
  const data=method==='POST'?await body(req):undefined;
  const headers={'content-type':'application/json',...(isEngine?{'x-internal-key':secret}:{}),...(req.headers.authorization?{authorization:req.headers.authorization}:{})};
  const upstream=(isEngine?engine+p.replace('/lab',''):target+p)+url.search;
  const r=await fetch(upstream,{method,headers,body:data?JSON.stringify(data):undefined});
  if(p==='/lab/reset'&&r.ok)await fetch(target+'/internal/reset',{method:'POST',headers:{'x-internal-key':secret}});
  res.writeHead(r.status,{'content-type':r.headers.get('content-type')||'application/json','cache-control':'no-store'});return res.end(await r.text());
 }
 if(p.startsWith('/lab/')||p.startsWith('/api/')||p.startsWith('/internal/')||p.startsWith('/bot/'))return json(res,404,{error:'not_found'});
 const path=resolve(root,'.'+decodeURIComponent(p==='/'?'/index.html':p));if(!path.startsWith(root+sep))return json(res,403,{error:'forbidden'});
 try{const data=await readFile(path);res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2'})[extname(path)]||'application/octet-stream'});res.end(data);}catch{json(res,404,{error:'not_found'});}
},Number(process.env.PORT||4100));
