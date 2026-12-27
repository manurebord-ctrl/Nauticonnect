# Tuiles de profondeur (gris codé) à partir de R.npy ; code : 0 rien, 1 = à sec aux basses eaux, 2..51 = 0,0..4,9 m, 52..61 = 5..9,5 m, 62.. = 10 m et plus
import numpy as np, os, shutil, sys
from PIL import Image
R=np.load('/tmp/R.npy',allow_pickle=True).item(); out=sys.argv[1]; shutil.rmtree(out,ignore_errors=True)
def lv(la,lo):
    p=(la*3600-169028.66)/1e4; l=(lo*3600-26782.5)/1e4
    return 2600072.37+211455.93*l-10938.51*l*p-.36*l*p*p-44.54*l**3, 1200147.07+308807.95*p+3745.25*l*l+76.63*p*p-194.56*l*l*p+119.79*p**3
Zm=14; n=2**Zm*256
def gx(lo): return (lo+180)/360*n
def gy(la): s=np.sin(np.radians(la)); return (.5-np.log((1+s)/(1-s))/(4*np.pi))*n
x0,x1=int(gx(6.60)//256),int(gx(7.27)//256); y0,y1=int(gy(47.16)//256),int(gy(46.76)//256)
W,H=(x1-x0+1)*256,(y1-y0+1)*256; NUL=32000; g=np.full((H,W),NUL,np.int16)
S=3
for r in range(0,H,256):
    py=y0*256+r+(np.arange(256*S)+.5)/S; la=np.degrees(np.arctan(np.sinh(np.pi*(1-2*py/n))))
    lo=(x0*256+(np.arange(W*S)+.5)/S)/n*360-180; LO,LA=np.meshgrid(lo,la); E,N=lv(LA,LO); b=np.full(E.shape,NUL,np.int16)
    for d,lac,X0,Y0,_ in R.values():
        c=((E-X0)//5).astype(np.int32); q=((N-Y0)//5).astype(np.int32); ok=(c>=0)&(q>=0)&(c<d.shape[1])&(q<d.shape[0]); i=np.where(ok)
        L=lac[q[i],c[i]]; v=np.where(L,d[q[i],c[i]],NUL).astype(np.int16); b[i]=np.minimum(b[i],v)
    b=b.reshape(256,S,W,S).transpose(0,2,1,3).reshape(256,W,S*S); nb=(b<NUL).sum(2); m=b.min(2); g[r:r+256]=np.where(nb>=5,m,NUL) # le moins profond du pixel
def code(a):
    m=a/100.; c=np.where(m<0,1,np.where(m<5,2+np.floor(m*10+1e-6),np.where(m<10,52+np.floor((m-5)*2),np.minimum(62+np.floor(m-10),255))))
    return np.where(a==NUL,0,c).astype(np.uint8)
L=[]; t=0; X,Y=x0,y0
for z in range(Zm,9,-1):
    for j in range(0,g.shape[0],256):
        for i in range(0,g.shape[1],256):
            q=code(g[j:j+256,i:i+256])
            if (q>0).any() and (q[q>0]<62).any() or (z==Zm and q.any()):
                p=f'{out}/{z}/{X+i//256}'; os.makedirs(p,exist_ok=True); f=f'{p}/{Y+j//256}.png'; Image.fromarray(q,'L').save(f,optimize=True); t+=os.path.getsize(f); L.append((z,X+i//256,Y+j//256))
    # niveau au-dessus : aligné sur une tuile paire
    if X%2: g=np.pad(g,((0,0),(256,0)),constant_values=NUL); X-=1
    if Y%2: g=np.pad(g,((256,0),(0,0)),constant_values=NUL); Y-=1
    g=np.pad(g,((0,-g.shape[0]%512),(0,-g.shape[1]%512)),constant_values=NUL)
    g=g.reshape(g.shape[0]//2,2,g.shape[1]//2,2).min((1,3)); X//=2; Y//=2
D={}
for z,x,y in L: D.setdefault(z,{}).setdefault(x,[]).append(y)
import json; json.dump(D,open('/home/claude/profondeurs/index.json','w'),separators=(',',':'))
print(len(L),'tuiles',round(t/1e6,2),'Mo',{z:sum(map(len,v.values())) for z,v in D.items()}, os.path.getsize('/home/claude/profondeurs/index.json'))
for nom,la,lo in (('milieu Neuchâtel',46.905,6.86),('large Chevroux',46.900,6.892),('Heidenweg',47.055,7.115),('Morat milieu',46.93,7.08),('Motte',46.93,6.90)):
    a,b=gx(lo),gy(la); f=f'{out}/14/{int(a//256)}/{int(b//256)}.png'; print(nom, int(np.array(Image.open(f))[int(b%256),int(a%256)]) if os.path.exists(f) else 'pas de tuile')
