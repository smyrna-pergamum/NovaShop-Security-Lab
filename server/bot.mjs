import {chromium} from 'playwright';
const origin=process.env.TARGET_URL||'http://target:4102';
let browser;
try{browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage']});}catch(e){console.log('Review bot unavailable: '+e.message);process.exit(0);}
async function visit(){const context=await browser.newContext({extraHTTPHeaders:{'x-internal-key':process.env.INTERNAL_KEY},serviceWorkers:'block'});
 await context.route('**/*',route=>{const u=new URL(route.request().url());return u.origin===origin&&['/bot/reviews','/api/v1/collect'].includes(u.pathname)?route.continue():route.abort();});
 const page=await context.newPage();try{await page.goto(origin+'/bot/reviews',{waitUntil:'load',timeout:5000});await page.waitForTimeout(1000);}catch(e){console.log('Review visit pending');}finally{await context.close();}}
await visit();setInterval(visit,10000);process.on('SIGTERM',async()=>{await browser.close();process.exit(0);});
