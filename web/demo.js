// Deliberately a bounded simulation: no eval, Function, raw HTML or network payloads.
const key='novashop-demo-v1';
const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('');
export function createState(){return {id:id(),flags:Array.from({length:5},(_,i)=>`FLAG{${i+1}_${id()}}`),completed:0,hints:[0,0,0,0,0],evidence:[false,false,false,false,false],startedAt:Date.now(),lastActivity:Date.now(),admin:false,pendingAt:0,capture:false,cookie:id()};}
export class Demo{
 constructor(storage=globalThis.localStorage){this.storage=storage;try{this.s=JSON.parse(storage?.getItem(key));}catch{}if(!this.s||this.s.flags?.length!==5||!Array.isArray(this.s.hints))this.s=createState();this.save();}
 save(){try{this.storage?.setItem(key,JSON.stringify(this.s));}catch{}}
 state(){return {...this.s,score:this.s.completed*100-this.s.hints.reduce((a,b)=>a+b*10,0)};}
 event(i){if(this.s.completed===i-1)this.s.evidence[i-1]=true;}
 request(path,data,method='GET'){
  const s=this.s,u=new URL(path,'https://novashop.lab');let status=200,result;
  if(Date.now()-s.lastActivity>1800000&&path!=='/lab/reset')return{status:410,data:{error:'expired'}};
  if(path!=='/lab/state'&&path!=='/api/v1/capture')s.lastActivity=Date.now();
  if(path==='/lab/reset'){this.s=createState();result=this.state();}
  else if(path==='/lab/state'||path==='/lab/activity')result=this.state();
  else if(path==='/lab/hint'){if(s.completed<5)s.hints[s.completed]=Math.min(3,s.hints[s.completed]+1);result=this.state();}
  else if(path==='/lab/flag'){if(s.completed<5&&s.evidence[s.completed]&&data?.flag===s.flags[s.completed]){s.completed++;result=this.state();}else{status=422;result={error:'wrongFlag'};}}
  else if(u.pathname==='/robots.txt')result='User-agent: *\nDisallow: /backup-config/';
  else if(['/backup-config','/backup-config/'].includes(u.pathname))result={files:['.env.bak']};
  else if(u.pathname==='/backup-config/.env.bak'){this.event(1);result=`APP_ENV=training\nADMIN_EMAIL=admin@novashop.lab\nDISCOVERY_KEY=${s.flags[0]}`;}
  else if(u.pathname==='/api/v1/login'){
   if(data?.email==='admin@novashop.lab'&&/'\s*OR\s+1\s*=\s*1\s*--/i.test(data.password)){s.admin=true;this.event(2);result={role:'admin',token:'simulated-admin-token',flag:s.flags[1]};}else{status=401;result={error:'invalid_login'};}
  }
  else if(u.pathname==='/api/v1/vault-unlock'){if(!s.admin){status=401;result={error:'login_required'};}else if(data?.password==='summer2024'){this.event(3);result={flag:s.flags[2]};}else{status=401;result={error:'wrong_password'};}}
  else if(u.pathname==='/api/v1/reviews'){
   if(!s.admin){status=401;result={error:'login_required'};}else{result={saved:true};s.pendingAt=/<script>[\s\S]*fetch\(\s*['"]\/api\/v1\/collect\?cookie=['"]\s*\+\s*encodeURIComponent\(document\.cookie\)[\s\S]*<\/script>/i.test(data?.content||'')?Date.now():0;}
  }
  else if(u.pathname==='/api/v1/capture'){if(s.pendingAt&&Date.now()-s.pendingAt>=10000){s.capture=true;this.event(4);}result=s.capture?{cookie:`session_id=${s.cookie}`,flag:s.flags[3]}:{waiting:true};}
  else if(u.pathname==='/api/v1/products'){
   const q=u.searchParams.get('category')||'';
   if(/'\s+UNION\s+SELECT\s+id\s*,\s*secret\s*,\s*0\s+FROM\s+master_secrets\s*--/i.test(q)){this.event(5);result={rows:[{id:1,name:s.flags[4],price:0}]};}
   else if(q.includes("'")){status=400;result={error:'sql_error'};}
   else result={rows:[{id:1,name:'Studio headphones',price:39}]};
  }else{status=404;result={error:'notFound'};}
  this.save();return{status,data:result};
 }
}
