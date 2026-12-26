# baut den Film: python3 schnitt.py hoch|quer teil  → teil 1 = Abschnitte, teil 2 = zusammensetzen
import subprocess,sys,json
from concurrent.futures import ThreadPoolExecutor
F=sys.argv[1];h=F=='hoch';W,H=(1080,1920) if h else(1920,1080);k=F[0]
def r(*a):subprocess.run(['ffmpeg','-v','error','-y',*map(str,a)],check=True)
# (Name, von, bis, Quelle, Start in der Quelle, Zusatz)
C=lambda n:f'clip/s{n}{k}.mp4';A=lambda n:f'auf/{F}-{n}.mp4'
S=[('schwarz',7.1,9,None,0,''),('schwarz',9,14.2,None,0,''),
(1,0,1.3,C(1),0,''),('schwarz',1.3,3.25,None,0,''),(1,3.25,4.4,C(1),3.1,''),(2,4.4,6.3,C(2),0.1,''),('frost',6.3,7.1,C(2),2.0,'frost'),
(4,14.2,15.7,C(4),1.6,''),('corgi',15.7,17.5,A('corgi'),.2,''),('alles',17.5,19.5,A('alles'),.8,''),('like',19.5,20.3,A('like'),.35,''),('raid',20.3,21.1,A('raid'),.25,''),('super',21.1,22.4,A('super'),1.2,''),
(3,22.4,24.4,C(3),.55,''),('tablet',24.4,28,A('looks'),.4,'tablet'),('rad',28,31,A('rad'),1.0,''),('ansicht',31,33.9,f'auf/{"hoch"}-ansicht-{F}.mp4',.1,''),('disco',33.9,35,A('disco'),.4,''),
('ki',35,38,f'auf/hoch-ki-{F}.mp4',0,''),('neu',38,39.8,A('neu'),.45,''),(6,39.8,41.9,C(6),.5,''),('schwarz',41.9,45.5,None,0,'')]
S.sort(key=lambda s:s[1]);fr=lambda t:round(t*30)
def bau(i):
    n,a,b,q,st,x=S[i];N=fr(b)-fr(a);d=N/30;o=f'teile/{F}-{i:02d}.mp4';enc=['-frames:v',N,'-an','-c:v','libx264','-crf',12,'-preset','veryfast','-pix_fmt','yuv420p','-r',30,'-video_track_timescale',15360,o]
    fit=f'scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H},setsar=1'
    if q is None:return r('-f','lavfi','-i',f'color=black:s={W}x{H}:r=30',*enc)
    if x=='frost':return r('-ss',st,'-i',q,'-vf',f'trim=end_frame=1,{fit},loop=-1:1:0,fps=30,setpts=N/30/TB,eq=saturation=.5:contrast=1.15,rgbashift=rh=-14:bh=14,noise=alls=22:allf=t',*enc)
    if x=='tablet':
        tw=940 if h else 700;th=round(tw*820/1180/2)*2;tx=(W-tw)//2 if h else W-tw-60;ty=1130 if h else H-th-70
        return r('-ss',st,'-i',q,'-ss',st,'-i','auf/hoch-tablet.mp4','-i',f'tablet-{F}.png','-filter_complex',f"[0]fps=30,{fit},tpad=stop=-1:stop_mode=clone[a];[1]fps=30,scale={tw}:{th}:flags=lanczos,tpad=stop=-1:stop_mode=clone[t];[a][t]overlay={tx}:{ty}[u];[u][2]overlay=0:0,format=yuv420p",*enc)
    if h and n=='ki': fit='scale=1080:1920,setsar=1'
    z='' if n in('ki','ansicht') or str(q).startswith('auf') else f",zoompan=z='1+0.0006*on':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s={W}x{H}:fps=30"
    if q=='clip/s5q.mp4':fit=f'crop=iw*.88:ih*.88:iw*.12:ih*.06,'+fit
    # KI-Clips: 24 → 30 B/s mit Zwischenbildern, leichte Farbanhebung
    c=',eq=saturation=1.06:contrast=1.03' if str(q).startswith('clip') else ''
    r('-ss',st,'-i',q,'-vf',f'fps=30,{fit}{z}{c},tpad=stop=-1:stop_mode=clone',*enc)
if __name__=='__main__':
    import os;os.makedirs('teile',exist_ok=True);os.makedirs('fertig',exist_ok=True)
    wahl=[int(x) for x in sys.argv[3].split(',')] if len(sys.argv)>3 else range(len(S))
    if '1' in sys.argv[2]:
        with ThreadPoolExecutor(2) as p:list(p.map(bau,wahl))
    if '2' in sys.argv[2]:
        open(f'teile/{F}.txt','w').write(''.join(f"file '{F}-{i:02d}.mp4'\n" for i in range(len(S))))
        r('-f','concat','-i',f'teile/{F}.txt','-framerate',30,'-i',f'gr-{F}/%05d.png','-i','ton/mix.wav','-filter_complex','[0][1]overlay=0:0:format=auto,format=yuv420p[v]','-map','[v]','-map','2:a','-t',45.5,'-c:v','libx264','-profile:v','high','-crf',18,'-preset','medium','-maxrate','14M','-bufsize','28M','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:a','aac','-b:a','256k','-movflags','+faststart',f'fertig/Saugut-Live-Werbefilm-{F}.mp4')
