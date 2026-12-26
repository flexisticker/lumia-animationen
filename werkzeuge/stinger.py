"""Stinger aus einem fal-Video (Motiv vor Schwarz): Aufbau 0–1,0 s … Bild voll … Abbau bis ca. 2,2 s, Umschaltpunkt immer 1000 ms.
python3 werkzeuge/stinger.py <video.mp4> <ziel.webm> <ton.mp3|-> [logo.png]"""
import sys,subprocess,json,numpy as np
from PIL import Image
from scipy import ndimage as nd
q,ziel,ton,logo=sys.argv[1],sys.argv[2],sys.argv[3],(sys.argv[4] if len(sys.argv)>4 else '')
w,h=map(int,subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=width,height','-of','csv=p=0',q]).decode().strip().split(',')[:2])
v=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',q,'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True,check=True).stdout,np.uint8).reshape(-1,h,w,3)
def maske(b):
    m=nd.gaussian_filter(b.max(2).astype(np.float32),1)>26
    r=9; p=np.pad(m,r,mode='edge'); d=nd.distance_transform_edt(~p)<=r; c=nd.distance_transform_edt(d)>r; c=c[r:-r,r:-r]|m      # Lücken im Motiv schließen
    l,n=nd.label(~c)                                          # nur kleine Löcher schließen, durch große sieht man hindurch
    if n: g=np.bincount(l.ravel()); g[0]=0; c=c|((g<c.size*.0012)&(g>0))[l]
    return c
def fuellen(f,m):                                             # schwarze Lücken im Motiv: Farbe vom nächsten Rand
    d=nd.binary_dilation((nd.gaussian_filter(f.max(2),1)<=34),iterations=3)&m
    if not d.any(): return f
    k=nd.distance_transform_edt(d,return_distances=False,return_indices=True); g=f[k[0],k[1]]; w=nd.gaussian_filter(g,(5,5,0)); z=nd.gaussian_filter(d.astype(np.float32),1.5)[...,None]; return f*(1-z)+w*z
ROH=np.array([(nd.gaussian_filter(b.max(2).astype(np.float32),1)>26).mean() for b in v])
M=[maske(b) for b in v]; anteil=np.array([m.mean() for m in M]); vv=anteil>.985; voll=np.where(vv&(ROH>=.955*np.median(ROH[vv])))[0]
a,b=voll[0],voll[-1]; start=max(0,np.where(anteil>.002)[0][0]-1); ende=min(len(v)-1,np.where(anteil>.002)[0][-1]+1)
W,H=(1080,1920) if h>w else (1920,1080); FPS=60; T1,T2,TE=.80,1.35 if logo else 1.2,2.15 if logo else 1.95
def quelle(t):
    if t<T1: x=t/T1; return start+(a-start)*(1-(1-x)**1.25)
    if t<T2: return a+(b-a)*min(1,(t-T1)/(T2-T1))*.999
    x=(t-T2)/(TE-T2); return b+(ende-b)*x**1.15
L=Image.open(logo).convert('RGBA') if logo else None
if L: f=min(W*.72/L.width,H*(.5 if h>w else .72)/L.height); L=L.resize((round(L.width*f),round(L.height*f)),Image.LANCZOS)
aus=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',f'{W}x{H}','-r',str(FPS),'-i','-']+(['-i',ton] if ton!='-' else [])+['-map','0:v']+(['-map','1:a','-c:a','libopus','-b:a','160k'] if ton!='-' else [])+['-c:v','libvpx-vp9','-pix_fmt','yuva420p','-b:v','6M','-crf','24','-cpu-used','4','-row-mt','1','-auto-alt-ref','0','-t',f'{TE+.4:.2f}',ziel],stdin=subprocess.PIPE)
def holen(i):
    i=int(np.clip(i,0,len(v)-1)); m=M[i].astype(np.float32); 
    if a<=i<=b: m[:]=1
    return fuellen(v[i].astype(np.float32),m>.5),m
import functools
@functools.lru_cache(4)
def gross(i):
    f,m=holen(i); m=np.clip(nd.gaussian_filter(m,1.1)*1.7-.62,0,1) if m.min()<1 else m
    f2=Image.fromarray(f.astype(np.uint8)).resize((W,H),Image.LANCZOS); m2=Image.fromarray((m*255).astype(np.uint8)).resize((W,H),Image.BICUBIC)
    return np.asarray(f2,np.float32),np.asarray(m2,np.float32)
n=round((TE+.4)*FPS)
for k in range(n):
    t=k/FPS
    if t>=TE: aus.stdin.write(bytes(W*H*4)); continue
    x=quelle(t); i=int(x); r=x-i; f,m=gross(i)
    if r>.02 and (T1<=t<T2): g,_=gross(min(i+1,len(v)-1)); f=f*(1-r)+g*r
    elif r>=.5: f,m=gross(min(i+1,len(v)-1))
    if T1<=t<=T2: m=np.full((H,W),255.)
    bild=Image.fromarray(np.dstack([f,m]).clip(0,255).astype(np.uint8),'RGBA')
    if L:
        z=(t-.62)/.34
        if 0<z:
            s=1+2.2*(min(z,1)-1)**3+1.2*(min(z,1)-1)**2; op=min(1,z*3)      # hineinspringen mit kleinem Überschwung
            if t>T2: y=(t-T2)/.24; s*=1+.9*y*y; op=max(0,1-y)
            s*=1+.03*max(0,t-.96)
            if s>.03 and op>0:
                l=L.resize((max(1,round(L.width*s)),max(1,round(L.height*s))),Image.BICUBIC)
                if op<1: l.putalpha(l.getchannel('A').point(lambda c:int(c*op)))
                lage=Image.new('RGBA',(W,H)); lage.paste(l,((W-l.width)//2,(H-l.height)//2)); bild=Image.alpha_composite(bild,lage)
    aus.stdin.write(bild.tobytes())
aus.stdin.close(); aus.wait(); print(ziel,'voll',round(a/24,2),round(b/24,2),'n',n)
