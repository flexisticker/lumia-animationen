# Musik je Stufe: Drop der Musik auf den ersten großen Einschlag im Bild; je höher, desto lauter, mit Anlauf (Riser) und Bass-Schlag
# Aufruf im Ordner mit roh/<id>.mp4 (von fal) und leerem mp4/: python3 .../like-musik.py [id …] → mp4/<id>.mp4; danach freistellen.py. Prompts: like-prompts.json
import os,subprocess,numpy as np,json,re,sys
from concurrent.futures import ThreadPoolExecutor as T
M=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','medien','musik',''); R=48000
L=[('seifenherzen',0,'funk-5'),('gluehherz',0,'chiptune-2'),('herzballons',1,'chiptune-5'),('rosenherz',1,'funk-3'),('neonherz',2,'party-3'),('herzkanone',2,'party-2'),('herzpokal',3,'synthwave-6'),('herzfeuerwerk',3,'synthwave-4'),
 ('phoenixkueken',4,'hype-10'),('kristallherz',4,'hype'),('roboterherz',5,'hype-7'),('drachenbaby',5,'hype-4'),('goldregen',6,'hype-2'),('blitzherz',6,'hype-3'),('phoenix',7,'hype-6'),('golddrache',7,'hype-9'),
 ('meteore',8,'hype-3',1),('eisdrache',8,'hype-10',1),('lavatitan',9,'hype-8',1),('kristallpalast',9,'hype-6',1),('sternenwal',10,'hype-5',1),('supernova',10,'hype-9',1),('kroenung',11,'hype-5'),('drachephoenix',11,'hype-8')]
def lies(f,r=R,c=2): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac',str(c),'-ar',str(r),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).reshape(-1,c).astype(np.float64)
def hf(x,ms): h=int(R*ms/1000); m=np.abs(x).max(1); return np.sqrt((m[:len(m)//h*h].reshape(-1,h)**2).mean(1))
def drops(a):
    m=a.mean(1)[::4]; r=R//4; h=r//20; w=m[:len(m)//h*h].reshape(-1,h)*np.hanning(h); S=np.abs(np.fft.rfft(w)); fr=np.fft.rfftfreq(h,1/r)
    e=np.sqrt((S**2).mean(1)); b=np.sqrt((S[:,fr<150]**2).mean(1)); fl=np.r_[0,np.maximum(np.diff(S,axis=0),0).sum(1)]
    p=sorted(((e[i:i+90].mean()/e.mean()+b[i:i+90].mean()/b.mean()+.6*min(3,b[i:i+90].mean()/(b[i-30:i].mean()+1e-6))+.2*fl[i]/fl.mean(),i) for i in range(60,len(e)-110)),reverse=True); out=[]
    for s,i in p:
        if all(abs(i-j)>300 for j in out): out.append(i)
        if len(out)==3: break
    return [i/20 for i in out]
def rms(x): return np.sqrt((x**2).mean())+1e-9
def f(z):
    n,st,mu,*k=z; k=k[0] if k else 0; fx=lies(f'roh/{n}.mp4'); N=len(fx); g=st/11
    e=hf(fx,50); d=np.r_[0,np.maximum(e[1:]-e[:-1],0)]; a,b=6,46; t=(a+int(np.argmax(d[a:b])))/20     # Einschlag zwischen 0,3 und 2,3 s
    m=lies(M+mu+'.mp3'); q=drops(m); q=q[min(k,len(q)-1)]; s=int((q-t)*R); m=m[s:s+N].copy()
    m/=rms(m[int(t*R):]); fx=fx/rms(fx); i=int(t*R); x=np.arange(N)/R
    if st>=3: m[:i]*=np.linspace(.35,.8,i)[:,None]
    y=m*(.55+.5*g)+fx*(.75+.15*g)
    if st>=3:                                                                                   # Anlauf + Bass-Schlag
        rng=np.random.default_rng(1); ri=np.diff(rng.standard_normal((i+1,2)),axis=0)*np.linspace(0,1,i)[:,None]**2; y[:i]+=ri*.35*g
        v=np.maximum(x-t,0); boom=np.sin(2*np.pi*(38*v+14*(1-np.exp(-v*9))))*np.exp(-v*2.6)*(x>=t); y+=boom[:,None]*(.8+2*g)
    if st>=8:                                                                                   # zweiter Schlag kurz vor Schluss
        v=np.maximum(x-3.6,0); y+=(np.sin(2*np.pi*(34*v+16*(1-np.exp(-v*9))))*np.exp(-v*3)*(x>=3.6))[:,None]*2.2*g
    au=np.clip((x[-1]-x)/.45,0,1)[:,None]; ein=np.clip(x/.03,0,1)[:,None]; y*=au*ein; y=y/np.abs(y).max()*.9
    ziel=-18+7*g; roh=y.astype(np.float32).tobytes(); basis=['ffmpeg','-hide_banner','-f','f32le','-ar',str(R),'-ac','2','-i','-']
    def lufs(d): return float(re.findall(r'I:\s+(-?[\d.]+) LUFS',subprocess.run(basis+['-af','ebur128','-f','null','-'],input=d,capture_output=True).stderr.decode())[-1])
    gain=ziel-lufs(roh)
    for _ in range(3):                                                                          # Begrenzer frisst Lautheit → nachregeln
        r=subprocess.run(basis+['-af',f'volume={gain}dB,alimiter=limit=0.84:level=0:attack=2:release=60','-f','f32le','-'],input=roh,capture_output=True).stdout; ist=lufs(r); gain+=ziel-ist
    subprocess.run(['ffmpeg','-v','error','-y','-i',f'roh/{n}.mp4','-f','f32le','-ar',str(R),'-ac','2','-i','-','-map','0:v','-map','1:a','-vf','fade=t=out:st=4.6:d=0.5','-c:v','libx264','-preset','slow','-crf','24','-maxrate','2500k','-bufsize','5000k','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-shortest','-movflags','+faststart',f'mp4/{n}.mp4'],input=r,check=True)
    return n,st,mu,'Drop',round(q,1),'→ Bild',round(t,2),'LUFS',round(ist,1),'Ziel',round(ziel,1)
with T(3) as t:
    for r in t.map(f,[z for z in L if not sys.argv[1:] or z[0] in sys.argv[1:]]): print(*r,flush=True)
