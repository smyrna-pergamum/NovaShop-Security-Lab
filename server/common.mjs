import http from 'node:http';
import {randomBytes,createHmac,timingSafeEqual} from 'node:crypto';
export const token=()=>randomBytes(18).toString('hex');
export const secret=process.env.INTERNAL_KEY||'local-test-only';
export function json(res,status,data){res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(data));}
export function equal(a,b){const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&timingSafeEqual(x,y);}
export async function body(req){let raw='';for await(const c of req){raw+=c;if(raw.length>16384)throw Error('Body too large');}return raw?JSON.parse(raw):{};}
export function serve(handler,port){return http.createServer(async(req,res)=>{try{await handler(req,res,new URL(req.url,'http://lab'));}catch(e){if(!res.headersSent)json(res,400,{error:'invalid_request'});else res.end();}}).listen(port,'0.0.0.0');}
export function sign(payload,key){const p=[Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url'),Buffer.from(JSON.stringify(payload)).toString('base64url')].join('.');return p+'.'+createHmac('sha256',key).update(p).digest('base64url');}
export function verify(jwt,key){try{const [a,b,c]=jwt.split('.');const sig=createHmac('sha256',key).update(a+'.'+b).digest('base64url');if(!equal(sig,c))return null;const p=JSON.parse(Buffer.from(b,'base64url'));return p.exp>Date.now()/1000?p:null;}catch{return null;}}
