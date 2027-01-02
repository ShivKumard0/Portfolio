// Flat art the props wear: glyph shapes, the page, the labels. Drawn in the site's own fonts, in the running page.
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT).href);const SITE=process.env.SITE||'http://127.0.0.1:5180/';
import fs from 'fs';
fs.mkdirSync('tex',{recursive:true});
const b=await chromium.launch({channel:'msedge',headless:true});
try{
 const p=await b.newPage({viewport:{width:1536,height:700}});
 await p.goto(SITE,{waitUntil:'domcontentloaded',timeout:120000});
 await p.waitForSelector('[data-cabinet]');
 const out=await p.evaluate(async()=>{
  await Promise.all([document.fonts.load('700 60px "Anek Latin"','₹1L IEEE paper 0123456789%'),document.fonts.load('700 18px Mukta','Patent filing Waste'),document.fonts.load('400 17px Mukta','abc')]);
  const res={},meta={};
  const mk=(w,h,s,f)=>{const c=document.createElement('canvas');c.width=Math.round(w*s);c.height=Math.round(h*s);const x=c.getContext('2d');x.scale(s,s);f(x,w,h);return c.toDataURL('image/png')};
  const num=z=>`700 ${z}px "Anek Latin", Mukta, sans-serif`;
  // glyphs: cap height 84
  const t=document.createElement('canvas').getContext('2d');t.fontStretch='normal';t.font=num(100);
  const cap0=t.measureText('4').actualBoundingBoxAscent;const size=84/cap0*100;t.font=num(size);
  const w0=t.measureText('₹30L').width;
  meta.size=size;meta.cap=84;meta.adv={};meta.full=w0;
  for(const g of '0123456789%₹L'){const a=t.measureText(g).width;meta.adv[g]=a;
   res['g_'+({'%':'pc','₹':'rs'}[g]||g)]=mk(a+28,84+28,4,(x)=>{x.fillStyle='#000';x.fillRect(0,0,999,999);x.fillStyle='#fff';x.fontStretch='normal';x.font=num(size);x.fillText(g,14,14+84)});}
  res.coin=mk(116,116,6,(x)=>{x.fillStyle='#000';x.fillRect(0,0,999,999);x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.translate(58,58);x.scale(1,1.75);x.font=num(44);x.fillText('₹1L',0,3)});
  res.waste=mk(138,34,6,(x)=>{x.fillStyle='#000';x.fillRect(0,0,999,999);x.fillStyle='#fff';x.textAlign='center';x.font='700 19px Mukta';x.fillText('Waste',69,24)});
  res.page=mk(216,112,6,(x,w,h)=>{x.fillStyle='#FBF9F2';x.fillRect(0,0,w,h);x.fillStyle='#1d1b1a';x.textAlign='center';
   x.save();x.translate(w/2,31);x.font='700 30px "Anek Latin"';x.fontStretch='normal';const k=Math.min(1.25,178/x.measureText('IEEE paper').width);x.scale(k,1);x.fillText('IEEE paper',0,0);x.restore();
   // heartbeat figure
   x.strokeStyle='#d9b9c4';x.lineWidth=.35;for(let i=0;i<=24;i++){const gx=14+i*(188/24);x.beginPath();x.moveTo(gx,39);x.lineTo(gx,67);x.stroke()}for(let i=0;i<=4;i++){x.beginPath();x.moveTo(14,39+i*7);x.lineTo(202,39+i*7);x.stroke()}
   x.strokeStyle='#C2185B';x.lineWidth=1.9;x.lineJoin='round';x.beginPath();x.moveTo(14,56);for(let k=0;k<4;k++){const o=16+k*47;for(const [a,d] of [[6,0],[10,-3.5],[14,0],[17,2],[20,-16],[24,8],[27,0],[34,-4.5],[40,0]])x.lineTo(o+a,56+d)}x.lineTo(202,56);x.stroke();
   x.fillStyle='#6b7090';for(let col=0;col<2;col++)for(let r=0;r<7;r++){let gx=14+col*97;const end=gx+(r==6&&col?52:91);let s=r*7+col*31;while(gx<end-3){s=(s*16807+11)%2147483647;const wl=Math.min(end-gx,5+(s%100)/9);x.fillRect(gx,74+r*4.8,wl,1.7);gx+=wl+1.9}}
  });
  res.label=mk(128,40,6,(x,w,h)=>{x.fillStyle='#FCFAF3';x.fillRect(0,0,w,h);x.strokeStyle='#C2185B';x.lineWidth=1;x.strokeRect(3.5,3.5,w-7,h-7);x.fillStyle='#1d1b1a';x.textAlign='center';x.font='700 19px Mukta';x.fillText('Patent filing',w/2,26.5)});
  res.wastep=mk(138,34,6,(x)=>{x.fillStyle='#000';x.fillRect(0,0,999,999);x.fillStyle='#fff';x.textAlign='center';x.font='700 31px Mukta';x.fillText('Waste',69,27)});
  res.labelp=mk(176,60,6,(x,w,h)=>{x.fillStyle='#FCFAF3';x.fillRect(0,0,w,h);x.strokeStyle='#C2185B';x.lineWidth=2;x.strokeRect(4,4,w-8,h-8);x.fillStyle='#1d1b1a';x.textAlign='center';x.font='700 29.5px Mukta';x.fillText('Patent filing',w/2,40)});
  res.slip=mk(26,24,8,(x,w,h)=>{x.fillStyle='#FDFBF5';x.fillRect(0,0,w,h);x.strokeStyle='#148a5d';x.lineWidth=3.4;x.lineCap='round';x.lineJoin='round';x.beginPath();x.moveTo(6.5,12.5);x.lineTo(11,17.5);x.lineTo(19.5,6.5);x.stroke()});
  // The same without their words, which the page writes itself.
  res.labelb=mk(128,40,6,(x,w,h)=>{x.fillStyle='#FCFAF3';x.fillRect(0,0,w,h);x.strokeStyle='#C2185B';x.lineWidth=1;x.strokeRect(3.5,3.5,w-7,h-7)});
  res.labelpb=mk(150,92,6,(x,w,h)=>{x.fillStyle='#FCFAF3';x.fillRect(0,0,w,h);x.strokeStyle='#C2185B';x.lineWidth=2.4;x.strokeRect(6,6,w-12,h-12)});
  res.pageb=mk(216,112,6,(x,w,h)=>{x.fillStyle='#FBF9F2';x.fillRect(0,0,w,h);x.fillStyle='#6b7090';for(let col=0;col<2;col++)for(let r=0;r<7;r++){let gx=14+col*97;const end=gx+(r==6&&col?52:91);let s=r*7+col*31;while(gx<end-3){s=(s*16807+11)%2147483647;const wl=Math.min(end-gx,5+(s%100)/9);x.fillRect(gx,74+r*4.8,wl,1.7);gx+=wl+1.9}}});
  res.none=mk(60,20,1,(x)=>{x.fillStyle='#000';x.fillRect(0,0,99,99)});
  return {res,meta};
 });
 for(const [k,v] of Object.entries(out.res))fs.writeFileSync(`tex/${k}.png`,Buffer.from(v.split(',')[1],'base64'));
 fs.writeFileSync('tex/meta.json',JSON.stringify(out.meta));console.log(JSON.stringify(out.meta));
}finally{await b.close()}
