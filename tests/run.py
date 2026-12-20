#!/usr/bin/env python3
"""Name Pond regression suite. Usage: pip install playwright && playwright install chromium && python3 tests/run.py"""
import asyncio, json, os, subprocess, sys, time, socket, base64
from playwright.async_api import async_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
def free_port():
    s=socket.socket(); s.bind(('',0)); p=s.getsockname()[1]; s.close(); return p
PORT=free_port()
STUB="""window.__calls=[];window.__sched=[];window.__listeners={};window.Capacitor={isNativePlatform:()=>true,Plugins:{
 Haptics:{impact:o=>__calls.push('impact'),notification:o=>__calls.push('notif'),selectionChanged:()=>__calls.push('sel')},
 Preferences:{get:async()=>({value:null}),set:async o=>{}},StatusBar:{setOverlaysWebView:()=>{},setStyle:o=>__calls.push('sbstyle:'+o.style)},SplashScreen:{hide:()=>__calls.push('splash')},
 Filesystem:{writeFile:async o=>({uri:'file:///x.png'})},Share:{share:async o=>{__calls.push('share:'+(o.text||'').slice(0,12))}},
 App:{addListener:(n,f)=>{__listeners[n]=f;return Promise.resolve({remove(){}})}},
 LocalNotifications:{requestPermissions:async()=>({display:'granted'}),cancel:async()=>{},schedule:async o=>{__sched.push(...o.notifications)}}}};"""
results=[]
def check(name,ok,info=''):
    results.append((name,bool(ok),info)); print(('PASS ' if ok else 'FAIL ')+name+(' - '+str(info) if info and not ok else ''))
async def boot(b,native=False,scheme='light',reduced='no-preference',skip_intro=True):
    ctx=await b.new_context(viewport={'width':390,'height':780},is_mobile=True,has_touch=True,color_scheme=scheme,reduced_motion=reduced)
    pg=await ctx.new_page(); pg.errs=[]; pg.reqs=[]
    pg.on('pageerror',lambda e:pg.errs.append(str(e))); pg.on('request',lambda r:pg.reqs.append(r.url))
    if native: await pg.add_init_script(STUB)
    await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1200)
    if skip_intro and await pg.query_selector('#intro'):
        await pg.evaluate("document.getElementById('intro')&&document.getElementById('intro').click()"); await pg.wait_for_timeout(1400)
    return pg
async def skip_onb(pg):
    await pg.evaluate("document.querySelector('#onb [data-o=skip]')&&document.querySelector('#onb [data-o=skip]').click()"); await pg.wait_for_timeout(1500)
async def main():
    srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT)],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
      async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None)
        # data checks
        d=json.load(open(os.path.join(ROOT,'names.json')))
        nicks={(x['n'],k) for x in d for k in x.get('k',[])}
        check('data: no removed nicknames',not any(t in nicks for t in [('Sophia','Fifi'),('Tiffany','Fanny'),('Miranda','Randy'),('Richard','Dick')]))
        check('data: top-500 all have meanings',all(x.get('m') for x in d if x['r']<=500))
        # 1 core onboarding
        pg=await boot(b)
        check('onboarding: 5 core steps',await pg.evaluate("document.querySelectorAll('.odots i').length")==5)
        await pg.click('#onb [data-o=next]'); await pg.click('#onb [data-o=gender][data-v=girl]'); await pg.click('#onb [data-o=next]')
        await pg.click('#onb [data-o=vibe][data-v=gentle]'); await pg.click('#onb [data-o=next]'); await pg.wait_for_timeout(300)
        await pg.click('#onb [data-o=refine]'); await pg.wait_for_timeout(300)
        check('onboarding: refine extends steps',await pg.evaluate("document.querySelectorAll('.odots i').length")==9)
        for _ in range(4): await pg.click('#onb [data-o=next]'); await pg.wait_for_timeout(250)
        await pg.wait_for_timeout(1800)
        check('onboarding: picks shown',await pg.evaluate("document.querySelectorAll('#onb [data-o=pick]').length")>=6)
        await pg.click('#onb [data-o=next]'); await pg.wait_for_timeout(3500)
        n=await pg.evaluate("document.querySelectorAll('.bub').length")
        check('onboarding: pond seeded',n>=6,n)
        check('no script errors (onboarding)',not pg.errs,pg.errs)
        ext=[r for r in pg.reqs if f'localhost:{PORT}' not in r and not r.startswith('data:')]
        check('offline: zero external requests',not ext,ext)
        tx=await pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--tx')")
        check('dynamic type: --tx set',float(tx or 0)>=1,tx)
        # 2 native features
        pg=await boot(b,native=True); await skip_onb(pg)
        await pg.evaluate("document.querySelectorAll('.bub')[0].click()"); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('#detail [data-act=keep]').click()"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('#detail [data-act=vote][data-w=a][data-v=love]').click()"); await pg.wait_for_timeout(200)
        await pg.evaluate("document.querySelector('#detail [data-act=vote][data-w=b][data-v=love]').click()"); await pg.wait_for_timeout(500)
        calls=await pg.evaluate('window.__calls'); check('haptics fire (select/keep/match)',calls.count('notif')>=3,calls)
        await pg.evaluate("document.querySelector('#detail [data-act=close]').click()"); await pg.wait_for_timeout(400)
        await pg.evaluate("document.getElementById('fab').click()"); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('#menu [data-m=mtab][data-v=kept]').click()"); await pg.wait_for_timeout(400)
        await pg.evaluate("document.querySelector('#menu [data-m=mycode]').click()"); await pg.wait_for_timeout(300)
        code=await pg.evaluate("document.getElementById('codeOut').value"); check('partner code generated',code.startswith('BNP1.'))
        await pg.evaluate("document.querySelector('[data-m=sharecode]').click()"); await pg.wait_for_timeout(200)
        check('share code uses share sheet',any(c.startswith('share:') for c in await pg.evaluate('window.__calls')))
        # deep link import: craft a partner code
        partner=base64.b64encode(json.dumps({'who':'Sam','votes':{'zzzname':'love','olivia':'love'}}).encode()).decode()
        await pg.evaluate("u=>window.__listeners.appUrlOpen({url:u})",'namepond://import?code='+('BNP1.'+partner).replace('+','%2B').replace('/','%2F').replace('=','%3D'))
        await pg.wait_for_timeout(600)
        s=await pg.evaluate("JSON.parse(localStorage.getItem('babynamepond.v1'))")
        check('deep link imports partner votes',s['fam'].get('b')=='Sam' and any((n.get('votes') or {}).get('b')=='love' for n in s['names']),s['fam'])
        # notifications
        await pg.evaluate("document.querySelector('.scrim')&&document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); await pg.wait_for_timeout(400)
        await pg.evaluate("document.getElementById('setBtn').click()"); await pg.wait_for_timeout(500)
        has=await pg.evaluate("!!document.querySelector('#settings [data-s=notif]')"); check('notification toggle in Settings (native)',has)
        if has:
            await pg.evaluate("document.querySelector('#settings [data-s=notif]').click()"); await pg.wait_for_timeout(1200)
            sched=await pg.evaluate('window.__sched'); check('daily notifications scheduled (14, distinct)',len(sched)==14 and len({x['title'] for x in sched})==14,len(sched))
        check('no script errors (native)',not pg.errs,pg.errs)
        # 3 dark mode
        pg=await boot(b,scheme='dark'); await skip_onb(pg)
        bg=await pg.evaluate("getComputedStyle(document.querySelector('.sky')).backgroundImage")
        check('OS dark mode still opens in daytime','14, 32, 56' not in bg and '14,32,56' not in bg,bg[:80])
        check('no script errors (dark)',not pg.errs,pg.errs)
        # 4 newer features (web build)
        names=[x['n'] for x in d]
        check('data: no exact-spelling duplicates',len(names)==len({n.lower() for n in names}))
        check('data: no Unknown/Various entries',not any(x['n'] in ('Unknown','Various') or set(x.get('o') or [])&{'Unknown','Various'} for x in d))
        shipped=''.join(open(os.path.join(ROOT,f),encoding='utf-8',errors='ignore').read() for f in ['index.html','curated.js','sw.js','404.html'])
        check('owner email not in shipped code','gmail.com' not in shipped.lower())
        pg=await boot(b); await skip_onb(pg); await pg.wait_for_timeout(800)
        check('save your pond button on main screen',await pg.evaluate("(function(){var e=document.getElementById('savePill');return !!e&&!e.hidden&&e.offsetParent!==null})()"))
        sup=[u for u in pg.reqs if 'supabase' in u]
        check('no analytics sent before consent',not sup,sup[:2])
        await pg.evaluate("document.getElementById('setBtn').click()"); await pg.wait_for_timeout(500)
        secs=await pg.evaluate("['acct','removed','bug','replay','reset'].filter(k=>document.querySelector('#settings [data-s='+k+']'))")
        check('settings has account, removed, bug, replay, reset',len(secs)==5,secs)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('.bub').click()"); await pg.wait_for_timeout(1200)
        nm=await pg.evaluate("(function(){var b=document.querySelector('#detail [data-act=like]');if(!b)return null;b.click();return true})()")
        await pg.wait_for_timeout(500)
        st=await pg.evaluate("JSON.parse(localStorage.getItem('babynamepond.v1'))")
        check('like button marks a name liked',nm and any(n.get('liked') or n.get('like') for n in st['names']))
        check('no script errors (web features)',not pg.errs,pg.errs)
        # night sky keeps the header readable in light OS mode
        ctx=await b.new_context(viewport={'width':390,'height':844},color_scheme='light'); pg=await ctx.new_page()
        await pg.add_init_script("localStorage.setItem('np.tod','night')")
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1500); await skip_onb(pg); await pg.wait_for_timeout(600)
        col=await pg.evaluate("getComputedStyle(document.querySelector('header h1')).color")
        check('night: title is light on the dark sky',col.replace(' ','') in ('rgb(238,240,234)',),col)
        await ctx.close()
        # scenery: cottage on phones, clouds tucked behind the mountains
        ctx=await b.new_context(viewport={'width':390,'height':844}); pg=await ctx.new_page()
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1500); await skip_onb(pg)
        check('phone: cottage visible in the background',await pg.evaluate("(()=>{var c=document.querySelector('.shore .cot');var r=c.getBoundingClientRect();return getComputedStyle(c).display!=='none'&&r.width>20&&r.right<=innerWidth})()"))
        check('clouds sit behind the mountains',await pg.evaluate("[...document.querySelectorAll('.shore .cloud')].every(c=>getComputedStyle(c).zIndex==='-1')"))
        await ctx.close()
        # intro title writes itself in
        ctx=await b.new_context(viewport={'width':390,'height':844}); pg=await ctx.new_page()
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_selector('#intro.go',timeout=8000)
        an=await pg.evaluate("(()=>{var i=document.querySelectorAll('#introTitle .hw path');return i.length>5?getComputedStyle(i[0]).animationName:''})()")
        check('intro: Name Pond title is hand-written stroke by stroke',an=='hwdraw',an)
        await ctx.close()
        # linked partner: their likes and passes show on my pond (server mocked)
        ctx=await b.new_context(viewport={'width':390,'height':844}); pg=await ctx.new_page(); perr=[]
        pg.on('pageerror',lambda e:perr.append(str(e)))
        await pg.add_init_script("""
          localStorage.setItem('np.session',JSON.stringify({access_token:'t',refresh_token:'r',expires_at:Date.now()+3600e3,user:{id:'u1',email:'me@example.com'}}));
          localStorage.setItem('np.synced',String(Date.now()+1e9));
          window.__rpc=[];const of=window.fetch;
          window.fetch=function(u,o){u=String(u);
            if(u.indexOf('/rpc/np_partner_status')>-1){__rpc.push('status');return Promise.resolve(new Response(JSON.stringify({name:'Sam',email:'sam@example.com',ops:[{n:'Olivia',l:true,k:false,v:''},{n:'Zelda',l:false,k:true,v:'love'}],removed:['emma']}),{status:200}));}
            if(u.indexOf('/rpc/np_partner_invite')>-1){__rpc.push('invite');return Promise.resolve(new Response(JSON.stringify('abc123'),{status:200}));}
            if(u.indexOf('supabase.co')>-1){return Promise.resolve(new Response('[]',{status:200}));}
            return of.apply(this,arguments);};
        """)
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1500); await skip_onb(pg)
        await pg.evaluate("__np.addNames(['Olivia','Emma']);__np.PT().refresh()"); await pg.wait_for_timeout(800)
        bad=await pg.evaluate("(()=>{var o=[...document.querySelectorAll('.bub')].find(b=>b.textContent.indexOf('Olivia')==0),e=[...document.querySelectorAll('.bub')].find(b=>b.textContent.indexOf('Emma')==0);return [o&&o.querySelector('.pbadge.yes')?1:0,e&&e.querySelector('.pbadge.no')?1:0]})()")
        check('partner: likes and passes show on my bubbles',bad==[1,1],bad)
        await pg.evaluate("document.getElementById('setBtn').click()"); await pg.wait_for_timeout(500)
        txt=await pg.evaluate("document.getElementById('settings').innerText")
        check('partner: settings shows link and their picks',('Linked with Sam' in txt) and ('Zelda' in txt),txt[:200])
        check('no script errors (partner)',not perr,perr)
        await ctx.close()
        # ads: never first session, never first 5 minutes, only at pauses, thank-you after
        ctx=await b.new_context(viewport={'width':390,'height':844}); pg=await ctx.new_page(); aerr=[]
        pg.on('pageerror',lambda e:aerr.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1500); await skip_onb(pg)
        await pg.evaluate("document.getElementById('intro')&&document.getElementById('intro').click()"); await pg.wait_for_timeout(1300)
        check('ads: off by default',await pg.evaluate("__np.ADS.why()")=='off')
        await pg.evaluate("__np.ADS._t({mock:true})")
        check('ads: never in the first session',await pg.evaluate("__np.ADS.why()")=='first session')
        await pg.evaluate("__np.ADS._t({session:2,active:60000})")
        check('ads: never in the first 5 minutes',await pg.evaluate("__np.ADS.why()")=='first minutes')
        await pg.evaluate("document.getElementById('cNo')&&document.getElementById('cNo').click()"); await pg.wait_for_timeout(400)
        await pg.evaluate("__np.ADS._t({active:6*60000})")
        await pg.evaluate("document.querySelector('.bub').click()"); await pg.wait_for_timeout(900)
        check('ads: not while a name is open',await pg.evaluate("__np.ADS.why()")=='busy')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(900)
        check('ads: plays at a natural pause',await pg.evaluate("!!document.getElementById('adMock')"))
        await pg.wait_for_timeout(3600)
        th=await pg.evaluate("(()=>{var e=document.getElementById('adThanks');return e&&e.classList.contains('on')?e.textContent:''})()")
        check('ads: sorry message after the ad','Sorry for the ad' in th,th)
        await pg.wait_for_timeout(2600)
        check('ads: sorry message disappears',await pg.evaluate("!document.getElementById('adThanks').classList.contains('on')"))
        check('ads: spaced out after one plays',await pg.evaluate("__np.ADS.why()")=='too soon')
        check('no script errors (ads)',not aerr,aerr)
        await ctx.close()
        # 4c decision day, growing pond, trending
        ctx=await b.new_context(viewport={'width':390,'height':780},is_mobile=True,has_touch=True); pg=await ctx.new_page(); merr=[]
        pg.on('pageerror',lambda e:merr.append(str(e)))
        await pg.route('**/rpc/np_trending',lambda r:r.fulfill(status=404,body='{}'))
        await pg.add_init_script("localStorage.setItem('np.introSeen','1')")
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1500); await skip_onb(pg)
        await pg.evaluate("var M=__np.M,S=M.S;S.fam.due=new Date(Date.now()+10*6048e5).toISOString().slice(0,10);S.names.slice(0,3).forEach(n=>n.kept=true);M.save()"); await pg.wait_for_timeout(300)
        g=await pg.evaluate("[document.querySelectorAll('.pondfx .gp').length,document.querySelectorAll('.pondfx .gp.bloom').length]")
        check('grow: one lily blooms per kept name',g[1]==3,g)
        check('grow: pads grow toward the due date',8<=g[0]<=10,g)
        sc=await pg.evaluate("document.getElementById('kidDuck').getAttribute('transform')")
        check('grow: duckling grows with the due date',1.0<float(sc.split('scale(')[1].rstrip(')'))<1.1,sc)
        check('grow: seasonal touches',await pg.evaluate("document.querySelectorAll('.season i').length")>=10)
        await pg.evaluate("var M=__np.M;M.S.names[3].kept=true;M.save()"); await pg.wait_for_timeout(300)
        check('grow: new bloom pops in',await pg.evaluate("document.querySelectorAll('.pondfx .gp.bloom.new').length")==1)
        await pg.evaluate("__np.M.select(__np.M.S.names[0].id)"); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('#detail [data-act=one]').click()"); await pg.wait_for_timeout(200)
        check('decision: first tap only arms',await pg.evaluate("!__np.M.S.chosen&&document.querySelector('#detail [data-act=one]').textContent.indexOf('Tap again')>-1"))
        await pg.evaluate("document.querySelector('#detail [data-act=one]').click()"); await pg.wait_for_timeout(1500)
        nm=await pg.evaluate("__np.M.S.names[0].name")
        check('decision: name is chosen',await pg.evaluate("(__np.M.S.chosen||{}).name")==nm)
        check('decision: duck parade plays',await pg.evaluate("!!document.querySelector('#parade .pban')"))
        check('decision: no ad during the parade',await pg.evaluate("__np.ADS.why()")!='')
        check('decision: bubble marked as the one',await pg.evaluate("!!document.querySelector('.bub.one .oneb')"))
        await pg.wait_for_timeout(7000)
        check('decision: announcement card opens',await pg.evaluate("!document.getElementById('oneCard').hidden&&(document.querySelector('#oneCard .ocimg').src||'').indexOf('data:image/png')===0"))
        await pg.evaluate("__np.M.closeOneCard();__np.M.openMenu('foryou')"); await pg.wait_for_timeout(500)
        await pg.evaluate("var S=__np.M.S;['kayleigh','lily','molly'].forEach(k=>S.removed.push(k));__np.M.save()")
        seen=[]
        for _ in range(12):
            seen+=await pg.evaluate("[...document.querySelectorAll('#sug [data-m=sgpass]')].map(b=>b.dataset.v)")
            await pg.evaluate("document.querySelector('#sug [data-m=sgrefresh]').click()"); await pg.wait_for_timeout(120)
        alike=[n for n in seen if n.lower() in ('kailey','kaylie','caylee','lilly','lillie','lili','mollie','molli')]
        check('not for us: also hides other spellings of that name',not alike,alike)
        await pg.evaluate("__np.M.closeOneCard();__np.M.openMenu('trend')"); await pg.wait_for_timeout(800)
        tx=await pg.evaluate("document.getElementById('trend').textContent")
        check('trending: honest US fallback until enough families share','Rising across the US' in tx and await pg.evaluate("document.querySelectorAll('#trend .trow').length")>=20,tx[:80])
        await ctx.close()
        ctx=await b.new_context(viewport={'width':390,'height':780}); pg=await ctx.new_page()
        rows=json.dumps([{'name':n,'cat':'x','families':20-i} for i,n in enumerate(['Willa','Otis','Juniper','Arlo','Hazel','Felix','Wren','Silas','Ivy'])])
        await pg.route('**/rpc/np_trending',lambda r:r.fulfill(status=200,content_type='application/json',body=rows))
        await pg.add_init_script("localStorage.setItem('np.introSeen','1')")
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1500); await skip_onb(pg)
        await pg.evaluate("__np.M.openMenu('trend')"); await pg.wait_for_timeout(1000)
        tx=await pg.evaluate("document.getElementById('trend').textContent")
        check('trending: shows Name Pond families once there are enough','Loved in Name Pond this week' in tx and 'Willa' in tx and '20 families' in tx,tx[:80])
        check('no script errors (decision, grow, trending)',not merr,merr)
        await ctx.close()
        # 4d taste check-ins: questions that tune the setup answers from what people do
        ctx=await b.new_context(viewport={'width':390,'height':780},is_mobile=True,has_touch=True); pg=await ctx.new_page(); nerr=[]
        pg.on('pageerror',lambda e:nerr.append(str(e)))
        await pg.add_init_script("localStorage.setItem('np.introSeen','1');localStorage.setItem('np.consent','no')")
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1500); await skip_onb(pg)
        await pg.evaluate("document.getElementById('intro')&&document.getElementById('intro').click()"); await pg.wait_for_timeout(1300)
        await pg.evaluate("document.getElementById('cNo')&&document.getElementById('cNo').click()")
        check('check-ins: never in the first session',await pg.evaluate("__np.NUDGE.gate()")=='first session')
        await pg.evaluate("__np.ADS._t({session:2,active:30000})")
        check('check-ins: never in the first minutes',await pg.evaluate("__np.NUDGE.gate()")=='first minutes')
        await pg.evaluate("__np.ADS._t({active:3*60000});var S=__np.M.S;S.prof={gender:'girl',neutral:1,vibes:['vintage','gentle'],pop:'any',roots:[],pals:[],stk:[],loved:[],avoid:[]};__np.M.save();__np.M.openMenu('foryou')")
        await pg.wait_for_timeout(500)
        vint=await pg.evaluate("__np.POOL.filter(p=>p.cat==='f'&&p.v&&(p.v.indexOf('vintage')>-1||p.v.indexOf('revival')>-1)&&p.rank<=4000).map(p=>p.name).slice(0,12)")
        await pg.evaluate("n=>n.slice(0,5).forEach(x=>__np.NUDGE.rej(x))",vint); await pg.wait_for_timeout(1200)
        check('check-ins: no question after only a few passes',await pg.evaluate("document.getElementById('nudge').hidden"))
        await pg.evaluate("n=>{var c=document.getElementById('sug');c.insertAdjacentHTML('afterbegin','<button type=button data-m=sgpass data-v=\"'+n+'\" id=tpass>x</button>');document.getElementById('tpass').click()}",vint[5]); await pg.wait_for_timeout(1500)
        tx=await pg.evaluate("document.getElementById('nudge').hidden?'':document.getElementById('nudge').textContent")
        check('check-ins: passing on many names from a chosen style asks about it','Still into vintage revival names?' in tx and 'Keep them coming' in tx and 'Swap for another style' in tx and 'Remove Vintage revival' in tx,tx[:120])
        await pg.evaluate("document.querySelector('#nudge [data-n=swap]').click()"); await pg.wait_for_timeout(300)
        ch=await pg.evaluate("[...document.querySelectorAll('#nudge .nchips button')].map(b=>b.textContent)")
        check('check-ins: swap offers other styles',len(ch)>=6 and 'Vintage revival' not in ch and 'Gentle' not in ch,ch)
        await pg.evaluate("[...document.querySelectorAll('#nudge .nchips button')].find(b=>b.textContent==='Classic').click()"); await pg.wait_for_timeout(500)
        pf=await pg.evaluate("__np.M.S.prof")
        check('check-ins: swap updates the profile',pf['vibes']==['gentle','classic'] and 'v:vintage' in pf.get('less',[]),pf)
        check('check-ins: answer is confirmed','classic names' in await pg.evaluate("document.getElementById('toastMsg').textContent"))
        check('check-ins: only one per session',await pg.evaluate("__np.NUDGE.gate()")=='once per session')
        # remove instead of swap, on a fresh question
        await pg.evaluate("__np.NUDGE._t.reset();var S=__np.M.S;S.prof.roots=['irish'];S.beh.rj=[];__np.M.save()")
        irish=await pg.evaluate("__np.POOL.filter(p=>p.cat==='f'&&p.orgs.some(o=>o.toLowerCase()==='irish')).map(p=>p.name).slice(0,7)")
        await pg.evaluate("n=>n.forEach(x=>__np.NUDGE.rej(x))",irish); await pg.wait_for_timeout(1500)
        tx=await pg.evaluate("document.getElementById('nudge').textContent")
        check('check-ins: works for family roots too','Still want Irish names?' in tx,tx[:80])
        await pg.evaluate("document.querySelector('#nudge [data-n=drop]').click()"); await pg.wait_for_timeout(400)
        check('check-ins: remove takes it off the profile',await pg.evaluate("__np.M.S.prof.roots.length===0&&__np.M.S.prof.less.indexOf('r:irish')>-1"))
        check('check-ins: card closes after an answer',await pg.evaluate("!document.getElementById('nudge').classList.contains('in')"))
        # signals from what people keep
        await pg.evaluate("__np.NUDGE._t.reset();var M=__np.M,S=M.S;S.prof={gender:'girl',neutral:1,vibes:['gentle'],pop:'popular',roots:[],pals:[],stk:[],loved:[],avoid:[]};S.names=[];S.beh={rj:[],ad:[],q:{}};M.save()")
        boys=await pg.evaluate("__np.POOL.filter(p=>p.cat==='m'&&p.rank>2500&&p.rank<4000).slice(0,7).map(p=>p.name)")
        await pg.evaluate("n=>{__np.addNames(n);__np.M.S.names.forEach(x=>x.kept=true);__np.M.save()}",boys)
        c=await pg.evaluate("__np.NUDGE._t.cands()")
        check('check-ins: notices names kept outside the chosen gender',(c['gender'] or {}).get('n')==7,c['gender'])
        check('check-ins: notices kept names are rarer than asked for',(c['pop'] or {}).get('to')=='rare',c['pop'])
        check('check-ins: asks for a last name once there is a shortlist',(c['last'] or {}).get('n')==7,c['last'])
        await pg.evaluate("__np.M.S.names=[];__np.M.save()")
        nat=await pg.evaluate("__np.POOL.filter(p=>p.cat==='f'&&p.f.indexOf('st:nature')>-1&&p.rank<1500).slice(0,6).map(p=>p.name)")
        await pg.evaluate("n=>{__np.addNames(n);__np.M.S.names.forEach(x=>x.liked=true);__np.M.save()}",nat)
        c=await pg.evaluate("__np.NUDGE._t.cands()")
        check('check-ins: notices a style they keep picking',(c['find'] or {}).get('cid')=='v:nature',c['find'])
        await pg.evaluate("__np.NUDGE._t.show(__np.NUDGE._t.cands().find)"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('#nudge [data-n=add]').click()"); await pg.wait_for_timeout(300)
        check('check-ins: yes adds the style',await pg.evaluate("__np.M.S.prof.vibes.indexOf('nature')>-1"))
        # stuck, welcome back, not now, last name, settings switch
        await pg.evaluate("var S=__np.M.S;S.beh.ad=[];S.beh.rj=[];__np.POOL.slice(100,114).forEach(p=>S.beh.rj.push([p.key,Date.now()]));__np.NUDGE._t.away(20*864e5)")
        c=await pg.evaluate("__np.NUDGE._t.cands()")
        check('check-ins: notices nothing is clicking',(c['stuck'] or {}).get('n')==14,c['stuck'])
        check('check-ins: welcomes people back after a long break',(c['back'] or {}).get('d')==20,c['back'])
        await pg.evaluate("__np.M.closeMenu()"); await pg.wait_for_timeout(600)
        await pg.evaluate("__np.NUDGE._t.reset();var S=__np.M.S;S.beh.rj=[];S.beh.q.back={a:'never',t:Date.now()};S.beh.q['find:v:nature']={a:'never',t:Date.now()};S.fam.last='';S.names.forEach(x=>x.kept=true);__np.M.save();__np.M.openMenu('kept')"); await pg.wait_for_timeout(500)
        await pg.evaluate("__np.M.closeMenu()"); await pg.wait_for_timeout(1300)
        tx=await pg.evaluate("document.getElementById('nudge').hidden?'':document.getElementById('nudge').textContent")
        check('check-ins: asks at a natural pause, after a sheet closes','Add your last name?' in tx,tx[:80])
        await pg.fill('#nLast','Rivers'); await pg.evaluate("document.querySelector('#nudge [data-n=save]').click()"); await pg.wait_for_timeout(300)
        check('check-ins: last name saved from the card',await pg.evaluate("__np.M.S.fam.last")=='Rivers')
        await pg.evaluate("__np.NUDGE._t.reset();__np.NUDGE._t.show({kind:'stuck',id:'stuck',n:12})"); await pg.wait_for_timeout(300)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        check('check-ins: Escape means not now',await pg.evaluate("(__np.M.S.beh.q.stuck||{}).a")=='later')
        await pg.evaluate("__np.NUDGE._t.reset();__np.NUDGE._t.show({kind:'stuck',id:'stuck',n:12})"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('#nudge .nx').click()"); await pg.wait_for_timeout(300)
        check('check-ins: close button means not now',await pg.evaluate("!__np.NUDGE._t.cur()"))
        await pg.evaluate("__np.M.openSettings()"); await pg.wait_for_timeout(400)
        await pg.evaluate("document.querySelector('#settings [data-s=nudge]').click()"); await pg.wait_for_timeout(200)
        check('check-ins: can be turned off in Settings',await pg.evaluate("__np.NUDGE.gate()")=='off' and await pg.evaluate("document.querySelector('#settings [data-s=nudge]').getAttribute('aria-checked')")=='false')
        check('no script errors (check-ins)',not nerr,nerr)
        await ctx.close()
        # 5 layout across sizes
        for w,h in [(320,568),(390,844),(844,390),(1440,900)]:
            ctx=await b.new_context(viewport={'width':w,'height':h}); pg=await ctx.new_page(); errs=[]
            pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.add_init_script("localStorage.setItem('np.introSeen','1')")
            await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1500); await skip_onb(pg)
            ok=await pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
            check(f'{w}x{h}: no sideways scroll',ok)
            check(f'{w}x{h}: no script errors',not errs,errs)
            await ctx.close()
        # 5b contrast and overlap guards (dark mode + day sky, lily pads vs dock, sun/moon vs header)
        ctx=await b.new_context(viewport={'width':1366,'height':768},color_scheme='dark'); pg=await ctx.new_page()
        await pg.add_init_script("localStorage.setItem('np.introSeen','1');localStorage.setItem('np.tod','day')")
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1500); await skip_onb(pg)
        await pg.evaluate("__np.addNames(['Olivia','Theodore','Maximiliano','Wren','Juniper','Arlo','Hazel','Bartholomew','Ivy','Silas','Evangeline','Otis']);var M=__np.M;M.S.names.slice(0,10).forEach(n=>n.kept=true);M.save()"); await pg.wait_for_timeout(1200)
        check('dark mode, day sky: header title stays dark',await pg.evaluate("getComputedStyle(document.querySelector('header h1')).color")=='rgb(37, 48, 44)')
        hit=await pg.evaluate("""(()=>{const d=document.querySelector('.pondfx .dockfx').getBoundingClientRect();return [...document.querySelectorAll('.pondfx .gp,.pondfx .pad')].filter(e=>{const r=e.getBoundingClientRect();return r.left<d.right&&d.left<r.right&&r.top<d.bottom&&d.top<r.bottom}).length})()""")
        check('lily pads never sit on the dock',hit==0,hit)
        await pg.evaluate("__np.M.S.names.forEach(n=>n.seen=false);__np.M.save()"); await pg.wait_for_timeout(300)
        check('unseen names fade the bubble, not the name',await pg.evaluate("(()=>{const e=document.querySelector('.bub.dim');return !!e&&getComputedStyle(e).opacity=='1'})()"))
        await ctx.close()
        ctx=await b.new_context(viewport={'width':768,'height':1024}); pg=await ctx.new_page()
        await pg.add_init_script("localStorage.setItem('np.introSeen','1');localStorage.setItem('np.tod','night')")
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(2500); await skip_onb(pg)
        ov=await pg.evaluate("""(()=>{const m=document.getElementById('moonB').getBoundingClientRect();return [...document.querySelectorAll('header h1,header .sub,.legend .lg,.view button,.hbtns button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.left<m.right&&m.left<r.right&&r.top<m.bottom&&m.top<r.bottom}).map(e=>e.textContent.trim())})()""")
        check('moon stays clear of header text',not ov,ov)
        # scene layering + nothing sliced off at the top of its lane (the family kite used to lose its tip)
        order=await pg.evaluate("""['.stars','.orb','.clouds','.skyart','.ev-sky','.shore:not(.clouds)','.ev-bank','header'].map(s=>+getComputedStyle(document.querySelector('.sky '+s)).zIndex)""")
        check('scene layers stack back to front',order==sorted(order) and len(set(order))==len(order),order)
        cut=await pg.evaluate("""(()=>{const np=__np;np.evOff();let worst=0;
          const probe=(k,sel)=>{for(let t=0;t<80;t++){document.querySelectorAll('.ev').forEach(e=>e.remove());np.evReset();np.evRun(k);const el=document.querySelector(sel);if(!el)continue;
            const box=el.parentElement,bb=box.getBoundingClientRect(),cp=getComputedStyle(box).clipPath,top=cp&&cp!=='none'?bb.top-240:bb.top,anims=el.getAnimations({subtree:true});
            for(let i=0;i<=24;i++){anims.forEach(a=>{const ti=a.effect.getComputedTiming();a.pause();a.currentTime=Math.min(ti.endTime-1,(ti.duration||1)*i/12);});
              el.querySelectorAll('path,circle,rect,ellipse,polygon').forEach(n=>{const r=n.getBoundingClientRect();if(r.right>bb.left&&r.left<bb.right)worst=Math.max(worst,top-r.top);});}
            el.remove();np.evReset();return;}};
          probe('family','.ev.fam.kite');probe('kite','.ev.kite');probe('butterfly','.ev.bfly');return Math.round(worst)})()""")
        check('kites and butterflies are never cut off at the top',cut<=1,cut)
        await ctx.close()
        # 6 reduced motion
        pg=await boot(b,reduced='reduce',skip_intro=False); await pg.wait_for_timeout(800)
        vis=await pg.evaluate("(function(){var i=document.getElementById('intro');return !i||getComputedStyle(i).display==='none'||!i.offsetParent})()")
        check('reduced motion: intro does not block the app',vis)
        check('no script errors (reduced motion)',not pg.errs,pg.errs)
        await b.close()
    finally:
        srv.terminate()
    bad=[r for r in results if not r[1]]
    print(f'\n{len(results)-len(bad)}/{len(results)} passed'); sys.exit(1 if bad else 0)
asyncio.run(main())
