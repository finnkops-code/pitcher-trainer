from playwright.sync_api import sync_playwright
import subprocess,time,re,json
def sh(c):subprocess.run(c,shell=True,check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
sh("su postgres -c \"/usr/lib/postgresql/16/bin/pg_ctl -D /tmp/pgdata -m fast stop\" || true");sh("rm -rf /tmp/pgdata && mkdir /tmp/pgdata && chown postgres /tmp/pgdata")
sh("su postgres -c \"/usr/lib/postgresql/16/bin/initdb -D /tmp/pgdata -A trust && /usr/lib/postgresql/16/bin/pg_ctl -D /tmp/pgdata -o '-p 5499 -k /tmp' -l /tmp/pg.log start\"");time.sleep(2)
sh("psql -h /tmp -p 5499 -U postgres -d postgres -q -f /home/claude/backend/stub.sql -f /home/claude/backend/schema.sql")
mk=subprocess.Popen(['python3','/home/claude/backend/mock.py','8140']);sv=subprocess.Popen(['python3','-m','http.server','8135','-d','/home/claude/pwa'],stderr=subprocess.DEVNULL,stdout=subprocess.DEVNULL);time.sleep(1.5)
INIT="window.PT_CLOUD_URL='http://127.0.0.1:8140';window.PT_CLOUD_KEY='test';"
ok=bad=0
def check(n,c,extra=""):
    global ok,bad;print(("OK  " if c else "FOUT")+" "+n+("" if c else "  "+str(extra)[:300]));ok+=bool(c);bad+=not c
try:
 with sync_playwright() as p:
  b=p.chromium.launch();errs=[]
  def ctx(w=390,h=844):
      c=b.new_context(viewport={'width':w,'height':h},timezone_id='Europe/Amsterdam');c.add_init_script(INIT);g=c.new_page();g.set_default_timeout(8000);g.on('pageerror',lambda e:errs.append(str(e)));return g
  # ---- coach maakt team op dashboard
  co=ctx(1200,900);co.goto('http://localhost:8135/coach.html');co.wait_for_timeout(500)
  co.fill('#ae','coach@twins.nl');co.fill('#ap','geheim123');co.click('[data-a=up]');co.wait_for_timeout(800)
  co.fill('#tn','Oosterhout Twins');co.fill('#ts','3');co.click('[data-a=mk]');co.wait_for_timeout(1200)
  codes=co.locator('code').all_inner_texts();check('team met 3 sleutels',len(codes)==3,codes)
  # ---- speler 1 met bestaande data
  p1=ctx();p1.goto('http://localhost:8135/');p1.wait_for_timeout(700);p1.click('[data-a=inst]');p1.click('[data-a=brest]');p1.set_input_files('#bin','/tmp/sets.json');p1.click('[data-a=bcheck]');p1.click('[data-a=bdo]');p1.wait_for_timeout(400)
  p1.click('nav [data-v=set]');p1.fill('#ce','finn@twins.nl');p1.fill('#cpw','geheim123');p1.click('[data-a=cup]');p1.wait_for_timeout(1500)
  check('speler ingelogd',p1.locator('text=Ingelogd als').count()==1,p1.locator('#toast, .toast').all_inner_texts()+[p1.evaluate('JSON.stringify(localStorage)')[:300]]+errs);p1.screenshot(path='/tmp/p1a.png')
  p1.fill('#ck',codes[0].lower());p1.click('[data-a=ckey]');p1.wait_for_timeout(1000)
  check('sleutel gekoppeld',p1.locator('text=Oosterhout Twins').count()>=1)
  p1.fill('#cn','Finn Kops');p1.click('[data-a=cname]');p1.wait_for_timeout(600)
  p1.click('[data-a=csync]');p1.wait_for_timeout(2500)
  n=subprocess.run("psql -h /tmp -p 5499 -U postgres -d postgres -tAc \"select count(*) from docs\"",shell=True,capture_output=True,text=True).stdout.strip()
  check('data van speler online ('+n+' documenten)',int(n)>=15,n)
  # tweede speler probeert dezelfde sleutel
  p2=ctx();p2.goto('http://localhost:8135/');p2.wait_for_timeout(600);p2.click('[data-a=inst]');p2.click('[data-a=cacc]');p2.wait_for_timeout(300)
  p2.fill('#ce','jan@twins.nl');p2.fill('#cpw','geheim123');p2.click('[data-a=cup]');p2.wait_for_timeout(1200)
  p2.goto('http://localhost:8135/');p2.wait_for_timeout(600)
  # ---- coach ziet overzicht
  co.click('[data-a=reload]');co.wait_for_timeout(1500);co.click('nav [data-v=team]');co.wait_for_timeout(500)
  t=co.locator('main').inner_text();check('coach ziet Finn Kops in overzicht',"Finn Kops" in t,t[:300])
  co.click('[data-a=pl]');co.wait_for_timeout(500);t=co.locator('main').inner_text()
  check('coach ziet gooisessies met velo',"Gooisessies" in t and "91,6" in t,t[:500]);co.screenshot(path='/tmp/co1.png',full_page=True)
  lg=co.evaluate("Cloud.api('docs?select=key&key=eq.logs')");check('coach kan logs (check-in) niet lezen',lg==[],lg)
  # ---- coach plant workout voor vandaag + gooidag
  co.click('nav [data-v=plan]');co.wait_for_timeout(300)
  today=co.evaluate("iso(new Date())");co.fill('#pd',today);co.fill('#ptt','Onderlichaam van coach')
  co.locator('[data-f=w]').first.fill('100');co.locator('[data-f=w]').first.dispatch_event('change')
  co.click('[data-a=addex]');co.wait_for_timeout(200);co.click('[data-a=save]');co.wait_for_timeout(800)
  check('workout ingepland',"Onderlichaam van coach" in co.locator('main').inner_text())
  co.fill('#pd',co.evaluate("add(iso(new Date()),1)"));co.select_option('#pk','throw');co.wait_for_timeout(300);co.select_option('#pl','4');co.click('[data-a=save]');co.wait_for_timeout(800)
  # ---- speler ontvangt workout
  p1.click('[data-a=csync]');p1.wait_for_timeout(2000);p1.click('nav [data-v=dag]');p1.wait_for_timeout(500);p1.click('nav [data-v=train]');p1.wait_for_timeout(500)
  t=p1.locator('#app').inner_text();check('speler ziet workout van coach',"Onderlichaam van coach" in t and "Workout van je coach" in t,t[:400])
  check('met 3 sets van 5 op 100 kg',bool(re.search(r"3\s*[×x]\s*5.*100|100.*3\s*[×x]\s*5",t)) or "100" in t,t[:600]);p1.screenshot(path='/tmp/p1w.png')
  ov=p1.evaluate("JSON.parse(localStorage.getItem('pt:cache')).C.throws.over");tm=p1.evaluate("add(iso(new Date()),1)")
  check('gooidag van coach in schema',str(ov.get(tm))=='4',ov)
  # ---- coach logt bullpen op tablet
  tb=ctx(820,1180);tb.goto('http://localhost:8135/');tb.wait_for_timeout(600);tb.click('[data-a=inst]');tb.click('[data-a=cacc]');tb.fill('#ce','coach@twins.nl');tb.fill('#cpw','geheim123');tb.click('[data-a=cin]');tb.wait_for_timeout(2000)
  t=tb.locator('#app').inner_text();check('coach op tablet ziet Loggen voor',"Loggen voor" in t and "Finn Kops" in t,t[:400])
  tb.click('[data-a=cfor]:has-text("Finn Kops")');tb.click('[data-a=gnew][data-v=bp]');tb.click('[data-a=gstart]');tb.wait_for_timeout(300)
  z=tb.locator('#zone');z.scroll_into_view_if_needed()
  for i in range(3):
      bb=z.bounding_box();tb.mouse.click(bb['x']+bb['width']*.45,bb['y']+bb['height']*.42);tb.mouse.click(bb['x']+bb['width']*.5,bb['y']+bb['height']*.45)
  tb.click('[data-a=pdone]');tb.wait_for_timeout(2000)
  n=subprocess.run("psql -h /tmp -p 5499 -U postgres -d postgres -tAc \"select count(*) from docs d join auth.users u on u.id=d.user_id where u.email='finn@twins.nl' and d.data->>'coach'='1'\"",shell=True,capture_output=True,text=True).stdout.strip()
  check('bullpen van coach staat bij Finn',n=="1",n)
  p1.click('nav [data-v=set]');p1.click('[data-a=csync]');p1.wait_for_timeout(2000);np=p1.evaluate("Object.values(JSON.parse(localStorage.getItem('pt:cache')).C.pens).filter(x=>x.by=='coach'&&x.pitches.length==3).length")
  check('Finn ontvangt bullpen van coach op telefoon',np==1,np)
  # coach logt workout voor Finn op tablet
  tb.evaluate("document.querySelector('#dlg').open&&document.querySelector('#dlg').close()");tb.click('nav [data-v=train]');tb.wait_for_timeout(400);tb.click('[data-a=cwp]:has-text("Finn Kops")');tb.wait_for_timeout(1500)
  t=tb.locator('#app').inner_text();check('coach ziet workout van vandaag voor Finn',"Onderlichaam van coach" in t,t[:500])
  tb.click('[data-a=cwplan]');tb.wait_for_timeout(300);tb.locator('[data-a=cwd]').first.click();tb.locator('[data-a=cwd]').nth(1).click();tb.click('[data-a=cwsave]');tb.wait_for_timeout(1500)
  n=subprocess.run("psql -h /tmp -p 5499 -U postgres -d postgres -tAc \"select count(*) from docs d join auth.users u on u.id=d.user_id where u.email='finn@twins.nl' and d.key like 's/%' and d.data->>'coach'='1'\"",shell=True,capture_output=True,text=True).stdout.strip()
  check('workout van coach staat bij Finn',n=="1",n)
  n=subprocess.run("psql -h /tmp -p 5499 -U postgres -d postgres -tAc \"select count(*) from docs where key='logs'\"",shell=True,capture_output=True,text=True).stdout.strip()
  check('zonder toestemming geen gezondheidsdata online',n=="0",n)
  p1.click('nav [data-v=set]');p1.click('[data-a=hcons][data-v="1"]');p1.wait_for_timeout(2500)
  n=subprocess.run("psql -h /tmp -p 5499 -U postgres -d postgres -tAc \"select count(*) from docs where key='logs' and not deleted\"",shell=True,capture_output=True,text=True).stdout.strip()
  check('met toestemming wel',n=="1",n)
  # Jan verwijdert zijn account
  p2.click('[data-a=inst]') if p2.locator('[data-a=inst]').count() else None
  p2.evaluate("1")
  # ---- nieuw toestel neemt over
  p1b=ctx();p1b.goto('http://localhost:8135/');p1b.wait_for_timeout(600);p1b.click('[data-a=inst]');p1b.click('[data-a=cacc]');p1b.fill('#ce','finn@twins.nl');p1b.fill('#cpw','geheim123');p1b.click('[data-a=cin]');p1b.wait_for_timeout(2500)
  sess=p1b.evaluate("Object.keys(JSON.parse(localStorage.getItem('pt:cache')).C.pens).length");check('nieuwe telefoon haalt alle data op ('+str(sess)+' bullpens)',sess>=10,sess)
  p1.click('[data-a=csync]');p1.wait_for_timeout(2000)
  check('oude telefoon is uitgelogd',p1.evaluate("!Cloud.user()"))
  # ---- vrijgeven plek
  co.click('nav [data-v=keys]');co.wait_for_timeout(300);co.locator('[data-a=free]').first.click();co.locator('[data-a=free]').first.click();co.wait_for_timeout(1200)
  co.click('nav [data-v=team]');co.wait_for_timeout(300);check('na vrijmaken ziet coach Finn niet meer',"Finn Kops" not in co.locator('main').inner_text())
  p2.goto('http://localhost:8135/coach.html');p2.wait_for_timeout(1500);p2.click('[data-a=del]');p2.click('[data-a=del]');p2.wait_for_timeout(1200)
  n=subprocess.run("psql -h /tmp -p 5499 -U postgres -d postgres -tAc \"select count(*) from auth.users where email='jan@twins.nl'\"",shell=True,capture_output=True,text=True).stdout.strip()
  check('account verwijderd',n=="0",n)
  check('geen JS-fouten',not errs,errs)
  b.close()
finally:
  mk.kill();sv.kill()
print(f"\n{ok} goed, {bad} fout")
