// gemeinsamer Aufbau: Bühne mit Kamera im Fenster, alles eingeschaltet
exports.F1={hoch:[50,46,84,30],quer:[50,54,56,56]};
exports.aufbau=async(f,fmt)=>{const L=(id,lage)=>f.post('/api/lage',{format:fmt,id,lage});
 const h=fmt==='hoch';await f.post('/api/settings',{hinten:{f1Schild:'',f1X:50,f1Y:46,f1Breite:84,f1Hoehe:30,f1QX:50,f1QY:54,f1QBreite:56,f1QHoehe:56,f1QFormat:'frei',f1Format:'frei',leistungSparen:false,atmoAn:false,zockStandbild:false},
  vorne:{chatWann:'immer',vorladenAn:false,zockRuhe:false,sprachAn:false,topSek:60,topAnzahl:3,erstAn:false,radSekunden:3,mitAn:false,raidFolge:'',raidEffekt:false,likeStufen:'5000 = drachenbaby',bannerAn:fmt!=='hoch',logoSlogans:false,slogans:'',zielWert:1000}});
 await f.post('/api/modus',{modus:'zocken',spiel:'wow-forever'});
 if(h){await L('glas',{x:80,y:72,s:1,r:0});await L('top',{x:28,y:69,s:1,r:0,b:46,h:14});await L('chat',{x:36,y:84,s:1,r:0,b:62,h:14})}
 else{await L('name',{x:50,y:62,s:.9,r:0});await L('glas',{x:89,y:70,s:1.1,r:0});await L('top',{x:11,y:36,s:1,r:0,b:19,h:26});await L('chat',{x:11,y:72,s:1,r:0,b:19,h:36})}
};
exports.fuell=async f=>{for(const [a,u,x]of[['tiktok-gift','Lena_Live',{giftName:'Rose',giftAmount:12,coins:12}],['twitch-bits','GamerJoe',{amount:500}],['tiktok-gift','NinaPlays',{giftName:'Galaxy',coins:1000}],['youtube-superchat','Tom aus Berlin',{amount:10}],['tiktok-gift','Sandra88',{giftName:'Perfume',coins:20,giftAmount:9}],['tiktok-like','Lena_Live',{amount:120}],['tiktok-like','Max',{amount:190}],['tiktok-like','Mia',{amount:180}],['tiktok-like','Kai',{amount:170}]])await f.post('/api/ereignis',{alert:a,extraSettings:{username:u,...x}})};
exports.CHAT=[['twitch','GamerJoe','Mega Look heute!'],['tiktok','Lena_Live','Dreh nochmal am Rad 😂'],['youtube','Tom aus Berlin','Läuft super flüssig'],['tiktok','Mia','Wie machst du das? 🔥'],['twitch','NinaPlays','Der Corgi!!! 🐶']];
