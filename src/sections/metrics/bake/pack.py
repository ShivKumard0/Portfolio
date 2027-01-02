# Packs spr/*.png into one sheet for wide windows and one for phones, and writes sheet.ts.
# usage: python pack.py <folder of the piece>
import numpy as np, sys, io, json, base64, os
from PIL import Image
from scipy import ndimage as nd
to=sys.argv[1]; S=2
meta=json.load(open('spr/meta.json'))
hand={0:248,1:248,2:60,3:60}
def load(n):
    im=Image.open(f'spr/{n.replace("thumb","whole")}.png').convert('RGBA')
    if n[:5]=='thumb' or n[:4]=='hand' and n[4]>'3':
        # An open hand in two parts: in front, what shows past the coins; behind them the thumb, and a little round it.
        # Both come from the same picture of the whole hand, so they match where they meet.
        k=int(n[-1])%4; v=np.array(Image.open(f'spr/whole{k}.png')); a=np.asarray(Image.open(f'spr/hand{k+4}.png'))[...,3]
        if n[0]=='h': v[...,3]=np.minimum(v[...,3],a)
        else: v[~nd.binary_dilation(v[...,3].astype(int)-a>60,iterations=9)]=0; v[60:]=0
        im=Image.fromarray(v)
    if n[:2]=='n_' or n[:3]=='np_':     # white cloth, lit enough to be read at a glance; the thread keeps its red
        v=np.asarray(im).astype(float); c=v[...,:3]/255; grey=np.clip(1-(c.max(-1)-c.min(-1))*3.2,0,1)[...,None]
        up=c**(.50 if n[:2]=='np' else .56); v[...,:3]=(c*(1-grey)+up*grey)*255; im=Image.fromarray(v.clip(0,255).astype(np.uint8))
    if n in meta: x,y=meta[n]['x'],meta[n]['y']
    elif n[:4]=='hand' or n[:5]=='thumb': x,y=hand[int(n[-1])%4],44
    elif n.startswith('n_') or n.startswith('np_'): x,y=im.width/2/S,98      # middle of the foot line
    else: x=y=0
    if n=='woodh': im=im.crop((0,0,1240,60))
    if n=='woodv': im=im.crop((0,0,60,700))
    solid=im.getchannel('A').point(lambda a:255 if a>3 else 0)
    b=solid.getbbox() or (0,0,1,1); b=(max(0,b[0]-1),max(0,b[1]-1),min(im.width,b[2]+1),min(im.height,b[3]+1))
    if n in ('wall','cotton','woodh','woodv'): b=(0,0,im.width,im.height)
    return im.crop(b),x-b[0]/S,y-b[1]/S
both=['wall','cotton','plank','page','binback','binfront','coinb']+[f'parcel{i}' for i in range(7)]+[f'beam{i}' for i in range(3)]+[f'coin{i}' for i in range(3)]+[f'hand{i}' for i in range(8)]+[f'thumb{i}' for i in range(4)]
G=list('0123456789')+['pc','rs','L']
sets={'desk':(2,2048,both+['folder','woodh','woodv']+['n_'+g for g in G]),'phone':(1.4,1400,both+['folderp','woodh']+['np_'+g for g in G])}
ts=['/* Made by bake/pack.py. Where each picture lies in its sheet, and a tiny copy of the sheet to draw from until it is here. */',
    'export type Cell = [x: number, y: number, w: number, h: number, footX: number, footY: number];',
    'export interface SheetMap {\n  /** Sheet px to one px of the 1536 window. */\n  scale: number;\n  /** Width of the whole sheet, px. */\n  size: number;\n  tiny: string;\n  cells: Record<string, Cell>;\n}']
os.makedirs(to+'/baked',exist_ok=True)
for name,(s,W,names) in sets.items():
    it=[]
    for n in names:
        im,fx,fy=load(n); w,h=max(1,round(im.width*s/S)),max(1,round(im.height*s/S))
        if s!=S: im=im.convert('RGBa').resize((w,h),Image.LANCZOS).convert('RGBA')
        m=0
        if n in ('wall','cotton','woodh','woodv'):      # what repeats gets a border of itself, so its edge has no dark line
            m=4; a=np.asarray(im)[...,:3]; im=Image.fromarray(np.pad(a,((m,m),(m,m),(0,0)),mode='wrap' if n=='wall' else 'edge')).convert('RGBA')
        it.append((n,im,fx,fy,m))
    it.sort(key=lambda a:-a[1].height); x=y=0; rows=[]; gap=12; cells={}
    # rows, each thing in the first row with room
    for n,im,fx,fy,m in it:
        for r in rows:
            if r[0]+im.width<=W and im.height<=r[2]: break
        else:
            r=[0,(rows[-1][1]+rows[-1][2]+gap) if rows else 0,im.height]; rows.append(r)
        cells[n]=(r[0]+m,r[1]+m,im.width-2*m,im.height-2*m,round(fx,1),round(fy,1)); r[0]+=im.width+gap
    H=rows[-1][1]+rows[-1][2]; sheet=Image.new('RGBA',(W,H),(0,0,0,0))
    for n,im,_,_,m in it: sheet.paste(im,(cells[n][0]-m,cells[n][1]-m))
    sheet.save(f'{to}/baked/{name}.webp',quality=80,method=6,alpha_quality=90)
    t=sheet.convert('RGBa').resize((W//10,H//10),Image.BOX).convert('RGBA'); b=io.BytesIO(); t.save(b,'WEBP',quality=45,method=6,alpha_quality=50)
    print(name,W,H,os.path.getsize(f'{to}/baked/{name}.webp')//1024,'KB, tiny',len(b.getvalue()),'bytes')
    body=',\n'.join(f'    {n}: [{", ".join(f"{v:g}" for v in c)}]' for n,c in cells.items())
    ts.append(f'export const {name.upper()}: SheetMap = {{\n  scale: {s},\n  size: {W},\n  tiny: "data:image/webp;base64,{base64.b64encode(b.getvalue()).decode()}",\n  cells: {{\n{body},\n  }},\n}};')
open(to+'/sheet.ts','w',encoding='utf8',newline='\n').write('\n\n'.join(ts)+'\n')
