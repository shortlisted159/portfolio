"""Walks every screen of every app at three sizes and reports text that is cut off, overlapping, faint or tiny.

  python3 -m http.server 8000        (in the root of this repo)
  python3 tests/walk.py              (or: python3 tests/walk.py axiom,tally)

Pictures land in tests/out. A line is a hint, not a verdict: look at the picture.
Needs: pip install playwright, and Chrome.
"""
import sys,os
HERE=os.path.dirname(os.path.abspath(__file__));OUT=os.path.join(HERE,'out');os.makedirs(OUT,exist_ok=True)
from playwright.sync_api import sync_playwright
P='http://localhost:8000/'
AU=open(os.path.join(HERE,'layout.js')).read(); only=sys.argv[1].split(',') if len(sys.argv)>1 else None
sizes=[(390,780),(820,1100),(1366,768)]
def c(sel,n=0): return lambda g:g.locator(sel).nth(n).click(timeout=4000)
def t(txt): return lambda g:g.locator('button:visible,a:visible',has_text=txt).first.click(timeout=4000)
def js(s): return lambda g:g.evaluate(s)
def w(ms): return lambda g:g.wait_for_timeout(ms)
def typ(s): return lambda g:g.keyboard.type(s,delay=22)
def fill(sel,v): return lambda g:g.fill(sel,v)
F={}
def morsel8(g):
    for i in range(8):
        g.keyboard.press('1'); g.wait_for_timeout(250); g.locator('.next').click(); g.wait_for_timeout(350)
F['axiom']=(P+'axiom/',[('home*',[]),('lightning',[c('.game-card',0),w(600),typ('4')]),('rush',[js("location.reload()"),w(900),c('.game-card',1),w(500)]),('recall',[js("location.reload()"),w(900),c('.game-card',2),w(500)]),('target',[js("location.reload()"),w(900),c('.game-card',3),w(500)]),('overunder',[js("location.reload()"),w(900),c('.game-card',4),w(500)]),('teasers',[js("location.reload()"),w(900),c('.game-card',5),w(500)]),('rematch',[js("location.reload()"),w(900),c('.game-card',6),w(500)]),('daily',[js("location.reload()"),w(900),c('#dailyButton'),w(500)]),('exit',[c('#exitGame'),w(400)]),('stats',[c('#statsButton'),w(300)]),('duel',[js("location.href='/axiom/?duel=abc12345&score=300'"),w(1000)])])
F['morsel']=(P+'morsel/',[('home*',[]),('question',[t('Physics'),w(700)]),('answered',[lambda g:g.keyboard.press('1'),w(400)]),('kept',[c('.save-pill'),c('.next'),w(500)]),('result',[js("location.reload()"),w(700),t('Maths'),w(600),morsel8,w(900)]),('home2*',[c('#resultHomeButton'),w(400)]),('saved',[c('#seeAllSaved'),w(400)]),('about',[c('#exitSaved'),w(300),c('#xpChip'),w(300)])])
F['expiry-day']=(P+'expiry-day/',[('weeks*',[]),('floor',[c('.sit button',0),w(300)]),('ticket',[c('.q.c',9),w(200)]),('bought',[c('.send'),w(200),c('#go'),w(1500)]),('strat',[lambda g:g.locator('.tabs button:visible',has_text='Strategies').first.click(),c('.views button',1),c('.opt',0),w(200)]),('orders',[lambda g:g.locator('.tabs button:visible',has_text='Orders').first.click()]),('positions',[lambda g:g.locator('.tabs button:visible',has_text='Positions').first.click()]),('review*',[c('.sk',1),w(500)]),('learn*',[lambda g:g.locator('nav button',has_text='Learn').click()]),('lesson*',[c('.list button',3),w(200)]),('record*',[lambda g:g.locator('nav button',has_text='Record').click()]),('light',[c('#theme'),lambda g:g.locator('nav button',has_text='Weeks').click(),c('.sit button',3),w(300)])])
F['barb']=(P+'barb/',[('home*',[]),('reddit*',[t('A bad reply'),w(300)]),('good*',[t('A good one'),w(300)]),('clear*',[t('Clear'),w(200)])])
F['dry-run']=(P+'dry-run/',[('home*',[]),('show',[t('Show me all'),w(300)]),('fix*',[t('Check that it was not refunded'),t('Check that the customer has not'),w(300)])])
F['second-listen']=(P+'second-listen/',[('home*',[]),('play',[t('Play at 3x'),w(2500)]),('v2*',[t('Version 2'),c('[aria-label="Call"] button',2),w(300)]),('review*',[t('Review this call'),w(300)])])
F['rally']=(P+'rally/',[('setup',[]),('home*',[c('#obSkip'),w(400)])])
F['tally']=(P+'tally/',[('today*',[]),('marks*',[t('Table tennis'),t('Calorie goal'),t('Clean eating'),t('Protein'),t('I slipped'),w(200)]),('streaks*',[c('nav button',1)]),('charts*',[c('nav button',2)]),('cal*',[c('nav button',3)]),('notes',[c('nav button',4)]),('setup',[c('#set'),w(200)])])
def file_(g):
    for i in range(14):
        if g.locator('.filed').count(): break
        if g.locator('[data-ans]:enabled').count(): g.click('[data-ans="1"]')
        g.click('#nx'); g.wait_for_timeout(90)
F['polymath']=(P+'polymath/',[('home*',[]),('drawer*',[c('.drawer',2),w(300)]),('hook',[c('.tray .card',0),w(400)]),('idea',[c('#nx'),w(400)]),('check*',[lambda g:[g.click('#nx') or g.wait_for_timeout(60) for _ in range(5)],c('[data-ans="2"]'),w(300)]),('tell*',[c('#nx'),c('[data-ans="1"]'),c('#nx'),fill('#tell','Two people who each do the sensible thing'),w(300)]),('filed*',[c('#nx'),w(700)]),('threads*',[c('nav [data-go=web]'),w(300)]),('due*',[c('nav [data-go=due]'),w(200)]),('move*',[c('footer .plain'),w(200)])])
F['shop']=(P+'shop/',[('home*',[])])
F['portfolio']=(P,[('home*',[]),('shipped*',[t('Shipped'),w(500)]),('play*',[t('Playground'),w(700)]),('writing*',[t('Writing'),w(500)])])
F['expiry-day-trade']=(P+'expiry-day/',[('chain',[c('.sit button',0),w(300),lambda g:g.locator('.tabs button:visible',has_text='hain').first.click(),w(200)]),('ticket',[lambda g:g.locator('.q.c:visible').nth(6).click(),w(250)]),('limit',[lambda g:g.locator('.seg button:visible',has_text='Limit').click(),w(150)]),('sent',[lambda g:g.locator('.seg button:visible',has_text='Market').click(),c('.send'),w(300)]),('playing',[c('#go'),w(1800)]),('pos',[lambda g:g.locator('.tabs button:visible',has_text='Positions').first.click(),w(200)]),('ord',[lambda g:g.locator('.tabs button:visible',has_text='Orders').first.click(),w(200)]),('review*',[c('.sk',1),w(600)]),('record*',[lambda g:g.locator('nav button',has_text='Record').click(),w(200)])])
import json,datetime
_t=datetime.date.today(); _e={str(_t-datetime.timedelta(days=i)):dict(steps=6000+i*271%7000,played=i%3>0,calorie=True,clean=i%4>0,protein=True,mood=1+i%5,weight=60+i*.1,impulse=i%9==0,impulseAmt=400,note='Played badly but laughed a lot %d'%i if i%5==0 else None) for i in range(40)}
_s=json.dumps(json.dumps(dict(settings=dict(stepGoal=10000),entries=_e,spent=0,owned=['beanie'],equipped=dict(hat='beanie'),freezeTokens=1)))
F['tally-with-data']=(P+'tally/',[('today*',[js("localStorage.setItem('tally-daily-v2',"+_s+");location.reload()"),w(800)]),('streaks*',[c('nav button',1)]),('charts*',[c('nav button',2)]),('cal*',[c('nav button',3)]),('notes*',[c('nav button',4)]),('drawer',[c('nav button',0),c('.say button'),w(250)])])
F['rally-drill']=(P+'rally/',[('detail',[c('#obSkip'),w(300),c('.card',0),w(400)]),('detail2',[js("document.getElementById('dScroll').scrollTo(0,9999)"),w(200)]),('foot',[c('#dBack'),js("document.getElementById('homeScroll').scrollTo(0,9999)"),w(300)]),('profile',[js("document.getElementById('homeScroll').scrollTo(0,0)"),c('#editProfile'),w(300)])])

with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--mute-audio'])
    for app,(u,steps) in F.items():
        if only and app not in only: continue
        seen=set()
        for W,H in sizes:
            x=b.new_context(viewport={'width':W,'height':H},device_scale_factor=1); g=x.new_page(); g.on('pageerror',lambda e:print('  JS',app,str(e)[:140])); g.on('response',lambda r:print('  HTTP',r.status,r.url) if r.status>=400 else None)
            g.goto(u); g.wait_for_timeout(700)
            for i,(name,acts) in enumerate(steps):
                try:
                    for a in acts: a(g)
                except Exception as e: print(f'  STEP {app} {W} {name}:',str(e).split('\n')[0][:120])
                g.wait_for_timeout(450); g.screenshot(path=f'{OUT}/{app}_{W}_{i}.png',full_page=name.endswith('*'))
                for m in g.evaluate(AU):
                    k=m
                    if k in seen: continue
                    seen.add(k); print(f'{app} {W} {name}: {m}')
            x.close()
    b.close()
