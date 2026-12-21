// Turnstile switch check: off = no Cloudflare script and no captcha_token; on = token sent. Usage: (python3 -m http.server 8124 &) ; node tests/captcha-switch.js
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();let fails=0;
async function run(captcha){
 const c=await b.newContext();const p=await c.newPage();const bodies=[],cf=[];
 await p.addInitScript(k=>{window.NP_CFG={url:"https://t.supabase.co",key:"k"};if(k)window.NP_CFG.captcha=k;},captcha);
 await p.route('**/auth/v1/otp**',r=>{bodies.push(JSON.parse(r.request().postData()));r.fulfill({status:200,body:'{}',contentType:'application/json'})});
 await p.route('https://challenges.cloudflare.com/**',r=>{cf.push(1);r.fulfill({contentType:'text/javascript',body:'window.turnstile={render:function(d,o){setTimeout(function(){o.callback("TOK123")},50);return 1},remove:function(){}}'})});
 await p.goto('http://localhost:8124/index.html');await p.waitForTimeout(1500);
 p.on('pageerror',e=>console.log('pageerror',String(e).slice(0,150)));await p.evaluate(()=>{var i=document.getElementById('intro');i&&i.click()});await p.waitForTimeout(1200);await p.evaluate(()=>openAcct());await p.waitForTimeout(600);await p.evaluate(()=>{document.getElementById('acctEmail').value='a@b.com'});await p.evaluate(()=>document.querySelector('[data-a=send]').click());await p.waitForTimeout(1500);
 return {bodies,cf:cf.length};}
let r=await run(null);console.log('off:',JSON.stringify(r));if(r.cf||r.bodies[0].gotrue_meta_security||!r.bodies.length)fails++;
r=await run('0xKEY');console.log('on:',JSON.stringify(r));if(!r.cf||!r.bodies[0]||r.bodies[0].gotrue_meta_security.captcha_token!=='TOK123')fails++;
console.log(fails?'FAIL':'OK');await b.close()})();
