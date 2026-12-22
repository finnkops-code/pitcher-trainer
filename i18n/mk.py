import json
S=open('strings.txt').read().split('\n')
en=json.load(open('nl-en.json'));P=json.load(open('pairs.json'))
extra={
'es':{"Taal":"Idioma","Foto bovenaan":"Foto arriba","Kies een eigen foto voor bovenaan Vandaag en je workout, in plaats van de tekening. De foto blijft op deze telefoon.":"Elige tu propia foto para la parte de arriba de Hoy y de tu entrenamiento, en lugar del dibujo. La foto se queda en este teléfono.","Foto kiezen":"Elegir foto","Foto weghalen":"Quitar foto","Foto opgeslagen.":"Foto guardada.","Deze foto is te groot om op te slaan.":"Esta foto es demasiado grande para guardarla.","Deze foto kon niet worden geopend.":"No se pudo abrir esta foto.","Omhoog":"Subir"},
'ja':{"Taal":"言語","Foto bovenaan":"上部の写真","Kies een eigen foto voor bovenaan Vandaag en je workout, in plaats van de tekening. De foto blijft op deze telefoon.":"今日とワークアウトの上部に、イラストの代わりに自分の写真を表示します。写真はこのスマホにのみ保存されます。","Foto kiezen":"写真を選ぶ","Foto weghalen":"写真を外す","Foto opgeslagen.":"写真を保存しました。","Deze foto is te groot om op te slaan.":"この写真は大きすぎて保存できません。","Deze foto kon niet worden geopend.":"この写真を開けませんでした。","Omhoog":"上へ"}}
TS={'es':{"minuten":"minutos","oefeningen":"ejercicios","van":"de","en":"y","sessies":"sesiones","sessies).":"sesiones).","grond":"suelo","3B-kant":"lado 3B","1B-kant":"lado 1B","accuratesse":"precisión","worpen":"lanzamientos","tegen":"vs","gemiddeld":"de media","keer.":"veces.","punten":"puntos","zonder.":"sin.","naar":"a","aanpassen":"editar","gevonden.":"encontrados."},
'ja':{"minuten":"分","oefeningen":"種目","van":"/","en":"と","sessies":"セッション","sessies).":"セッション)。","grond":"地面","3B-kant":"三塁側","1B-kant":"一塁側","accuratesse":"精度","worpen":"球","tegen":"vs","gemiddeld":"平均","keer.":"回。","punten":"ポイント","zonder.":"なし。","naar":"→","aanpassen":"編集","gevonden.":"件見つかりました。"}}
R={'es':{
'"seconds":k.m=="min"?"minutes":"reps"},ush=id=>({seconds:" s",minutes:" min",reps:""})':'"segundos":k.m=="min"?"minutos":"repeticiones"},ush=id=>({segundos:" s",minutos:" min",repeticiones:""})',
'"rep":"reps"':'"repetición":"repeticiones"','" reps"':'" repeticiones"','" percentage points "':'" puntos porcentuales "','"lower":"higher"':'"menos":"más"','" points "':'" puntos "','"accuracy "':'"precisión "','kpi("acc","accuracy"':'kpi("acc","precisión"','"game":THR':'"partido":THR','"game":"games"':'"partido":"partidos"','" game":" games"':'" partido":" partidos"','" session":" sessions"':'" sesión":" sesiones"','"session":"sessions"':'"sesión":"sesiones"','" of "':'" de "','" logged, "':'" anotado, "','"batter "':'"bateador "','"on":"off"':'"sí":"no"','" vs "':'" contra "','"high":"low"':'"alta":"baja"','"same "':'"misma "','"less":"more"':'"menos":"más"','"sleep "':'"sueño "','"resting HR "':'"pulso en reposo "','" with "':'" con "','" added."':'" añadidos."','" fetched."':'" cargados."',
'DN':'["domingo","lunes","martes","miércoles","jueves","viernes","sábado"],MNE=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"]',
'"en-GB"':'"es-ES"','NUM':None,'"higher","lower"]':'"más","menos"]','"velo",.7':'"velo",.7','"accuracy",4,"points"':'"precisión",4,"puntos"','" day":" days"':'" día":" días"','" week":" weeks"':'" semana":" semanas"'},
'ja':{
'"seconds":k.m=="min"?"minutes":"reps"},ush=id=>({seconds:" s",minutes:" min",reps:""})':'"秒":k.m=="min"?"分":"回"},ush=id=>({秒:" 秒",分:" 分",回:" 回"})',
'"rep":"reps"':'"回":"回"','" reps"':'" 回"','" percentage points "':'" ポイント "','"lower":"higher"':'"低い":"高い"','" points "':'" ポイント "','"accuracy "':'"精度 "','kpi("acc","accuracy"':'kpi("acc","精度"','"game":THR':'"試合":THR','"game":"games"':'"試合":"試合"','" game":" games"':'" 試合":" 試合"','" session":" sessions"':'" セッション":" セッション"','"session":"sessions"':'"セッション":"セッション"','" of "':'" / "','" logged, "':'" 記録、"','"batter "':'"打者 "','"on":"off"':'"オン":"オフ"','" vs "':'" vs "','"high":"low"':'"高め":"低め"','"same "':'"同じ"','"less":"more"':'"低い":"高い"','"sleep "':'"睡眠 "','"resting HR "':'"安静時心拍 "','" with "':'" "','" added."':'" 件追加しました。"','" fetched."':'" 件取得しました。"',
'DN':'["日","月","火","水","木","金","土"],MNE=["1月","2月","3月","4月","5月","6月","7月","8月","9月","10月","11月","12月"]',
'"en-GB"':'"ja-JP"','NUM':'keep','"higher","lower"]':'"高い","低い"]','"velo",.7':'"球速",.7','"accuracy",4,"points"':'"精度",4,"ポイント"','" day":" days"':'" 日":" 日"','" week":" weeks"':'" 週":" 週"'}}
for L in ('es','ja'):
    d={}
    for fn in (L+'1.txt',L+'2.txt'):
        for l in open(fn):
            l=l.rstrip('\n')
            if l:n,t=l.split('|',1);d[S[int(n)-1]]=t
    d.update(extra[L])
    for row in json.load(open('new-strings-2.json')):d[row[0]]=row[1+('en','es','ja').index(L)]
    if L=="es":d["Foul"]="Foul"
    json.dump({"t":d,"ts":TS[L],"skip":sorted(set(en['skip']+["Español","日本語"]))},open(f'nl-{L}.json','w'),ensure_ascii=False,indent=0)
    out={}
    for f,lst in P.items():
        o=[]
        for a,b in lst:
            if a.startswith('nl=n=>'):
                if R[L]['NUM']: o.append([a,b])  # ja: punt als decimaal
                continue
            if a.startswith('"count "+I.n'):continue
            if a.startswith('[\"zondag'):o.append([a,R[L]['DN']]);continue
            if a=='.getDay()].slice(0,2)':
                if L=='es':o.append([a,'.getDay()].slice(0,3)'])
                continue
            if f=='engine.js' and a.startswith('["va"'):o.append([a,'["va",'+('"velo"' if L=='es' else '"球速"')+',.7,"mph",'+R[L]['"higher","lower"]']]);continue
            if f=='engine.js' and a.startswith('["acc"'):o.append([a,'["acc",'+R[L]['"accuracy",4,"points"']+',"'+R[L]['"higher","lower"]'].replace('"','').split(',')[0]+'","'+R[L]['"higher","lower"]'].replace('"','').replace(']','').split(',')[1]+'"]']);continue
            o.append([a,R[L].get(b,b)])
        out[f]=o
    out['app.js'].append([' sessies"} mee.',' sesiones"}.' if L=='es' else ' セッション"}。'])
    if L=='ja':
        out['app.js'].append(['return DN[x.getDay()].slice(0,2)+" "+x.getDate()+" "+MN[x.getMonth()]+(y?" "+x.getFullYear():"")','return(y?x.getFullYear()+"年":"")+(x.getMonth()+1)+"月"+x.getDate()+"日("+DN[x.getDay()]+")"'])
        out['app.js'].append(['return DN[x.getDay()]+" "+x.getDate()+" "+MN[x.getMonth()]','return(x.getMonth()+1)+"月"+x.getDate()+"日("+DN[x.getDay()]+"曜日)"'])
        out['app.js'].append(['${ds.getDate()} ${MN[ds.getMonth()]}','${ds.getMonth()+1}/${ds.getDate()}'])
        # ja-paren eerst toepassen voor MN-vervanging: zet ze vooraan
        out['app.js']=out['app.js'][-3:]+out['app.js'][:-3]
    if L=='ja':out['app.js']=[x for x in out['app.js'] if not x[0].startswith('MN[')]
    json.dump(out,open(f'pairs-{L}.json','w'),ensure_ascii=False,indent=0)
print('ok')
