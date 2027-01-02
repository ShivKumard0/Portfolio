import { pathToFileURL, fileURLToPath } from "node:url"; import fs from "node:fs"; import path from "node:path";
const SITE=process.env.SITE||"http://127.0.0.1:5180/";
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT).href);
const here=path.dirname(fileURLToPath(import.meta.url)); const [,,spp,...want]=process.argv;
const b=await chromium.launch({channel:"msedge",args:["--enable-gpu","--ignore-gpu-blocklist","--use-angle=d3d11","--allow-file-access-from-files"]});
try{ const p=await b.newPage(); p.on("console",m=>console.log(m.text())); p.on("pageerror",e=>console.log("ERR",String(e).slice(0,1500)));
  await p.route(SITE+"__bake/**",r=>{const f=path.join(here,new URL(r.request().url()).pathname.replace("/__bake/",""));r.fulfill({path:f})});
  await p.goto(SITE,{waitUntil:"domcontentloaded",timeout:120000});
  const fonts=await p.evaluate(()=>[...document.querySelectorAll('link[rel=stylesheet],style')].map(n=>n.outerHTML).filter(t=>/font/i.test(t)&&t.startsWith("<link")).join(""));
  await p.goto(SITE+"__bake/hands.html",{waitUntil:"domcontentloaded",timeout:120000});
  await p.evaluate(async f=>{document.head.insertAdjacentHTML("beforeend",f);await new Promise(r=>setTimeout(r,1500));await Promise.all([document.fonts.load('700 60px "Anek Latin"',"₹1L0123"),document.fonts.load('700 20px Mukta',"Patent"),document.fonts.load('400 20px Mukta',"Patent")]);console.log(f.slice(0,300),document.fonts.check('700 60px "Anek Latin"'),info())},fonts);
  const names=await p.evaluate(w=>Object.keys(SPRITES).filter(n=>!w.length||w.some(x=>n.startsWith(x))),want);
  for(const n of names){const t=Date.now();const d=await p.evaluate(([n,s])=>bake(n,s),[n,+spp]);fs.mkdirSync("spr",{recursive:true});fs.writeFileSync("spr/"+n+".png",Buffer.from(d.split(",")[1],"base64"));console.log(n,Date.now()-t,"ms")}
}finally{await b.close()}
