# Rebuilds names.json tags, gender shares and ranks from SSA yob files (raw/yob*.txt from github.com/dxdc/babynames) and dxdc data/girls.csv, boys.csv. Paths at the top expect /tmp/src; adjust as needed.
import pickle,json,csv,re,collections,math,random
F,M=pickle.load(open('/tmp/build/ssa.pkl','rb'))
TOT=collections.Counter()
for S in (F,M):
    for n,ys in S.items():
        for y,c in ys.items(): TOT[y]+=c
d=json.load(open('/home/claude/namepond-web/names.json'))
DROP={'Meranda','Brittni','Moesha','Samatha','Magen','Cassondra','Brittnee','Tanesha','Britni','Brittaney','Ashlea'}
d=[x for x in d if x['n'] not in DROP]
# dxdc
dx={}
for fn,sx in [('girls.csv','F'),('boys.csv','M')]:
    for r in csv.DictReader(open('/tmp/src/dxdc/'+fn)):
        dx.setdefault(r['name'],{})[sx]=r
        for v in r['spelling_variants'].split(): dx.setdefault(v,{}).setdefault('var_of_'+sx,r['name'])
def cnt(n,a,b):
    f=sum(F.get(n,{}).get(y,0) for y in range(a,b+1)); m=sum(M.get(n,{}).get(y,0) for y in range(a,b+1)); return f,m
def share(n,a,b):
    s=0
    for y in range(a,b+1): s+=(F.get(n,{}).get(y,0)+M.get(n,{}).get(y,0))/TOT[y]
    return s/(b-a+1)
names={x['n'] for x in d}
for x in d:
    n=x['n']
    # ---- gender lean
    for a in (2010,1990,1880):
        f,m=cnt(n,a,2024)
        if f+m>=100 or a==1880: break
    g=round(100*f/(f+m)) if f+m else {'f':100,'m':0,'x':50}[x['c']]
    x['g']=g; x['c']='f' if g>=80 else 'm' if g<=20 else 'x'
    # ---- era
    dec={D:share(n,D,D+9 if D<2020 else 2024) for D in range(1900,2030,10)}
    pk=max(dec,key=dec.get); pv=dec[pk] or 1e-12
    now=dec[2020]; s1014=share(n,2010,2014); s2024=share(n,2020,2024)
    present=sum(1 for D,v in dec.items() if v>=4e-5)
    era=[]
    tot=sum(cnt(n,1880,2024))
    if tot<1500: pass
    elif present>=12 and pv/ (sorted(dec.values())[6] or 1e-12) < 6: era.append('classic')
    elif pk<=1930: era.append('vintage')
    elif 1940<=pk<=1995 and now<.25*pv: era.append('dated')
    if not era and (pk>=1990 or tot<1500): era.append('modern')
    if s2024>=1.7*s1014 and (F.get(n,{}).get(2024,0)+M.get(n,{}).get(2024,0))>=150: era.append('rising')
    if 'vintage' in era and now>=2*dec[1990] and now>=8e-5: era.append('revival')
    x['e']=era
    # ---- syllables, variants, biblical
    rows=dx.get(n,{}); row=rows.get('F' if g>=50 else 'M') or rows.get('M') or rows.get('F')
    if row:
        try:x['sy']=int(row['syllables'])
        except:pass
        av=[v for v in row['spelling_variants'].split() if v in names and v!=n]
        if row.get('biblical'): x['bib']=1
    else: av=[]
    vo=rows.get('var_of_F') or rows.get('var_of_M')
    if vo and vo in names and vo!=n: av=[vo]+av
    if av: x['av']=sorted(set(av))[:6]
# make variant links symmetric
rec={x['n']:sum(cnt(x['n'],2020,2024)) for x in d}
for i,n in enumerate(sorted(rec,key=lambda k:-rec[k])): idx0=1
order=sorted(rec,key=lambda k:-rec[k]); RK={n:i+1 for i,n in enumerate(order)}
for x in d: x['r']=RK[x['n']]
idx={x['n']:x for x in d}
for x in d:
    for v in x.get('av',[]):
        y=idx[v]; y.setdefault('av',[])
        if x['n'] not in y['av']: y['av'].append(x['n'])
# ---- meaning-based style themes
TH={
 'nature':r"\b(trees?|oak|ash|willow|flowers?|blossoms?|bloom\w*|rivers?|seas?|ocean|waters?|streams?|brooks?|springs? \(water\)|stones?|rocks?|earth|forests?|woods?|woodland|mountains?|fields?|meadows?|gardens?|roses?|lil(y|ies)|olives?|hills?|islands?|valleys?|lakes?|wolf|wolves|bears?|lions?|deer|fox|horses?|doves?|eagles?|birds?|leaf|leaves|sky|rain|wind|moon|stars?|sun|snow|winter|summer|autumn|dawn|ivy|laurel|myrtle|heather|jasmine|violet|daisy|iris|hazel|juniper|cedar|pine|birch|berry|fern|moss|clover|wren|robin|raven|falcon|hawk|lark|swan|bee|honey|pearl|jewel|gem|coral|amber|ruby|jade|opal)\b",
 'strong':r"\b(strong|strength|warriors?|brave|bravery|courage\w*|valiant|bold|mighty|might|powerful|power|protect\w*|defend\w*|guardian|battle|war|army|fighter|soldier|hero|heroic|fierce|hard|firm|steadfast|iron|steel|spear|sword|helmet|victor\w*|victory|conqueror|champion)\b",
 'gentle':r"\b(peace\w*|gentle|calm|kind|kindness|grace|gracious|graceful|pure|purity|sweet\w*|serene|serenity|tender|mild|soft|dove|lamb|beloved|love|loved|lovely|loving|darling|dear|friend\w*|heart|mercy|merciful|harmony|tranquil\w*|quiet)\b",
 'bright':r"\b(bright\w*|light|shining|shine|radian\w*|glow\w*|brilliant|luminous|clear|fair|dawn|sunshine|sunny|sun|fire|fiery|flame|spark\w*|joy\w*|happy|happiness|cheer\w*|merry|laugh\w*|delight\w*|bliss\w*|lucky|fortunate|blessed|smile|gold\w*|star|radiant)\b",
 'noble':r"\b(noble\w*|nobility|kings?|queens?|royal|regal|princes?|princess|lords?|lady|ruler|reign\w*|crown\w*|chief\w*|leaders?|famous|renowned|glory|glorious|honou?r\w*|majest\w*|sovereign|emperor|empress|duke|earl)\b",
 'faith':r"\b(god|gods|lord|divine|holy|blessed|blessing|bless\w*|angel\w*|heaven\w*|saints?|faith\w*|prayer|praise\w*|gift of god|god's|yahweh|jehovah|christ\w*|grace of god|sacred|worship)\b",
 'wise':r"\b(wise|wisdom|counsel\w*|knowledge|clever|intelligen\w*|learned|scholar|sage|thought|understanding)\b",
}
TH={k:re.compile(v,re.I) for k,v in TH.items()}
QUOTE=re.compile(r"(?:mean(?:s|ing)|translat\w+ (?:to|as)|derived from[^.]{0,40}?(?:word|term) (?:for|meaning))\s*['\"“‘]([^'\"”’]{2,60})['\"”’]",re.I)
NOISE=re.compile(r"strong (connection|presence|following|tradition|ties|appeal|association|roots|cultural|popularity|influence|sense)|stars? (in|of) (the )?(film|show|series|tv|movie)|pop star|rock (star|music|band)|famous for|lord of the rings|the lord\b",re.I)
for x in d:
    m=x.get('m','') or ''
    glosses=' '.join(QUOTE.findall(x.get('t','') or ''))
    text=NOISE.sub(' ',m+' . '+glosses)
    th=[k for k,rx in TH.items() if rx.search(text)]
    if 'faith' in th and 'gentle' in th and not re.search(r"\b(peace|gentle|calm|kind|pure|sweet|tender|love|dear|friend|mercy|harmony)",text,re.I): th.remove('gentle')
    if x.get('bib') and 'faith' not in th and re.search(r"\b(bible|biblical|old testament|new testament|apostle|prophet)",x.get('t',''),re.I): th.append('faith')
    lit=bool(re.search(r"shakespeare|austen|dickens|tolkien|bront|tennyson|thackeray|hardy's|eliot's|tolstoy|milton|byron|keats|poem by|novel by|play by|heroine of|(protagonist|character|heroine) (in|of) [^.]{0,40}(novel|play|poem)|(novel|play|poem) [^.]{0,30}(character|heroine)",x.get('t',''),re.I))
    v=th+x['e']
    if lit: v.append('literary')
    L=len(x['n'])
    if L<=4: v.append('short')
    if L>=8: v.append('long')
    if x['r']>2500: v.append('unique')
    if x['r']<=150: v.append('popular')
    x['v']=sorted(set(v))
    del x['e']
fx=json.load(open(__file__.rsplit('/',1)[0]+'/mfix.json'))
for x in d:
    if x['n'] in fx and not x.get('m'):
        m,t=fx[x['n']];x['m']=m;x['v']=sorted(set(x['v']+t.split()))
json.dump(d,open('/tmp/build/names.json','w'),ensure_ascii=False,separators=(',',':'))
c=collections.Counter(t for x in d for t in x['v']);print(len(d),dict(c))
print(collections.Counter(x['c'] for x in d))
random.seed(7)
for t in ['strong','gentle','nature','bright','noble','faith','classic','vintage','revival','modern','dated','rising','literary']:
    s=random.sample([x for x in d if t in x['v']],8)
    print(t,'|',', '.join(f"{x['n']}({(x.get('m') or '')[:28]})" for x in s))
for n in ['Olivia','Hazel','Clara','Brittany','Theodore','Jayden','Avery','Jordan','Bailey','Sione','Brenner','Tennessee','Katherine','Aiden']:
    x=idx.get(n)
    if x: print(n,x['c'],x['g'],x['v'],x.get('av'),x.get('sy'))
