# Test van de toegangsregels als verschillende gebruikers (coach, spelers, buitenstaander).
import subprocess,sys,json
U='postgres'
def q(sql,user=None,dev=None):
    pre="set role authenticated; set request.jwt.claim.sub='%s'; "%user if user else ""
    if dev is not None: pre+="set request.headers='%s'; "%json.dumps({"x-device-id":dev})
    r=subprocess.run(['psql','-h','/tmp','-p','5499','-U',U,'-d','postgres','-tA','-q','-c',pre+sql],capture_output=True,text=True)
    return (r.stdout.strip(), r.stderr.strip())
ok=0;bad=0
def check(name,res,expect_err=None,expect=None):
    global ok,bad
    out,err=res
    if expect_err: good= expect_err in err
    else: good= not err and (expect is None or out==expect)
    print(('OK  ' if good else 'FOUT')+' '+name+('' if good else f'  -> out={out!r} err={err[:160]!r}'))
    ok+=good;bad+=not good
C='11111111-1111-1111-1111-111111111111';P1='22222222-2222-2222-2222-222222222222';P2='33333333-3333-3333-3333-333333333333';X='44444444-4444-4444-4444-444444444444';C2='55555555-5555-5555-5555-555555555555'
q("delete from auth.users; insert into auth.users values ('%s'),('%s'),('%s'),('%s'),('%s')"%(C,P1,P2,X,C2))
D1='devP1-aaaaaaaaaaaaaaaa';D1b='devP1-bbbbbbbbbbbbbbbb';D2='devP2-cccccccccccccccc'
team,_=q("select create_team('Oosterhout Twins',3)",C); check('coach maakt team met 3 plekken',(team,''))
codes,_=q("select string_agg(code,',' order by code) from seats",None);codes=codes.split(',')
check('3 sleutels aangemaakt',(str(len(codes)),''),expect='3')
check('speler 1 claimt sleutel',q("select claim_seat('%s')"%codes[0].lower(),P1),expect='Oosterhout Twins')
check('speler 2 kan dezelfde sleutel niet gebruiken',q("select claim_seat('%s')"%codes[0],P2),expect_err='key_in_use')
check('speler 2 claimt eigen sleutel',q("select claim_seat('%s')"%codes[1],P2),expect='Oosterhout Twins')
check('speler 1 kan geen tweede team-sleutel claimen',q("select claim_seat('%s')"%codes[2],P1),expect_err='already_in_team')
check('onbekende sleutel',q("select claim_seat('PT-XXXX-XXXX')",X),expect_err='unknown_key')
check('speler 1 koppelt toestel',q("select bind_device('%s')"%D1,P1),expect='ok')
check('speler 1 schrijft vanaf eigen toestel',q("insert into docs(user_id,key,data) values('%s','t/1','{\"v\":90}'),('%s','logs','{\"chk\":1}'),('%s','s/2026-12-22','{}')"%(P1,P1,P1),P1,D1))
check('speler 1 schrijven zonder toestel-header geweigerd',q("insert into docs(user_id,key,data) values('%s','t/2','{}')"%P1,P1),expect_err='row-level security')
check('speler 1 vanaf ander toestel geweigerd',q("insert into docs(user_id,key,data) values('%s','t/3','{}')"%P1,P1,D1b),expect_err='row-level security')
check('nieuw toestel neemt over',q("select bind_device('%s')"%D1b,P1),expect='ok')
check('oud toestel is niet meer actief',q("select device_active('%s')"%D1,P1),expect='f')
check('oud toestel kan niet meer schrijven',q("update docs set data='{}' where user_id='%s' and key='t/1'"%P1,P1,D1),expect='')
check('...en de data is ongewijzigd',q("select data->>'v' from docs where key='t/1'"),expect='90')
for i in range(2): q("select bind_device('dev-switch-%d-xxxxxxxxxxxx')"%i,P1)
check('na 3 wissels per maand: limiet',q("select bind_device('dev-switch-9-xxxxxxxxxxxx')",P1),expect_err='device_limit')
check('coach geeft toestel vrij',q("select release_device('%s')"%P1,C),expect='')
check('daarna mag het nieuwe toestel',q("select bind_device('dev-switch-9-xxxxxxxxxxxx')",P1),expect='ok')
check('coach leest gooisessie speler 1',q("select count(*) from docs where user_id='%s' and key like 't/%%'"%P1,C),expect='1')
check('coach leest geen logs (check-in)',q("select count(*) from docs where user_id='%s' and key='logs'"%P1,C),expect='0')
check('coach logt bullpen voor speler 1',q("insert into docs(user_id,key,data) values('%s','t/coach1','{\"by\":\"coach\"}')"%P1,C))
check('updated_by is de coach',q("select updated_by from docs where key='t/coach1'"),expect=C)
check('coach mag logs van speler niet schrijven',q("insert into docs(user_id,key,data) values('%s','logs','{}') on conflict do nothing"%P1,C),expect_err='row-level security')
check('speler 2 ziet data speler 1 niet',q("select count(*) from docs where user_id='%s'"%P1,P2),expect='0')
check('buitenstaander ziet niets',q("select count(*) from docs",X),expect='0')
check('andere coach ziet niets',q("select count(*) from docs",C2),expect='0')
check('andere coach ziet sleutels niet',q("select count(*) from seats",C2),expect='0')
check('andere coach kan niet loggen voor speler 1',q("insert into docs(user_id,key,data) values('%s','t/x','{}')"%P1,C2),expect_err='row-level security')
check('speler ziet alleen eigen plek',q("select count(*) from seats",P1),expect='1')
check('coach kan plekken niet zelf verhogen',q("update teams set seats=50",C),expect_err='permission denied')
check('speler kan zich geen coach maken',q("update profiles set role='coach' where id='%s'"%P1,P1),expect_err='permission denied')
check('coach plant teamworkout',q("insert into plans(team_id,day,kind,title,data) values('%s','2026-12-23','workout','Onderlichaam','{}')"%team,C))
check('speler ziet teamworkout',q("select count(*) from plans",P1),expect='1')
check('speler kan geen workout plannen',q("insert into plans(team_id,day,kind) values('%s','2026-12-24','workout')"%team,P1),expect_err='row-level security')
check('buitenstaander ziet planning niet',q("select count(*) from plans",X),expect='0')
check('roster voor coach',q("select count(*) from team_roster('%s')"%team,C),expect='3')
check('naam zetten',q("select set_name('Finn')",P2),expect='')
check('me() voor speler',q("select me()->'team'->>'name'",P2),expect='Oosterhout Twins')
check('me() voor coach',q("select json_array_length(me()->'coach_of')",C),expect='1')
check('roster toont naam',q("select player_name from team_roster('%s') where player_id='%s'"%(team,P2),C),expect='Finn')
check('roster leeg voor ander',q("select count(*) from team_roster('%s')"%team,C2),expect='0')
seat,_=q("select id from seats where player_id='%s'"%P1)
newc,_=q("select release_seat('%s')"%seat,C);check('coach maakt plek vrij',(newc,''))
check('coach ziet speler 1 niet meer',q("select count(*) from docs where user_id='%s'"%P1,C),expect='0')
check('speler 1 houdt eigen data',q("select count(*) from docs where user_id='%s'"%P1,P1),expect='4')
check('oude sleutel werkt niet meer',q("select claim_seat('%s')"%codes[0],X),expect_err='unknown_key')
check('anon mag niets',q("set role anon; select count(*) from docs"),expect_err='permission denied')
print(f'\n{ok} goed, {bad} fout');sys.exit(bad)
