from playwright.sync_api import sync_playwright
import subprocess,time,json,datetime
sv=subprocess.Popen(['python3','-m','http.server','8136','-d','/home/claude/pwa'],stderr=subprocess.DEVNULL,stdout=subprocess.DEVNULL);time.sleep(1)
ok=bad=0
def check(n,c,x=""):
    global ok,bad;print(("OK  " if c else "FOUT")+" "+n+("" if c else "  "+str(x)[:400]));ok+=bool(c);bad+=not c
Y=datetime.date.today().year
try:
 with sync_playwright() as p:
  b=p.chromium.launch();c=b.new_context(viewport={'width':390,'height':844},timezone_id='Europe/Amsterdam');g=c.new_page();g.set_default_timeout(6000);er=[];g.on('pageerror',lambda e:er.append(str(e)))
  g.goto('http://localhost:8136/');g.wait_for_timeout(700);g.click('[data-a=inst]');g.wait_for_timeout(300)
  g.fill('#s-bw','60');g.fill('#s-by',str(Y-14));g.click('[data-a=setup]');g.wait_for_timeout(600)
  t=g.locator('#app').inner_text();check('jeugdmodus 14 jaar op Vandaag','Jeugdmodus, 14 jaar' in t and 'maximaal 95 pitches' in t,t[:500])
  g.click('nav [data-v=train]');g.wait_for_timeout(400);t=g.locator('#app').inner_text();check('jeugdworkout met uitleg','Jeugd 13 tot 16 jaar' in t or 'techniek eerst' in t,t[:600])
  # klacht aan werparm
  g.click('nav [data-v=dag]');g.wait_for_timeout(300);g.locator('[data-a=pain][data-r=elR]').first.click();g.click('#pv [data-v="5"]');g.click('#pk [data-v=gooi]');g.click('[data-a=psave]');g.wait_for_timeout(400)
  t=g.locator('#app').inner_text();check('klacht zichtbaar en regel actief','Rechterelleboog: 5' in t and 'Niet gooien en geen armtraining' in t or 'Onder 16 jaar gooi je niet' in t,t[t.find('Last of pijn'):][:600])
  g.screenshot(path='/tmp/f_pain.png',full_page=False)
  g.click('nav [data-v=train]');g.wait_for_timeout(300);t=g.locator('#app').inner_text();check('workout zonder armoefeningen','weggelaten door je klachten' in t,t[:500])
  g.click('nav [data-v=gooi]');g.wait_for_timeout(300);g.click('[data-a=gnew][data-v=bp]');g.wait_for_timeout(300);check('waarschuwing bij gooien met armklachten','Liever niet gooien' in g.locator('#dlg').inner_text())
  g.click('[data-a=gnew][data-ok="1"]');g.wait_for_timeout(300);check('toch loggen opent startscherm','gstart' in g.locator('#dlg').inner_html());g.click('#dlg [data-a=dx]')
  # wedstrijd loggen (gisteren) als 17-jarige
  g.evaluate(f"()=>{{}}");g.click('nav [data-v=set]');g.fill('#i6',str(Y-17));g.locator('#i6').dispatch_event('change');g.wait_for_timeout(300)
  g.click('nav [data-v=gooi]');g.wait_for_timeout(300);g.click('[data-a=glog]');y=(datetime.date.today()-datetime.timedelta(days=1)).isoformat()
  g.fill('#gl-d',y);g.fill('#gl-o','HCAW');g.fill('#gl-p','78');g.fill('#gl-ip','5.1');g.fill('#gl-k','6');g.fill('#gl-bb','2');g.fill('#gl-h','4');g.fill('#gl-s','50');g.click('[data-a=gfat][data-v="7"]');g.click('[data-a=glsave]');g.wait_for_timeout(500)
  t=g.locator('#app').inner_text();check('wedstrijd in lijst','5⅓ inn, 78 pitches' in t and '6 K, 2 BB, 4 H' in t,t[-800:])
  check('Pitch Smart rust na 78 pitches (17 jaar)','4 rustdagen' in t and 'Weer gooien vanaf' in t,t[:700])
  check('wedstrijd telt in belasting',g.evaluate("JSON.parse(localStorage.getItem('pt:cache')).C.games.list.some(x=>x.log&&x.log.p==78&&x.log.o==16)"))
  # opbouwschema
  g.click('[data-a=sub][data-v=plan]');g.wait_for_timeout(300);check('meetapparaat kiezen zichtbaar','Waarmee meet je je snelheid' in g.locator('#app').inner_text())
  g.click('[data-a=radar][data-v="Pocket Radar"]');g.click('[data-a=rampon]');g.wait_for_timeout(300);t=g.locator('#app').inner_text()
  check('opbouwschema actief','Opbouwschema, stap 1 van' in t,t[:900])
  # pijn opheffen om stap te kunnen doen: klacht naar 0
  g.click('nav [data-v=dag]');g.locator('[data-a=pain][data-r=elR]').first.click();g.click('#pv [data-v="0"]');g.click('#pk [data-v=gooi]');g.click('#pk [data-v=gooi]');g.click('[data-a=psave]');g.wait_for_timeout(300)
  g.evaluate("()=>{const x=JSON.parse(localStorage.getItem('pt:cache'));}")
  g.click('nav [data-v=gooi]');g.wait_for_timeout(300);t=g.locator('#app').inner_text();check('opbouw wacht op Pitch Smart-rust','Volgende stap vanaf' in t,t[:900])
  # instellingen: koppelingen verborgen, privacy links
  g.click('nav [data-v=set]');g.wait_for_timeout(300);t=g.locator('#app').inner_text();check('Google-koppelingen standaard verborgen','Automatische back-up naar Google Drive' not in t and 'Koppelingen' in t)
  check('privacy en voorwaarden gelinkt',g.locator('a[href="privacy.html"]').count()==1)
  g.goto('http://localhost:8136/privacy.html');check('privacypagina',"Privacyverklaring" in g.locator('h1').inner_text())
  check('geen JS-fouten',not er,er)
  # 12-jarige
  c2=b.new_context(viewport={'width':390,'height':844});k=c2.new_page();k.goto('http://localhost:8136/');k.wait_for_timeout(600);k.click('[data-a=inst]');k.fill('#s-bw','40');k.fill('#s-by',str(Y-12));k.click('[data-a=setup]');k.wait_for_timeout(500)
  k.click('nav [data-v=train]');k.wait_for_timeout(300);t=k.locator('#app').inner_text();check('12 jaar: bewegen zonder gewichten','Jeugd tot 13 jaar' in t,t[:500]);k.screenshot(path='/tmp/f_u13.png')
  b.close()
finally: sv.kill()
print(f"\n{ok} goed, {bad} fout")
