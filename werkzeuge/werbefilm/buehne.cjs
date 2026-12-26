const F=require('./lib.cjs'),E=require('./einr.cjs'),fmt=process.argv[2],nur=(process.argv[3]||'').split(',').filter(Boolean),will=n=>!nur.length||nur.includes(n);
const VL={corgi:.9,super:.9,like:.9,raid:.9};(async()=>{const f=await F.start(fmt,fmt==='hoch'?8601:8602),h=fmt==='hoch',A=(id,x={})=>f.post('/api/aktion',{id,...x}),T=(alert,x)=>f.post('/api/test',{alert,extraSettings:x});await E.aufbau(f,fmt);if(h)await A('logo');
 const p=await f.seite();p.kf=.8;await f.buehne(p,{cam:E.F1[fmt]});await F.warte(1500);
 const ruhe=async(ms=1200)=>{await A('stopp');await F.warte(ms)};
 if(will('corgi')){await ruhe();await f.auf(p,'corgi',2.8,[],0,()=>T('tiktok-gift',{username:'Lena_Live',giftName:'Corgi',coins:299}),VL['corgi'])}
 if(will('super')){await ruhe();await f.auf(p,'super',2.6,[],0,()=>T('youtube-superchat',{username:'Tom aus Berlin',amount:50,currency:'EUR',message:'Weiter so!'}),VL['super'])}
 if(will('like')){await ruhe();await f.auf(p,'like',3,[],0,()=>T('mm-like-stufe',{username:'Sandra88',stufe:5000}),VL['like'])}
 if(will('raid')){await ruhe();await f.auf(p,'raid',2.6,[],0,()=>T('twitch-raid',{username:'GamerJoe',viewers:42}),VL['raid'])}
 if(will('alles')){await E.fuell(f);if(!h)for(let i=0;i<6;i++)await f.post('/api/ereignis',{alert:'twitch-subscriber',extraSettings:{username:'Sub'+i}});await ruhe();await A('top',{an:true});await A('glas',{an:true});await F.warte(9000);await ruhe(2500);const C=E.CHAT,c=i=>()=>f.post('/api/test-chat',{plattform:C[i][0],name:C[i][1],text:C[i][2]});await c(0)();await F.warte(500);
  const l=u=>()=>f.post('/api/ereignis',h?{alert:'tiktok-like',extraSettings:{username:u,amount:90}}:{alert:'tiktok-like',extraSettings:{username:u,amount:30}}),g=(n,a)=>()=>f.post('/api/ereignis',{alert:'tiktok-gift',extraSettings:{username:'NinaPlays',giftName:n,giftAmount:a,coins:a}});
  await f.auf(p,'alles',3.6,[[.1,c(1)],[.5,l('Ole')],[.9,c(2)],[1.2,l('Pia')],[1.5,c(3)],[2,l('Jan')],[2.2,c(4)]]);await A('top',{an:false});await A('glas',{an:false})}
 if(will('rad')){await ruhe();await f.auf(p,'rad',4,[],0,()=>A('rad',{name:'Lena_Live'}),.5)}
 if(will('disco')){await ruhe();await f.auf(p,'disco',2.2,[],0,async()=>{await A('effekt:disco');await A('effekt:konfetti')},.8)}
 if(will('looks')){await ruhe();const m=s=>()=>f.post('/api/modus',{modus:'zocken',spiel:s});await f.auf(p,'looks',4.6,[[.9,m('star-citizen')],[2,m('jumprun')],[3.1,m('retro')]])}
 if(will('neu')){await ruhe();const m=s=>f.post('/api/modus',{modus:'zocken',spiel:s});await m('talk');await F.warte(2500);await f.auf(p,'neu',4,[[.3,()=>m('jumprun')]])}
 await f.ende()})().catch(e=>{console.log(e);process.exit(1)});
