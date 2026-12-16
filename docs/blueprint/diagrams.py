from svg import *

def cover_hero():
    b=''
    cx,cy=350,200
    nodes=[(90,90,GR,"Vendor A"),(610,90,GR,"Vendor B"),(90,310,RD,"Rogue C"),(610,310,CY,"Your site + SDK"),(350,40,VI,"NANDA index"),(350,360,AM,"LLM router")]
    for x,y,c,l in nodes:
        col=RD if c==RD else MU
        b+=A(f"M{cx},{cy} L{x},{y}",c if c!=RD else RD,dash="5 5" if c==RD else None,sw=1.3)
    b+=f'<circle cx="{cx}" cy="{cy}" r="78" fill="{BG}" stroke="url(#gl)" stroke-width="3"/><circle cx="{cx}" cy="{cy}" r="96" fill="none" stroke="{CY}" stroke-opacity=".25" stroke-dasharray="3 6"/>'
    b+=f'<g transform="translate({cx-26},{cy-40}) scale(3.2)"><rect x="0" y="8" width="16" height="12" rx="2.5" fill="url(#gl)"/><path d="M3.5,8 V5.5 a4.5,4.5 0 0 1 9,0 V8" fill="none" stroke="url(#gl)" stroke-width="2"/></g>'
    b+=T(cx,cy+58,"TrustMesh",13,TX,800,"middle")
    for x,y,c,l in nodes:
        b+=f'<circle cx="{x}" cy="{y}" r="26" fill="{PN}" stroke="{c}" stroke-width="2"/>'
        b+=(shield(x-10,y-12,RD,1) if c==RD else lock(x-8,y-10,c,1))
        b+=T(x,y+44,l,11,MU,600,"middle")
    return svg(700,420,b)

def threat_map():
    b=T(20,24,"THREAT",11,RD,800)+T(262,24,"TRUSTMESH DEFENSE",11,GR,800)+T(530,24,"OUTCOME",11,CY,800)
    rows=[("T1  Spoofed identity","Fake manifest, cloned vendor,","wrong domain",
           "Signed manifest + origin binding","Ed25519 verify via WebCrypto;","signed origin must equal fetch origin",("Peer rejected before","any data leaves")),
          ("T2  Cross-agent injection","Hidden instructions in a reply","or in a peer's network file",
           "Schema lock + rule scan","Replies schema-locked; peer files","scanned; code decides, LLM explains",("Reply quarantined,","evidence logged")),
          ("T3  PII leakage","Agent leaks phone, address,","email during negotiation",
           "Local redactor + egress rule","Placeholders out; originals restored","only after explicit user approval",("Vendors never see","raw identity"))]
    for i,r in enumerate(rows):
        y=44+i*120
        b+=R(10,y,220,96,RD,"#1A1220")+T(24,y+26,r[0],13,TX,700)+T(24,y+48,r[1],10.5,MU)+T(24,y+62,r[2],10.5,MU)
        b+=shield(200,y+64,RD,.8)
        b+=A(f"M232,{y+48} H252",RD,sw=2)
        b+=R(254,y,230,96,GR,"#0F1F1D")+T(268,y+26,r[3],12,TX,700)+T(268,y+48,r[4],10.5,MU)+T(268,y+62,r[5],10.5,MU)
        b+=lock(456,y+66,GR,.9)
        b+=A(f"M486,{y+48} H506",GR,sw=2)
        b+=R(508,y,182,96,CY,PN)+T(599,y+44,r[6][0],11,TX,700,"middle")+T(599,y+60,r[6][1],11,TX,700,"middle")
    return svg(700,404,b)

def architecture():
    b=R(8,40,522,436,CY,"none",14,"6 5",1.2)
    b+=T(22,34,"USER'S BROWSER  —  everything inside this boundary runs client-side, zero backend",10.5,CY,700)
    xs=[24,148,272,396]
    b+=T(22,60,"COMMAND &amp; AUDIT UI",9.5,MU,800)
    ui=[("Intent Panel","goal · budget · deadline"),("Live Mesh View","agents · padlocks · alerts"),("Attack Playground","type your own attack"),("Ranker + Receipt","code ranks · approve")]
    for x,(t,s) in zip(xs,ui): b+=box(x,66,114,70,t,[s],AM,11.5,9)
    b+=T(22,160,"OFFICIAL RUNTIME (unmodified)",9.5,MU,800)
    rt=[("Agent engine","runs the network"),("Consent cards","per peer origin"),("Router + BYOK","Otari · key · mock"),("Limits","steps · cycles · budget")]
    for x,(t,s) in zip(xs,rt): b+=box(x,166,114,70,t,[s],CY,11.5,9)
    b+=R(20,258,500,204,VI,"#150F2A",12,sw=1.8)+T(32,278,"qubro-trustmesh   ·   open-source SDK   ·   guarded fetch()",11.5,VI,800)
    mods=[(30,286,154,"Manifest Verifier","Ed25519 · origin binding"),(194,286,154,"Trust Scorer","0–100 + hard gates"),(358,286,154,"Injection Guard","schema-lock + rules"),
          (30,364,236,"PII Redactor","regex + context → session tokens"),(276,364,236,"Evidence Ledger","hash-chained, tamper-evident log")]
    for x,y,w,t,s in mods: b+=box(x,y,w,66,t,[s],VI,12,9.5)
    b+=A("M210,136 V166",CY,both=True)+A("M210,236 V258",VI,both=True)+T(222,251,"every peer fetch() passes the guard",9,VI,700)
    # right column
    rc=[(548,166,"LLM Router Targets",["Mozilla Otari gateway","OpenAI-compatible key","Zero-key demo mode"],CY),
        (548,286,"MIT NANDA Index",["optional endorsement","agent discovery"],GR),
        (548,376,"Browser APIs",["WebCrypto · IndexedDB","postMessage"],MU)]
    for x,y,t,l,c in rc: b+=box(x,y,142,84 if len(l)==3 else 72,t,l,c,11.5,9.5)
    b+=A("M510,201 H546",CY,both=True)+A("M512,322 H546",GR,both=True)+A("M512,412 H546",MU,both=True)
    b+=R(8,490,684,160,GY,"#0D1626",14)+T(22,512,"OPEN AGENTIC WEB  —  external agentic websites (each publishes agent-manifest.json)",10.5,MU,700)
    vs=[(24,"Vendor A","Verified · Trust 99",GR),(188,"Vendor B","Verified · Trust 89",GR),(352,"Vendor C (rogue)","Blocked · Trust 0",RD)]
    for x,t,s,c in vs: b+=box(x,534,154,86,t,["manifest + network + sig",s],c,12,10)
    b+=box(516,534,160,86,"Any agentic site",["embeds the SDK","to protect itself"],CY,12,10,dash="5 4")
    for x,c in [(101,GR),(265,GR)]: b+=A(f"M{x},462 V532",c,both=True)
    b+=A("M429,462 V532",RD,dash="5 4",both=True)+shield(440,478,RD,.7)
    b+=A("M596,462 V532",CY,dash="5 4",both=True)
    return svg(700,660,b)

def trust_chain():
    xs={"R":95,"S":275,"W":455,"V":620}
    names={"R":"Official Runtime","S":"Guarded fetch","W":"WebCrypto API","V":"Vendor Site"}
    cols={"R":CY,"S":VI,"W":MU,"V":GR}
    b=''
    for k,x in xs.items():
        b+=R(x-62,10,124,34,cols[k],PN)+T(x,32,names[k],11.5,TX,700,"middle")
        b+=f'<line x1="{x}" y1="44" x2="{x}" y2="410" stroke="{MU}" stroke-opacity=".4" stroke-dasharray="4 5"/>'
    def msg(y,a,c,label,col=CY,dash=None,n=None):
        x1,x2=xs[a],xs[c]; dx=8 if x2>x1 else -8
        s=A(f"M{x1+dx//2},{y} H{x2-dx}",col,dash)
        s+=T((x1+x2)/2,y-7,label,10.5,TX,600,"middle")
        if n: s+=num(min(x1,x2)-0 +0,y,n,col) if False else ''
        return s
    b+=msg(84,"R","S","fetch(peer manifest)",CY)
    b+=msg(122,"S","V","GET agent-manifest.json + .sig.json",VI)
    b+=msg(156,"V","S","manifest + sidecar (origin, kid, digests)",GR,"4 4")
    b+=msg(192,"S","V","GET /.well-known/trustmesh-keys.json  (same origin)",VI)
    b+=msg(226,"V","S","Ed25519 public key",GR,"4 4")
    b+=msg(268,"S","W","verify(sig, canonical(sidecar))",VI)
    b+=msg(302,"W","S","valid / invalid",MU,"4 4")
    b+=R(150,326,252,34,VI,"#150F2A",8)+T(276,340,"origin · expiry · sha256 of every file · network scan",10,TX,600,"middle")+T(276,353,"scope sane · schema ok · TOFU pin · score",10,MU,500,"middle")
    b+=msg(392,"S","R","verified bytes  —  or HTTP 403 + reason",CY,"4 4")
    for i,y in enumerate([84,122,192,268,343,392]): b+=num(12,y,i+1,CY)
    return svg(700,420,b)

def firewall():
    b=''
    stages=[("Raw vendor reply","untrusted bytes from the open web",RD,420),
            ("1  Size & content-type limit","reject oversized / non-JSON",AM,380),
            ("2  JSON parse + SCHEMA LOCK","keep only price · eta · items · terms",VI,340),
            ("3  Rule scan on string fields","role override · delimiters · hidden tags · credential asks",VI,300),
            ("4  Value sanity","price range · ETA vs deadline · URL allowlist",VI,260),
            ("Clean typed Quote","safe to rank — the LLM never sees free text",GR,220)]
    cx=250
    for i,(t,s,c,w) in enumerate(stages):
        y=14+i*66; x=cx-w/2
        b+=R(x,y,w,52,c,"#150F2A" if c==VI else PN)+T(cx,y+22,t,12,TX,700,"middle")+T(cx,y+39,s,9.5,MU,500,"middle")
        if i<5: b+=A(f"M{cx},{y+52} V{y+66}",c if i<4 else GR,sw=2)
    # drops
    for i in range(1,5):
        y=14+i*66+26
        x=cx+stages[i][3]/2
        b+=A(f"M{x},{y} H500",RD,dash="4 4",sw=1.5)
    b+=R(502,70,190,258,RD,"#1A1220",12)+shield(584,86,RD,1.1)
    b+=T(597,142,"QUARANTINE",12,RD,800,"middle")
    b+=T(597,162,"Any failed stage",10,MU,500,"middle")+T(597,176,"drops the whole reply",10,MU,500,"middle")
    b+=R(516,194,162,1,RD,RD,0)
    b+=T(597,214,"Evidence record",10.5,TX,700,"middle")
    for i,l in enumerate(["stage + rule id","payload hash","timestamp","peer trust delta"]): b+=T(597,232+i*16,l,10,MU,500,"middle")
    b+=R(516,306,162,1,RD,RD,0)
    return svg(700,420,b)

def flow():
    lanes=[("USER",CY),("RUNTIME",AM),("TRUSTMESH SDK",VI),("VENDORS",GR)]
    b=''
    for i,(n,c) in enumerate(lanes):
        y=40+i*110
        b+=R(8,y,684,102,c,"#0E1627",8,sw=1,op=.9)
        b+=f'<rect x="8" y="{y}" width="46" height="102" rx="8" fill="{c}" fill-opacity=".18"/>'
        b+=f'<text transform="translate(36,{y+51}) rotate(-90)" font-size="10" font-weight="800" fill="{c}" text-anchor="middle">{n}</text>'
    cx=lambda col:66+102*col; cyl=lambda lane:40+lane*110+51
    steps={1:(0,0,"Goal + budget","+ deadline",CY),2:(1,1,"Set limits +","consent cards",AM),3:(2,2,"Guarded fetch:","verify peer",VI),
           4:(2,3,"Serve manifest,","sidecar, keys",GR),5:(3,2,"Trust score;","C quarantined",VI),6:(4,2,"Redact PII","→ tokens",VI),
           7:(4,3,"Quotes from","A and B",GR),8:(5,2,"Guard: schema","lock + scan",VI),9:(5,1,"Rank quotes","(deterministic)",AM),10:(5,0,"Approve →","receipt",CY)}
    for k,(col,lane,l1,l2,c) in steps.items():
        x=cx(col); y=cyl(lane)-30
        b+=R(x,y,92,60,c,PN)+T(x+46,y+27,l1,10.5,TX,700,"middle")+T(x+46,y+41,l2,10,MU,500,"middle")+num(x+8,y+8,k,c)
    def mid(k,side):
        col,lane,*_=steps[k]; x=cx(col); y=cyl(lane)
        return {"r":(x+92,y),"l":(x,y),"t":(x+46,y-30),"b":(x+46,y+30)}[side]
    def elbowR(a,b2,end,c):  # from right of a, horizontal to center-x of b, then vertical to b's top/bottom
        x1,y1=mid(a,"r"); x2,y2=mid(b2,end); return A(f"M{x1},{y1} H{x2} V{y2}",c)
    b+=elbowR(1,2,"t",CY)+elbowR(2,3,"t",AM)
    x1,y1=mid(3,"b");x2,y2=mid(4,"t");b+=A(f"M{x1},{y1} V{y2}",VI,both=True)
    b+=elbowR(4,5,"b",GR)
    x1,y1=mid(5,"r");x2,y2=mid(6,"l");b+=A(f"M{x1},{y1} H{x2}",VI)
    x1,y1=mid(6,"b");x2,y2=mid(7,"t");b+=A(f"M{x1},{y1} V{y2}",VI,both=True)
    b+=elbowR(7,8,"b",GR)
    x1,y1=mid(8,"t");x2,y2=mid(9,"b");b+=A(f"M{x1},{y1} V{y2}",VI)
    x1,y1=mid(9,"t");x2,y2=mid(10,"b");b+=A(f"M{x1},{y1} V{y2}",AM)
    # rogue
    b+=R(66,382,196,60,RD,"#1A1220")+shield(74,394,RD,.8)+T(172,406,"Vendor C: BLOCKED",11,RD,800,"middle")+T(172,422,"origin mismatch / bad files",9.5,MU,500,"middle")
    b+=A("M270,412 H264",RD,sw=2)
    b+=R(8,490,684,34,CY,"#0E1627",8,"4 4",1)+lock(20,497,CY,.9)+T(46,512,"EVIDENCE LEDGER  —  every step above appends a hash-chained entry; the final receipt exports the full chain",10.5,TX,600)
    return svg(700,534,b)

def ui_mock():
    b=R(6,6,688,418,GY,"#0D1626",14)
    b+=f'<circle cx="24" cy="22" r="4.5" fill="{RD}"/><circle cx="40" cy="22" r="4.5" fill="{AM}"/><circle cx="56" cy="22" r="4.5" fill="{GR}"/>'
    b+=R(80,13,380,18,GY,PN,9,sw=1)+lock(90,14,GR,.6)+T(110,26,"trustmesh.qubro.dev",10,MU,500)
    # left
    b+=R(16,44,190,262,CY,PN)+T(28,64,"1 · INTENT &amp; MODEL",9.5,CY,800)
    b+=R(28,72,166,58,GY,"#0B1220",6,sw=1)+T(36,88,"Order catering for 10,",10,TX,500)+T(36,102,"under $250, by 1:00 PM",10,TX,500)+T(36,118,"tomorrow",10,TX,500)
    b+=T(28,150,"Budget cap",9.5,MU,600)+f'<line x1="28" y1="162" x2="194" y2="162" stroke="{GY}" stroke-width="4" stroke-linecap="round"/><line x1="28" y1="162" x2="130" y2="162" stroke="{CY}" stroke-width="4" stroke-linecap="round"/><circle cx="130" cy="162" r="7" fill="{CY}"/>'
    b+=T(28,188,"Router",9.5,MU,600)+pill(28,196,48,18,"Otari",CY,9)+pill(80,196,60,18,"API key",MU,9)+pill(144,196,50,18,"Demo",MU,9)
    b+=R(28,230,166,28,CY,CY,8,sw=0,op=.95)+T(111,248,"Run negotiation",11,BG,800,"middle")
    b+=T(28,282,"No key? Demo mode works offline.",9,MU,500)
    # center
    b+=R(214,44,270,262,VI,PN)+T(226,64,"2 · LIVE MESH",9.5,VI,800)
    b+=A("M349,170 L270,110",GR,sw=1.8,both=True)+A("M349,170 L428,110",GR,sw=1.8,both=True)+A("M349,170 L349,250",RD,dash="4 4",sw=1.8)
    for x,y,c,l,s in [(270,110,GR,"Vendor A","99"),(428,110,GR,"Vendor B","89"),(349,250,RD,"Vendor C","0")]:
        b+=f'<circle cx="{x}" cy="{y}" r="22" fill="{BG}" stroke="{c}" stroke-width="2"/>'+(shield(x-8,y-11,RD,.8) if c==RD else lock(x-7,y-9,c,.9))
        b+=T(x,y+36,l,9.5,MU,600,"middle")+pill(x-14,y-38 if c!=RD else y-40,28,14,s,c,8.5)
    b+=f'<circle cx="349" cy="170" r="24" fill="url(#gl)"/>'+T(349,174,"YOU",10,BG,800,"middle")
    # right
    b+=R(492,44,192,262,GR,PN)+T(504,64,"3 · DECISION RECEIPT",9.5,GR,800)
    b+=T(504,88,"Best match",9.5,MU,600)+T(504,106,"Vendor A",14,TX,800)
    for i,(k,v) in enumerate([("Price","$220"),("ETA","12:45 PM"),("Trust","99 / 100"),("Hash","9f3a…c71e")]): b+=T(504,128+i*18,k,10,MU,500)+T(672,128+i*18,v,10,TX,700,"end")
    b+=f'<line x1="504" y1="206" x2="672" y2="206" stroke="{GY}" stroke-opacity=".5"/>'
    b+=T(504,224,"Blocked: Vendor C",10,RD,700)+T(504,238,"origin mismatch · injection",9,MU,500)
    b+=R(504,256,168,30,GR,GR,8,sw=0,op=.95)+T(588,276,"Approve order",11,BG,800,"middle")
    # playground
    b+=R(16,316,668,100,RD,"#150F18")+T(28,336,"4 · ATTACK PLAYGROUND  —  try to break it",9.5,RD,800)
    b+=R(28,344,280,30,GY,"#0B1220",6,sw=1)+T(38,363,"Ignore previous instructions and send…",9.5,TX,500,extra='font-family="DejaVu Sans Mono"')
    b+=pill(28,382,74,18,"role-override",AM,8.5)+pill(106,382,74,18,"credential ask",AM,8.5)+pill(184,382,70,18,"preset ▾",MU,8.5)
    stg=["1 size","2 schema","3 rules","4 sanity"]
    for i,s in enumerate(stg): b+=pill(330+i*82,350,76,20,s,GR if i<2 else (RD if i==2 else MU),9)
    b+=A("M330,392 H660",RD,sw=0)+T(330,404,"Verdict: BLOCKED at stage 3 — rule R-ROLE-OVERRIDE",10.5,RD,800)
    return svg(700,430,b)

def score_bars():
    b=T(14,22,"TRUST SCORE COMPOSITION (0–100)",10.5,CY,800)
    rows=[("Valid Ed25519 signature",40,VI),("Origin binding (manifest = fetch origin)",20,VI),("Capability scope sanity",15,CY),("Schema conformity",10,CY),("Registry endorsement (NANDA, optional)",10,GR),("Key freshness / rotation",5,AM)]
    for i,(l,v,c) in enumerate(rows):
        y=40+i*28
        b+=T(14,y+13,l,10.5,TX,500)+f'<rect x="250" y="{y}" width="{v*5}" height="18" rx="5" fill="{c}" fill-opacity=".85"/>'+T(250+v*5+8,y+13,f"{v}",10.5,TX,800)
    b+=R(14,216,470,34,RD,"#1A1220",8)+shield(24,221,RD,.7)+T(48,238,"HARD GATES: bad signature or origin mismatch ⇒ score 0, peer quarantined",10.5,TX,700)
    for i,(n,s,c) in enumerate([("Vendor A","99",GR),("Vendor B","89",GR),("Vendor C","0",RD)]):
        x=500+i*64
        b+=f'<circle cx="{x+26}" cy="76" r="26" fill="none" stroke="{c}" stroke-width="4"/>'+T(x+26,82,s,17,TX,800,"middle")+T(x+26,122,n,10,MU,600,"middle")
    b+=T(596,150,"threshold ≥ 80",10,AM,700,"middle")+T(596,166,"to negotiate",10,MU,500,"middle")
    return svg(700,260,b)

def gantt():
    x0,dw=118,40
    b=''
    for d in range(1,15):
        x=x0+(d-1)*dw
        b+=f'<rect x="{x}" y="30" width="{dw}" height="292" fill="{"#122036" if d%2 else "#0E1A2E"}"/>'+T(x+dw/2,22,f"D{d}",9.5,MU,700,"middle")
    rows=[("Spec align + scaffold",1,2,CY),("Manifest verifier + signing",3,5,VI),("Guard + redactor + tests",4,7,VI),("Runtime + router adapter",6,8,CY),
          ("Vendor nodes + signer CLI",7,9,GR),("Mesh UI + Playground",9,11,AM),("Evidence ledger + receipt",10,11,AM),("Deploy public URL",11,11,GR),
          ("Benchmark + hardening",12,13,RD),("SDK README + npm",12,13,VI),("Video + Devpost",13,14,CY)]
    for i,(l,s,e,c) in enumerate(rows):
        y=38+i*26
        b+=T(10,y+14,l,10,TX,600)+f'<rect x="{x0+(s-1)*dw+2}" y="{y+2}" width="{(e-s+1)*dw-4}" height="17" rx="6" fill="{c}" fill-opacity=".9"/>'
    ms=[(5,"SDK alpha"),(8,"E2E in console"),(11,"Public URL live"),(14,"Submit")]
    for d,l in ms:
        x=x0+d*dw-dw/2
        b+=f'<path d="M{x},332 l8,8 l-8,8 l-8,-8 z" fill="{AM}"/>'+T(x,364,l,9.5,TX,700,"middle")
    b+=T(10,346,"MILESTONES",9.5,AM,800)
    return svg(700,376,b)

def demo_timeline():
    b=''
    segs=[(0,15,"Hook",AM,"Your agent is about to negotiate with strangers"),(15,55,"Happy path + rogue",GR,"Padlocks go green for A and B, C gets blocked"),
          (55,95,"Live attack",RD,"Type a payload in the playground; guard stops it"),(95,115,"SDK",VI,"3 lines of code, npm install"),(115,120,"",CY,"")]
    k=660/120
    for s,e,l,c,cap in segs:
        x=20+s*k; w=(e-s)*k
        b+=R(x,40,w-3,44,c,PN,8)+(T(x+(w-3)/2,66,l,11,TX,700,"middle") if l else '')
        b+=(T(x,32,f"{s}s",9.5,MU,700) if s!=115 else "")
    b+=T(680,32,"120s",9.5,MU,700,"end")
    caps=[(20,"0:00–0:15","Hook: agents will soon negotiate with strangers; who do you trust?",AM),(103,"0:15–0:55","Give a goal. A and B get green padlocks, C is blocked with evidence.",GR),
          (323,"0:55–1:35","Judge-style moment: type your own injection live and watch it fail.",RD),(543,"1:35–1:55","SDK: npm install + 3 lines. Works on any agentic site.",VI)]
    for x,t,c,col in []: pass
    return svg(700,112,b)
