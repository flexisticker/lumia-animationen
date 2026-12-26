from PIL import Image,ImageDraw,ImageFilter
for F,W,H in(('hoch',1080,1920),('quer',1920,1080)):
    h=F=='hoch';tw=940 if h else 700;th=round(tw*820/1180/2)*2;tx=(W-tw)//2 if h else W-tw-60;ty=1130 if h else H-th-70
    m=Image.new('L',(W,H),0);d=ImageDraw.Draw(m);d.rounded_rectangle([tx-30,ty-30,tx+tw+29,ty+th+29],46,fill=255);loch=Image.new('L',(W,H),0);ImageDraw.Draw(loch).rounded_rectangle([tx,ty,tx+tw-1,ty+th-1],16,fill=255)
    s=m.filter(ImageFilter.GaussianBlur(28)).point(lambda x:int(x*.65));b=Image.new('RGBA',(W,H),(0,0,0,0));b.putalpha(s);r=Image.new('RGBA',(W,H),(24,24,30,255));b=Image.composite(r,b,m);d=ImageDraw.Draw(b);d.rounded_rectangle([tx-30,ty-30,tx+tw+29,ty+th+29],46,outline=(120,120,135,255),width=3)
    a=b.getchannel('A').copy();a.paste(0,(0,0),loch);b.putalpha(a);b.save(f'tablet-{F}.png')
