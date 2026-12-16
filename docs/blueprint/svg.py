CY="#22D3EE";VI="#A78BFA";GR="#34D399";RD="#F87171";AM="#FBBF24";GY="#64748B";BG="#0B1220";PN="#111B2E";TX="#E6EDF7";MU="#94A3B8"
DEFS=f'''<defs>
<marker id="a-cy" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{CY}"/></marker>
<marker id="a-gr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{GR}"/></marker>
<marker id="a-rd" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{RD}"/></marker>
<marker id="a-gy" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{MU}"/></marker>
<marker id="a-vi" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{VI}"/></marker>
<marker id="a-am" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{AM}"/></marker>
<linearGradient id="gl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{CY}"/><stop offset="1" stop-color="{VI}"/></linearGradient>
</defs>'''
MK={CY:"a-cy",GR:"a-gr",RD:"a-rd",MU:"a-gy",GY:"a-gy",VI:"a-vi",AM:"a-am"}
def svg(w,h,body): return f'<svg viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg" font-family="Inter, DejaVu Sans, sans-serif">{DEFS}{body}</svg>'
def T(x,y,s,size=12,fill=TX,weight=500,anchor="start",extra=""):
    return f'<text x="{x}" y="{y}" font-size="{size}" fill="{fill}" font-weight="{weight}" text-anchor="{anchor}" {extra}>{s}</text>'
def R(x,y,w,h,stroke=CY,fill=PN,rx=10,dash=None,sw=1.5,op=1):
    d=f' stroke-dasharray="{dash}"' if dash else ''
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d} opacity="{op}"/>'
def box(x,y,w,h,title,lines=(),c=CY,ts=12,ls=10,fill=PN,dash=None):
    s=R(x,y,w,h,c,fill,dash=dash)
    n=len(lines); total=ts+ (n*(ls+4) if n else 0)
    y0=y+(h-total)/2+ts-1
    s+=T(x+w/2,y0,title,ts,TX,700,"middle")
    for i,l in enumerate(lines): s+=T(x+w/2,y0+ts+3+(i+1)*(ls+3)-ls+ls-2,l,ls,MU,500,"middle")
    return s
def A(d,c=CY,dash=None,sw=1.8,both=False,label=None):
    m=MK[c]; ds=f' stroke-dasharray="{dash}"' if dash else ''
    st=f' marker-start="url(#{m})"' if both else ''
    return f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{sw}"{ds} marker-end="url(#{m})"{st}/>'
def num(x,y,n,c=CY):
    return f'<circle cx="{x}" cy="{y}" r="10" fill="{c}"/>'+T(x,y+4,str(n),11,BG,800,"middle")
def lock(x,y,c=GR,s=1):
    return f'<g transform="translate({x},{y}) scale({s})"><rect x="0" y="8" width="16" height="12" rx="2.5" fill="{c}"/><path d="M3.5,8 V5.5 a4.5,4.5 0 0 1 9,0 V8" fill="none" stroke="{c}" stroke-width="2"/></g>'
def shield(x,y,c=RD,s=1,mark="x"):
    m=f'<path d="M6,9 L14,17 M14,9 L6,17" stroke="{BG}" stroke-width="2.4" stroke-linecap="round"/>' if mark=="x" else f'<path d="M5.5,13 L9,16.5 L15,9.5" fill="none" stroke="{BG}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'
    return f'<g transform="translate({x},{y}) scale({s})"><path d="M10,0 L20,3.5 V12 C20,18 15.5,22.5 10,25 C4.5,22.5 0,18 0,12 V3.5 Z" fill="{c}"/>{m}</g>'
def pill(x,y,w,h,text,c,fs=10,fillop=0.15):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{h/2}" fill="{c}" fill-opacity="{fillop}" stroke="{c}" stroke-width="1.2"/>'+T(x+w/2,y+h/2+3.5,text,fs,c,700,"middle")
