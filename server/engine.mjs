import {mkdirSync,existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
import {serve,json,body,secret,equal,token} from './common.mjs';
const dir=process.env.DATA_DIR||'/data';mkdirSync(dir,{recursive:true});const file=dir+'/state.json';
export function fresh(){return {id:token(),flags:Array.from({length:5},(_,i)=>`FLAG{${i+1}_${token()}}`),completed:0,hints:[0,0,0,0,0],evidence:[false,false,false,false,false],lastActivity:Date.now(),startedAt:Date.now()};}
let s=existsSync(file)?JSON.parse(readFileSync(file)):fresh();
const save=()=>{writeFileSync(file+'.tmp',JSON.stringify(s),{mode:0o600});renameSync(file+'.tmp',file);};
function publicState(){return {id:s.id,completed:s.completed,hints:s.hints,score:s.completed*100-s.hints.reduce((a,b)=>a+b*10,0),startedAt:s.startedAt,lastActivity:s.lastActivity};}
save();
serve(async(req,res,url)=>{
 if(!equal(req.headers['x-internal-key']||'',secret))return json(res,403,{error:'forbidden'});
 if(url.pathname==='/internal/state')return json(res,200,{...s,...publicState()});
 if(url.pathname==='/activity'){s.lastActivity=Date.now();save();return json(res,200,{ok:true});}
 if(url.pathname==='/state')return json(res,200,publicState());
 const data=await body(req);
 if(url.pathname==='/reset'&&req.method==='POST'){s=fresh();save();return json(res,200,publicState());}
 if(url.pathname==='/event'&&req.method==='POST'){if(data.step===s.completed+1)s.evidence[data.step-1]=true;save();return json(res,200,{ok:true});}
 if(url.pathname==='/hint'&&req.method==='POST'){if(s.completed>=5)return json(res,409,{error:'complete'});s.hints[s.completed]=Math.min(3,s.hints[s.completed]+1);save();return json(res,200,publicState());}
 if(url.pathname==='/flag'&&req.method==='POST'){
  if(s.completed>=5)return json(res,409,{error:'complete'});
  if(!s.evidence[s.completed]||!equal(data.flag||'',s.flags[s.completed]))return json(res,422,{error:'wrong_flag'});
  s.completed++;save();return json(res,200,publicState());
 }
 return json(res,404,{error:'not_found'});
},Number(process.env.PORT||4101));
