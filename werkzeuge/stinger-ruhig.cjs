// Zeichnet Michaels neutralen Übergang selbst (kein fal, Figur ohne Namen, für beide Kanäle): node stinger-ruhig.cjs <hoch|quer> <ton.wav> <ziel.webm>
// Bild voll verdeckt von 0,75 bis 1,25 s, Umschaltpunkt 1000 ms wie bei allen anderen.
const { chromium } = require('playwright'), { spawn } = require('child_process'), bild = 'data:image/png;base64,' + require('fs').readFileSync(__dirname + '/logo/figur-dunkel.png').toString('base64');
const [, , format, ton, ziel] = process.argv, quer = format === 'quer', W = quer ? 1920 : 1080, H = quer ? 1080 : 1920, FPS = 60, N = 132;
const seite = `<style>*{margin:0;background:transparent}</style><canvas id=c width=${W} height=${H}></canvas><script>
const c=document.getElementById('c').getContext('2d'),W=${W},H=${H},K=Math.max(W,H),kl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),ein=x=>1-Math.pow(1-kl(x),3.2),aus=x=>Math.pow(kl(x),3.2);
// Schrägen: Bahn i fährt herein (vorn), bleibt, fährt auf der anderen Seite wieder hinaus
function flaechen(t){const s=Math.tan(.36)*H,L=W+s+160,F=['#2b2f3c','#1f222d','#14161e'];
 const bahn=(i)=>{const v=ein((t-.02-i*.085)/.56),h=aus((t-1.27-(2-i)*.085)/.62);return[-160+L*h,-160+(L+0)*v]};
 for(let i=0;i<3;i++){const[a,b]=bahn(i);if(b-a<2)continue;const x0=a-(a<=-160?s:0),x1=b;c.save();c.beginPath();c.moveTo(x0+s,0);c.lineTo(x1,0);c.lineTo(x1-s,H);c.lineTo(x0,H);c.closePath();
  const g=c.createLinearGradient(x0,0,x1,H);g.addColorStop(0,F[i]);g.addColorStop(1,['#3a3f50','#2a2e3b','#1e212c'][i]);c.fillStyle=g;c.fill();
  if(i===2){c.clip();muster(t);const lx=-W*.4+W*1.8*kl((t-.55)/.95),l=c.createLinearGradient(lx-W*.3,0,lx+W*.3,H*.25);l.addColorStop(0,'rgba(170,180,205,0)');l.addColorStop(.5,'rgba(170,180,205,.16)');l.addColorStop(1,'rgba(170,180,205,0)');c.fillStyle=l;c.fillRect(0,0,W,H)}
  c.restore();c.lineWidth=i===2?K*.0042:K*.0016;c.strokeStyle=i===2?'#e0ae4a':'rgba(224,174,74,.45)';c.beginPath();if(b<L-162){c.moveTo(x1,0);c.lineTo(x1-s,H)}if(a>-160){c.moveTo(x0+s,0);c.lineTo(x0,H)}c.stroke()}}
function muster(t){const r=K*.034,dx=r*Math.sqrt(3),dy=r*1.5;c.lineWidth=K*.0011;for(let y=-1,z=0;y*dy<H+r;y++,z++)for(let x=-1;x*dx<W+r;x++){const X=x*dx+(z%2?dx/2:0),Y=y*dy,q=(X/W*.7+Y/H*.3),w=Math.exp(-Math.pow((q-(t-.5)*1.25)/.2,2));c.strokeStyle='rgba(190,198,220,'+(.05+.2*w).toFixed(3)+')';c.beginPath();for(let k=0;k<6;k++){const a=Math.PI/3*k+Math.PI/6;c[k?'lineTo':'moveTo'](X+r*.93*Math.cos(a),Y+r*.93*Math.sin(a))}c.closePath();c.stroke()}}
// Figur ohne Namen: kommt weich, wenn die Fläche zu ist, und geht, bevor sie aufgeht
function figur(t){const v=ein((t-.56)/.3),w=kl((t-1.24)/.2),a=v*(1-w);if(a<=0)return;const g=Math.min(W,H)*.52*(.9+.1*v+.03*kl((t-.86)/.38)),x=W/2,y=H/2;c.save();c.globalAlpha=a;c.shadowColor='rgba(0,0,0,.55)';c.shadowBlur=K*.03;c.drawImage(window.f,x-g/2,y-g/2,g,g);c.restore()}
window.bild=k=>{c.clearRect(0,0,W,H);flaechen(k/${FPS});figur(k/${FPS});return document.getElementById('c').toDataURL('image/png').slice(22)};</script>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.setContent(seite); await p.evaluate(b => { window.f = new Image(); f.src = b; return f.decode(); }, bild);
  const f = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-', '-i', ton, '-map', '0:v', '-map', '1:a', '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', '24', '-row-mt', '1', '-cpu-used', '4', '-auto-alt-ref', '0', '-c:a', 'libopus', '-b:a', '128k', '-t', String(N / FPS), ziel], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let k = 0; k < N; k++) { const d = Buffer.from(await p.evaluate(k => window.bild(k), k), 'base64'); if (!f.stdin.write(d)) await new Promise(r => f.stdin.once('drain', r)); }
  f.stdin.end(); await new Promise(r => f.on('close', r)); await b.close();
})();
