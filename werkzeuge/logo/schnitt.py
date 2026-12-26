from PIL import Image, ImageDraw, ImageFilter
import numpy as np, sys
im=Image.open('medien/logo/3dbymicha-original.jpg').convert('RGB'); k=1946/1904
# Hintergrund (Himmel + Weiß) per Füllen markieren
arb=im.copy(); M=(255,0,255)
for p in [(300,500),(1350,400),(560,240),(1200,250),(1200,800),(450,760),(20,20),(1880,20)]:
    ImageDraw.floodfill(arb,(int(p[0]*k),int(p[1]*k)),M,thresh=60)
a=np.array(arb); himmel=(a==np.array(M)).all(-1)
poly=[(337, 1400), (337, 1313), (353, 1147), (377, 984), (400, 952), (548, 877), (551, 800), (633, 749), (620, 629), (567, 629), (500, 533), (500, 400), (540, 347), (571, 349), (571, 200), (589, 176), (633, 77), (727, 40), (780, 0), (1020, -7), (1140, 80), (1160, 157), (1176, 207), (1173, 380), (1223, 400), (1223, 533), (1167, 643), (1047, 853), (1087, 915), (1220, 984), (1263, 1000), (1324, 1035), (1365, 1080), (1404, 1160), (1437, 1247), (1457, 1320), (1463, 1400)]
m=Image.new('L',im.size,0); ImageDraw.Draw(m).polygon([(x*k,y*k) for x,y in poly],fill=255)
al=np.where(himmel,0,np.array(m)).astype('uint8'); al=Image.fromarray(al).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
o=im.copy(); o.putalpha(al); o.crop((int(300*k),0,int(1500*k),int(1320*k))).save(sys.argv[1])
bg=Image.new('RGB',o.size,'#e0a'); bg.paste(o,(0,0),o); bg.crop((int(300*k),0,int(1500*k),int(1320*k))).resize((900,990)).save(sys.argv[1]+'.v.png')
