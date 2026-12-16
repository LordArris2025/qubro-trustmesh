from diagrams import *

def firewall():
    """Two inspection surfaces: peer replies (4 stages) and peer network definitions (hard gate)."""
    b=''
    stages=[("Raw peer reply","untrusted bytes from the open web",RD,420),
            ("1  Size & content-type limit","reject oversized / non-JSON",AM,380),
            ("2  JSON parse + SCHEMA LOCK","keep only price · currency · eta · items · terms",VI,350),
            ("3  Rule scan on every string","role override · delimiters · hidden tags · asks · URLs",VI,320),
            ("4  Value sanity","price cap · ETA vs deadline",VI,260),
            ("Clean typed Quote","safe to rank — the LLM never sees free text",GR,240)]
    cx=250
    for i,(t,s,c,w) in enumerate(stages):
        y=10+i*60; x=cx-w/2
        b+=R(x,y,w,48,c,"#150F2A" if c==VI else PN)+T(cx,y+21,t,12,TX,700,"middle")+T(cx,y+37,s,9.5,MU,500,"middle")
        if i<5: b+=A(f"M{cx},{y+48} V{y+60}",c if i<4 else GR,sw=2)
    for i in (1,2,3):
        y=10+i*60+24; x=cx+stages[i][3]/2
        b+=A(f"M{x},{y} H500",RD,dash="4 4",sw=1.5)
    y4=10+4*60+24
    b+=A(f"M{cx+stages[4][3]/2},{y4} H500",AM,dash="4 4",sw=1.5)
    # quarantine (stages 1-3)
    b+=R(502,44,190,186,RD,"#1A1220",12)+shield(584,54,RD,1.0)
    b+=T(597,106,"QUARANTINE",12,RD,800,"middle")
    b+=T(597,122,"stages 1–3: peer blocked,",9.5,MU,500,"middle")+T(597,135,"trust delta −100",9.5,MU,500,"middle")
    b+=T(597,158,"Evidence record",10.5,TX,700,"middle")
    for i,l in enumerate(["stage + rule ids","payload hash","timestamp","dropped fields"]): b+=T(597,174+i*14,l,9.5,MU,500,"middle")
    # rejected (stage 4)
    b+=R(502,244,190,56,AM,"#1D1A10",12)+T(597,266,"REJECTED",12,AM,800,"middle")+T(597,282,"offer ineligible · no trust penalty",9.5,MU,500,"middle")
    # second surface
    b+=R(8,386,684,86,VI,"#150F2A",12,"6 4")+T(22,408,"SECOND SURFACE  ·  the peer's network definition (its instructions load into YOUR model)",10.5,VI,800)
    b+=T(22,430,"At verify time every string in the peer's .network.json is scanned with the same rules (reply-only rules for PII asks / URLs excluded).",10,MU,500)
    b+=T(22,446,"Any finding is a hard gate:",10,MU,500)+T(160,446,"NETWORK_INJECTION  ·  score 0  ·  peer quarantined  ·  logged to the ledger",10,RD,700)
    b+=T(22,462,"Signed files are also re-hashed on every load, so a peer cannot swap bytes after verification.",10,MU,500)
    return svg(700,484,b)

def gantt():
    x0,dw=150,68
    b=''
    days=["12 Dec","13 Dec","14 Dec","15 Dec","16 Dec","17 Dec","18 Dec"]
    for d in range(7):
        x=x0+d*dw
        b+=f'<rect x="{x}" y="38" width="{dw}" height="236" fill="{"#122036" if d%2==0 else "#0E1A2E"}"/>'+T(x+dw/2,22,f"D{d+1}",10,TX,800,"middle")+T(x+dw/2,34,days[d],8.5,MU,600,"middle")
    rows=[("SDK core + signer + demo",1,1,GR),("Official runtime + guard in browser",2,2,CY),("3 vendor nodes (signed, static)",3,3,GR),("Caller workspace UI",4,4,AM),
          ("Attack Playground + benchmark",5,5,RD),("Deploy + README + npm",6,6,VI),("Video + Devpost + checks",7,7,CY)]
    for i,(l,s,e,c) in enumerate(rows):
        y=46+i*32
        b+=T(10,y+15,l,10,TX,600)+f'<rect x="{x0+(s-1)*dw+3}" y="{y+2}" width="{(e-s+1)*dw-6}" height="20" rx="6" fill="{c}" fill-opacity="{1 if i==0 else .9}"/>'
    b+=T(x0+dw/2,46+15,"DONE",9,BG,800,"middle")
    b+=R(x0+7*dw+8,46,62,214,GY,"#0D1626",10,"4 4",1)
    b+=T(x0+7*dw+39,140,"BUFFER",10,MU,800,"middle")+T(x0+7*dw+39,156,"until",9,MU,500,"middle")+T(x0+7*dw+39,170,"11 Jan",10,AM,800,"middle")+T(x0+7*dw+39,184,"2027",10,AM,800,"middle")
    ms=[(1,"SDK alpha ✓"),(2,"Hook proven"),(3,"E2E negotiation"),(6,"Public URL"),(7,"Submit-ready")]
    for d,l in ms:
        x=x0+d*dw-dw/2
        b+=f'<path d="M{x},284 l8,8 l-8,8 l-8,-8 z" fill="{AM}"/>'+T(x,316,l,8.5,TX,700,"middle")
    b+=T(10,298,"MILESTONES",9.5,AM,800)
    return svg(700,330,b)
