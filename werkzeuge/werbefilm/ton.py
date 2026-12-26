import sys,subprocess,numpy as np,json,os
SR=48000;N=int(46.5*SR);MD='/home/user/lumia-animationen/medien'
def lade(p,extra=()):
    p=p.replace('M/',MD+'/',1) if p.startswith('M/') else p
    return np.frombuffer(subprocess.run(['ffmpeg','-v','error',*extra,'-i',p,'-vn','-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).reshape(-1,2).copy()
db=lambda x:10**(x/20)
M=json.load(open('schnitt.json'));v=np.zeros((N,2),np.float32);mus=v.copy();fx=v.copy()
def leg(z,a,t,g=1.):
    i=int(t*SR);n=min(len(a),N-i);z[i:i+n]+=a[:n]*g
def blende(a,ein=.01,aus=.03):
    a=a.copy();n=int(ein*SR);m=int(aus*SR);a[:n]*=np.linspace(0,1,n)[:,None];a[-m:]*=np.linspace(1,0,m)[:,None];return a
pegel=lambda a:float(np.sqrt((a**2).mean()))
stimme=lade('ton/liam.mp3')
for von,bis,t in M['stimme']:
    s=blende(stimme[int(von*SR):int(bis*SR)]);laut=s[np.abs(s).max(1)>.02];s*=min(2.5,.14/max(pegel(laut),1e-4));leg(v,s,t)
ch=lade('ton/chaos.wav')[int(6.9*SR):];n=int(M['knall']*SR);ch=ch[:n]*np.linspace(.7,1.2,n)[:,None]
for a,b in M['stottern']:
    i,j=int(a*SR),int(b*SR);st=int(.1*SR);x=blende(ch[i:i+st],.003,.003)
    for k in range(i,j,st):ch[k:k+st]=x[:len(ch[k:k+st])]
leg(mus,blende(ch,.05,.005)*.42,0)
be=lade('ton/beat.wav');L=int((M['ende']-M['beat'])*SR);leg(mus,blende(be[:L],.005,1.3)*.62,M['beat'])
enden={'ton/klicks.mp3':3.0,'M/animationen/corgi.mp4':2.0,'M/animationen/drachenbaby.mp4':1.2,'M/animationen/yt-sc-gross.mp4':1.6,'M/sounds/yt-applaus.mp3':4,'M/sounds/silv-jubel.mp3':4,'M/sounds/yt-fanfare.mp3':1.6}
for p,t,x in M['geraeusche']:
    a=lade(p);a=blende(a[:int(enden.get(p,4.4)*SR)],.005,.25);leg(fx,a,t,x/max(float(np.abs(a).max()),1e-3))
fx[int(7.9*SR):int(8.7*SR)]*=.3
h=(np.abs(v).max(1)>.02).astype(np.float64)
def mittel(x,sek):
    w=int(sek*SR);c=np.cumsum(np.pad(x,(w//2+1,w-w//2)));return (c[w:]-c[:-w])[:len(x)]/w
env=mittel(mittel(np.clip(mittel(h,.25)*3,0,1),.1),.08)[:,None]
mix=v+mus*(1-env*(1-db(-12)))+fx*(1-env*(1-db(-9)))
for n,x in(('Stimme',v),('Musik',mus),('Geräusche',fx)):print(n,round(20*np.log10(pegel(x)+1e-9),1))
an=env[:,0]>.9;print('Abstand Stimme/Rest in dB',round(20*np.log10(pegel(v[an])/pegel((mix-v)[an])),1))
G=float(sys.argv[1]) if len(sys.argv)>1 else 6
mix.astype(np.float32).tofile('ton/roh.f32')
subprocess.run(f"ffmpeg -v error -y -f f32le -ar {SR} -ac 2 -i ton/roh.f32 -t {M['ende']} -af acompressor=threshold=-16dB:ratio=2:attack=8:release=120,volume={G}dB,alimiter=limit=0.84:level=false:attack=3:release=60,aresample={SR} ton/mix.wav",shell=True,check=True)
