# Builds art/hydra.svg: the three-headed Hydra (Nora, Eric, Lance) for Cat Chess.
# Needs art/heads/*_clean.png (see clean_heads.py). Render with: node art/render.cjs
import base64, math, random
from PIL import Image
random.seed(7)
def b64(n): return base64.b64encode(open(f'art/heads/{n}_clean.png','rb').read()).decode()
def size(n): return Image.open(f'art/heads/{n}_clean.png').size
W=1024
# name: (centre x, top y, width, neck attach point)
heads={'nora':(215,300,380,(225,600)),'lance':(800,330,370,(795,590)),'eric':(512,60,470,(512,470))}
necks={n:((512+o,930),(512+o*1.2,780),(a[0]*0.6+512*0.4,a[1]+150),a) for n,o,a in [('nora',-120,heads['nora'][3]),('lance',120,heads['lance'][3]),('eric',0,heads['eric'][3])]}
necks['eric']=((512,930),(610,800),(420,640),heads['eric'][3])
necks['nora']=((400,930),(290,830),(340,700),heads['nora'][3])
necks['lance']=((624,930),(734,830),(684,700),heads['lance'][3])
def bez(p,t):
    u=1-t; return tuple(u**3*a+3*u*u*t*b+3*u*t*t*c+t**3*d for a,b,c,d in zip(*p))
def tangent(p,t):
    a,b=bez(p,max(0,t-.005)),bez(p,min(1,t+.005)); dx,dy=b[0]-a[0],b[1]-a[1]; L=math.hypot(dx,dy) or 1; return dx/L,dy/L
def tube(p,w0,w1,n=40,shift=0.0,frac=1.0):
    L,R=[],[]
    for i in range(n+1):
        t=i/n; x,y=bez(p,t); tx,ty=tangent(p,t); nx,ny=-ty,tx; w=(w0+(w1-w0)*t)/2
        c=shift*w; L.append((x+nx*(c+w*frac),y+ny*(c+w*frac))); R.append((x+nx*(c-w*frac),y+ny*(c-w*frac)))
    return L,R
def poly(pts): return ' '.join(f'{x:.1f},{y:.1f}' for x,y in pts)
def path(pts): return 'M'+' L'.join(f'{x:.1f} {y:.1f}' for x,y in pts)
o=[];A=o.append
A(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{W}" viewBox="0 0 {W} {W}">')
A('''<defs>
<radialGradient id="sky" cx="50%" cy="30%" r="80%"><stop offset="0" stop-color="#26403a"/><stop offset=".5" stop-color="#0e1c1a"/><stop offset="1" stop-color="#040807"/></radialGradient>
<radialGradient id="moon" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="#fff7e2"/><stop offset=".8" stop-color="#ecdcb4"/><stop offset="1" stop-color="#cfb685"/></radialGradient>
<radialGradient id="moonglow"><stop offset="0" stop-color="#f5d79a" stop-opacity=".45"/><stop offset="1" stop-color="#f5d79a" stop-opacity="0"/></radialGradient>
<pattern id="scales" width="22" height="16" patternUnits="userSpaceOnUse">
 <path d="M0 8 A11 8 0 0 0 22 8 M-11 16 A11 8 0 0 0 11 16 M11 16 A11 8 0 0 0 33 16 M-11 0 A11 8 0 0 0 11 0 M11 0 A11 8 0 0 0 33 0" fill="none" stroke="#5d8a5e" stroke-width="1.6"/>
</pattern>
<linearGradient id="belly" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8975e"/><stop offset="1" stop-color="#5e4a2a"/></linearGradient>
<linearGradient id="floorfade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#040807"/><stop offset=".45" stop-color="#040807" stop-opacity=".15"/><stop offset="1" stop-color="#040807" stop-opacity=".7"/></linearGradient>
<radialGradient id="vignette" cx="50%" cy="45%" r="70%"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".7"/></radialGradient>
<filter id="b4"><feGaussianBlur stdDeviation="4"/></filter>
<filter id="b10"><feGaussianBlur stdDeviation="10"/></filter>
<filter id="b30"><feGaussianBlur stdDeviation="30"/></filter>
<filter id="headglow" x="-20%" y="-20%" width="140%" height="140%">
 <feComponentTransfer in="SourceAlpha" result="solid"><feFuncA type="discrete" tableValues="0 0 0 1 1"/></feComponentTransfer>
 <feMorphology in="solid" operator="dilate" radius="2" result="d"/>
 <feGaussianBlur in="d" stdDeviation="9" result="g"/>
 <feFlood flood-color="#f2c46b" flood-opacity=".55"/><feComposite in2="g" operator="in" result="glow"/>
 <feOffset in="solid" dy="14" result="so"/><feGaussianBlur in="so" stdDeviation="12" result="sb"/>
 <feFlood flood-color="#000" flood-opacity=".6"/><feComposite in2="sb" operator="in" result="shadow"/>
 <feMerge><feMergeNode in="shadow"/><feMergeNode in="glow"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter>
</defs>''')
A(f'<rect width="{W}" height="{W}" fill="url(#sky)"/>')
for _ in range(110):
    x,y=random.uniform(0,W),random.uniform(0,620)
    A(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{random.choice([.7,1,1.3,1.8])}" fill="#fff6df" opacity="{random.uniform(.25,.9):.2f}"/>')
A('<circle cx="512" cy="290" r="400" fill="url(#moonglow)"/><circle cx="512" cy="290" r="260" fill="url(#moon)" opacity=".9"/>')
for x,y,r in [(430,215,36),(610,370,52),(585,190,22),(460,395,18)]: A(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#ad9765" opacity=".22"/>')
# floor
hy,by=780,1024
def X(f,y): t=(y-hy)/(by-hy); return 512+(f-4)/4*(320+t*900)
rows=[hy+(by-hy)*((i/8)**1.6) for i in range(9)]
for i in range(8):
    for f in range(8):
        y0,y1=rows[i],rows[i+1]
        A(f'<polygon points="{poly([(X(f,y0),y0),(X(f+1,y0),y0),(X(f+1,y1),y1),(X(f,y1),y1)])}" fill="{"#2c3d2c" if (i+f)%2 else "#0d1510"}"/>')
A(f'<rect y="{hy-2}" width="{W}" height="{by-hy+2}" fill="url(#floorfade)"/>')
A('<ellipse cx="512" cy="985" rx="380" ry="38" fill="#000" opacity=".75" filter="url(#b10)"/>')
def scaly(pts):
    A(f'<polygon points="{poly(pts)}" fill="#14261d"/>')
    A(f'<polygon points="{poly(pts)}" fill="url(#scales)" opacity=".3"/>')
RIM='#f0c46a'
tail=((730,960),(930,990),(1005,880),(935,815))
L,R=tube(tail,64,14); scaly(L+R[::-1])
A(f'<path d="{path(L)}" fill="none" stroke="{RIM}" stroke-opacity=".45" stroke-width="3" filter="url(#b4)"/>')
body=[(512+math.cos(math.pi+math.pi*i/40)*320, 985+math.sin(math.pi+math.pi*i/40)*200) for i in range(41)]
scaly(body)
A(f'<path d="{path(body)}" fill="none" stroke="{RIM}" stroke-opacity=".5" stroke-width="4" filter="url(#b4)"/>')
widths={'eric':(210,200),'nora':(185,175),'lance':(185,175)}
for name in ['nora','lance','eric']:
    p=necks[name]; w0,w1=widths[name]
    L,R=tube(p,w0,w1)
    A(f'<polygon points="{poly(L+R[::-1])}" fill="#000" opacity=".55" filter="url(#b10)" transform="translate(0,10)"/>')
    mid=len(L)//2
    outer = L if abs(L[mid][0]-512) > abs(R[mid][0]-512) else R
    if name=='eric': outer = L if L[mid][0] < R[mid][0] else R
    for k in range(3,33,3):
        t=k/40; x,y=outer[k]; tx,ty=tangent(p,t); cx_,cy_=bez(p,t); nx,ny=x-cx_,y-cy_; nl=math.hypot(nx,ny); nx,ny=nx/nl,ny/nl
        h=30+8*math.sin(k)
        tip=(x+nx*h-tx*12,y+ny*h-ty*12)
        A(f'<path d="M{x-tx*10:.1f} {y-ty*10:.1f} Q {x+nx*h*.4:.1f} {y+ny*h*.4:.1f} {tip[0]:.1f} {tip[1]:.1f} Q {x+nx*h*.3+tx*6:.1f} {y+ny*h*.3+ty*6:.1f} {x+tx*10:.1f} {y+ty*10:.1f} Z" fill="#0d1a13" stroke="{RIM}" stroke-opacity=".5" stroke-width="1.4"/>')
    scaly(L+R[::-1])
    bl,br=tube(p,w0,w1,shift=(-0.45 if outer is L else 0.45),frac=0.32)
    sl,sr=tube(p,w0,w1,shift=(-0.55 if outer is L else 0.55),frac=0.45)
    A(f'<polygon points="{poly(sl+sr[::-1])}" fill="#020504" opacity=".55" filter="url(#b10)"/>')
    A(f'<path d="{path(outer[:36])}" fill="none" stroke="{RIM}" stroke-opacity=".6" stroke-width="4" filter="url(#b4)"/>')
for name in ['nora','lance','eric']:
    cx,top,w,_=heads[name]; iw,ih=size(name); h=w*ih/iw
    A(f'<image href="data:image/png;base64,{b64(name)}" x="{cx-w/2:.1f}" y="{top:.1f}" width="{w}" height="{h:.1f}" filter="url(#headglow)"/>')
A('<ellipse cx="512" cy="900" rx="620" ry="60" fill="#c9d8c0" opacity=".13" filter="url(#b30)"/>')
A('<ellipse cx="260" cy="980" rx="300" ry="45" fill="#c9d8c0" opacity=".1" filter="url(#b30)"/>')
A(f'<rect width="{W}" height="{W}" fill="url(#vignette)"/>')
A('</svg>')
open('art/hydra.svg','w').write('\n'.join(o))
