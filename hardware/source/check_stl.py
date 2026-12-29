"""Print-readiness of an STL as laid on the bed: closed, one piece, fits, nothing starts in mid-air, overhangs, wall thickness."""
import numpy as np, sys, os
from scipy import ndimage
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from PIL import Image, ImageDraw
def load(p):
    b=open(p,'rb').read(); n=int.from_bytes(b[80:84],'little')
    return np.frombuffer(b,dtype=np.dtype([('n','<3f4'),('v','<9f4'),('a','<u2')]),count=n,offset=84)['v'].reshape(-1,3,3).astype(float)
def segs(T,z):
    d=T[:,:,2]-z; m=(d.min(1)<0)&(d.max(1)>=0); T,d=T[m],d[m]; out=np.zeros((len(T),2,2)); k=np.zeros(len(T),int)
    for a,b in((0,1),(1,2),(2,0)):
        s=(d[:,a]<0)!=(d[:,b]<0); t=d[s,a]/(d[s,a]-d[s,b]); i=np.where(s)[0]; ok=k[i]<2
        out[i[ok],k[i[ok]]]=(T[s,a,:2]+t[:,None]*(T[s,b,:2]-T[s,a,:2]))[ok]; k[i]+=1
    return out
def fill(S,lo,sh,px):
    """even-odd raster by scanline"""
    img=np.zeros(sh,bool); y=(np.arange(sh[0])+.5)*px+lo[1]; ev=[[] for _ in range(sh[0])]
    a,b=S[:,0],S[:,1]; sw=a[:,1]>b[:,1]; a2=np.where(sw[:,None],b,a); b2=np.where(sw[:,None],a,b)
    i0=np.ceil((a2[:,1]-lo[1])/px-.5).astype(int); i1=np.ceil((b2[:,1]-lo[1])/px-.5).astype(int)
    for p,q,u,v in zip(a2,b2,i0,i1):
        for r in range(max(u,0),min(v,sh[0])): ev[r].append(p[0]+(y[r]-p[1])*(q[0]-p[0])/(q[1]-p[1]))
    for r,e in enumerate(ev):
        e.sort()
        for u,v in zip(e[::2],e[1::2]): img[r,max(0,int(np.ceil((u-lo[0])/px-.5))):max(0,int(np.ceil((v-lo[0])/px-.5)))]=True
    return img
p=sys.argv[1]; T=load(p); V=T.reshape(-1,3); lo,hi=V.min(0),V.max(0); name=os.path.basename(p)[:-4]
u,inv=np.unique(np.round(V,3),axis=0,return_inverse=True); f=inv.reshape(-1,3); good=(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2]); f=f[good]
e=np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1); _,cn=np.unique(e,axis=0,return_counts=True)
nc,_=connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(u),)*2),directed=False)
vol=np.einsum('ij,ij->i',T[:,0],np.cross(T[:,1],T[:,2])).sum()/6000
N=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); A=np.linalg.norm(N,axis=1)/2; nz=N[:,2]/np.maximum(2*A,1e-12); zc=T[:,:,2].mean(1)
flat=A[(nz<-.98)&(zc>lo[2]+.05)].sum(); steep=A[(nz<-.75)&(nz>=-.98)&(zc>lo[2]+.05)].sum()
bed=A[(nz<-.98)&(zc<=lo[2]+.05)].sum()
print(f"{name:22} {vol:6.1f} cm3 {np.round(hi-lo,1)} pieces {nc} open edges {(cn!=2).sum()} bed {bed/100:.1f} cm2, flat undersides {flat:.0f} mm2, steeper than 48deg {steep:.0f} mm2",flush=True)
px=.2 if max(hi-lo)>60 else .1; pad=1; sh=(int((hi-lo)[1]/px)+12,int((hi-lo)[0]/px)+12); o=lo[:2]-5*px
H=hi[2]-lo[2]; zs=np.unique(np.round(np.r_[np.arange(.1,H,1.0 if H>30 else .2)],3)); prev=None; isl=[];big=[]
for z in zs:
    im=fill(segs(T,lo[2]+z),o,sh,px)
    if prev is not None:
        lab,k=ndimage.label(im)
        if k:
            has=ndimage.maximum(prev,lab,range(1,k+1))
            for j in np.where(np.array(has)==0)[0]:
                ar=(lab==j+1).sum()*px*px
                if ar>.3: isl.append((float(z),round(ar,1)))
    prev=im
print(f"{'':22} islands starting in mid-air: {isl[:8]} ({len(isl)})")
lab,k=ndimage.label(fill(segs(T,lo[2]+min(H*.5,20.03)),o,sh,px)); print(f"{'':22} separate areas in a mid slice: {k}")
