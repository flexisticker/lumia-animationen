"""Rechnet Feuerwerk, funkelnde Lichterketten und Kerzenflackern in das hochkante Silvester-Video (dort fiel vorher nur Schnee).
python3 werkzeuge/silvester-beleben.py <original.mp4> <ziel.mp4>   – nur EINMAL auf das Original anwenden (Git-Stand 931e1aa); Schleife bleibt nahtlos."""
import sys,subprocess,math,numpy as np
from PIL import Image
from scipy import ndimage as nd
q,ziel=sys.argv[1:3]; W,H,F=1080,1920,25; rng=np.random.default_rng(2027)
v=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',q,'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True,check=True).stdout,np.uint8).reshape(-1,H,W,3)
N=len(v); D=N/F; ruhe=np.median(v[::10],axis=0).astype(np.float32); r,g,b=ruhe[...,0],ruhe[...,1],ruhe[...,2]
# Himmel: dunkel und eher blau als warm, zusammenhängend von der Mitte aus, bis zu den Dächern
himmel=(ruhe.max(2)<95)&(b>=r-4); himmel[:380]=False; himmel[int(H*.47):]=False
himmel=nd.binary_opening(nd.binary_closing(himmel,iterations=4),iterations=5); l,_=nd.label(himmel); k=l[int(H*.33),W//2+40]; himmel=nd.binary_fill_holes(l==k) if k else himmel
Hm=nd.gaussian_filter(himmel.astype(np.float32),2)
warm=np.clip((r-150)/80,0,1)*np.clip((r-b-40)/60,0,1); warm=np.minimum(1,nd.gaussian_filter(warm,3)*1.7)      # Lichter
kerze=warm.copy(); kerze[:int(H*.62)]=0; kette=warm.copy(); kette[int(H*.62):]=0
zelle=nd.zoom(rng.random((H//24+2,W//24+2)),24,order=0)[:H,:W]; z2=nd.zoom(rng.integers(2,8,(H//24+2,W//24+2)),24,order=0)[:H,:W]
FARBEN=[(255,205,90),(255,90,140),(120,190,255),(190,120,255),(120,255,170),(255,255,235)]
x0,x1=np.where(himmel.any(0))[0][[0,-1]]; y0,y1=np.where(himmel.any(1))[0][[0,-1]]; print('Himmel',x0,x1,y0,y1,himmel.mean())
raketen=[]; t=.1
while t<D: raketen.append((t,rng.uniform(x0+130,x1-110),rng.uniform(y0+90,y0+(y1-y0)*.55),rng.uniform(150,260),FARBEN[len(raketen)%6],rng.integers(1<<30),FARBEN[(len(raketen)+3)%6])); t+=rng.uniform(.42,.72)
def zeichnen(E,x,y,c,s):
    xi,yi=x.astype(int),y.astype(int); o=(xi>=0)&(xi<W)&(yi>=0)&(yi<H)
    for k in range(3): np.add.at(E[...,k],(yi[o],xi[o]),(c[k]*s)[o] if np.ndim(s) else c[k]*s)
aus=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(F),'-i','-','-c:v','libx264','-preset','slow','-crf','21','-maxrate','7M','-bufsize','14M','-pix_fmt','yuv420p','-movflags','+faststart','-an',ziel],stdin=subprocess.PIPE)
for n in range(N):
    E=np.zeros((H,W,3),np.float32); t=n/F; blitz=np.zeros(3,np.float32)
    for (s,x,y,R,c,saat,c2) in raketen:
        a=(t-s)%D
        if a<.55:                                              # Aufstieg
            u=a/.55; yy=y1+(y-y1)*(1-(1-u)**2); k=np.arange(26); zeichnen(E,x+np.sin(k*.9+a*30)*1.2,yy+k*3.0,(255,200,120),np.linspace(1.6,0,26))
        elif a<2.75:                                           # Explosion, fällt und verglüht
            a-=.55; z=np.random.default_rng(saat); m=150; th=z.uniform(0,2*math.pi,m); ro=np.sqrt(z.uniform(.12,1,m)); auf=1-math.exp(-3.2*a); hell=max(0,1-a/2.15)**.95*min(1,.22+a*2.4)
            for j in range(14):
                aj=max(0,a-j*.022); f=1-math.exp(-3.2*aj); s1=hell*(1-j/14)*(1.5 if j==0 else .55)
                fl=.55+.45*np.sin(z.uniform(0,6,m)*0+th*40+a*26) if a>.9 else 1.; px=x+np.cos(th)*ro*R*f; py=y+np.sin(th)*ro*R*f+70*aj*aj
                innen=ro<.55; zeichnen(E,px[~innen],py[~innen],c,(np.ones(m)*s1*fl)[~innen]); zeichnen(E,px[innen],py[innen],c2,(np.ones(m)*s1*fl)[innen])
            if a<.4: blitz+=np.array(c)*(1-a/.4)*.05
    E=nd.gaussian_filter(E,(1.0,1.0,0))*8.5+nd.zoom(nd.gaussian_filter(E[::4,::4]*0+E.reshape(H//4,4,W//4,4,3).mean((1,3)),(4,4,0)),(4,4,1),order=1)*9
    B=v[n].astype(np.float32); ph=2*math.pi*t/D
    funk=.78+.42*np.sin(zelle*6.283+ph*z2*2); fk=1+.20*np.sin(ph*9)+.12*np.sin(ph*23+1.3)
    B*=(1+kette*(funk-1)*.75+kerze*(fk-1))[...,None]
    boden=np.clip((np.arange(H)-H*.5)/(H*.2),0,1)[:,None,None]
    B+=E*Hm[...,None]+blitz*Hm[...,None]*2+blitz*boden*.7
    aus.stdin.write(np.clip(B,0,255).astype(np.uint8).tobytes())
aus.stdin.close(); aus.wait()
