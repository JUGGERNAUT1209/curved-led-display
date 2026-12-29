"""2D elastic-strip model of one clamp-on diffuser panel (200 mm long), latched on the base, with gravity.
Friction ignored, so real parts hold a little better. Damped Newton; prints the leftover force so a bad solve shows.
Needs numpy. Example: python clamp_sim.py 0.8 95   (sheet thickness, printed radius)"""
import numpy as np, sys
ZB,YS=111.4,-50.0
def build(hd=15.1,face=.8,leg=2.0,R0=129.6,E=3000.,W=200.,hook=1.9,Rtip=128.6,zr=109.2,Ll=18.,kn=0.):
    na=64; nl=8; S=2*np.radians(60)*129.6
    ds=np.r_[np.full(nl,Ll/nl),np.full(na,S/na),np.full(nl,Ll/nl)]; t=np.r_[np.full(nl,leg),np.full(na,face),np.full(nl,leg)]
    n=len(ds); k0=np.zeros(n-1); k0[nl:nl+na-1]=S/na/R0; k0[nl-1]=k0[nl+na-1]=np.radians(30)+kn+S/na/2/129.6
    EI=E*W*t**3/12; kb=2*EI[:-1]*EI[1:]/(EI[:-1]*ds[1:]+EI[1:]*ds[:-1])
    i1=int(hd//ds[-1]); a1=hd%ds[-1]
    # contact points: segment, distance along it, distance towards the inside
    ci=np.r_[np.arange(n),n-nl+i1,nl-1-i1]; ca=np.r_[ds/2,a1,ds[0]-a1]; cb=np.r_[t/2,leg/2+hook,leg/2+hook]
    return dict(ds=ds,t=t,k0=k0,n=n,nl=nl,na=na,kb=kb,W=W,face=face,ci=ci,ca=ca,cb=cb,Rtip=Rtip,zr=zr,leg=leg)
def fun(m,q,g,pull,K):
    ds,t,n=m['ds'],m['t'],m['n']; ph=q[:n]; c,s=np.cos(ph),np.sin(ph)
    Y=np.r_[q[n],q[n]+np.cumsum(c*ds)]; Z=np.r_[q[n+1],q[n+1]+np.cumsum(s*ds)]
    G=np.zeros(n+2); Fy=np.zeros(n+1); Fz=np.zeros(n+1); w=1.27e-6*m['W']*t*ds*g; mid=n//2
    d=ph[:-1]-ph[1:]-m['k0']; E=.5*np.sum(m['kb']*d*d); G[:n-1]+=m['kb']*d; G[1:n]-=m['kb']*d
    E+=np.sum(w*(Z[:-1]+Z[1:])/2); Fz[:-1]+=w/2; Fz[1:]+=w/2
    for (node,fy,fz) in pull: E-=fy*Y[node]+fz*Z[node]; Fy[node]-=fy; Fz[node]-=fz
    i,a,b=m['ci'],m['ca'],m['cb']; y=Y[i]+a*c[i]+b*s[i]; z=Z[i]+a*s[i]-b*c[i]; r=np.hypot(y,z); az=np.abs(z); sg=np.sign(z)
    hook=np.zeros(len(i),bool); hook[-2:]=True
    # inside the front block: closer to its curved front, its flat flank or (hooks) its shoulder?
    p=np.stack([m['Rtip']-r,ZB-az,np.where(hook,YS-y,1e3)]); p[2]=np.where(hook,p[2],np.where(y<YS,1e3,-1)); which=p.argmin(0); pen=np.maximum(p.min(0),0)
    fy=np.zeros(len(i)); fz=np.zeros(len(i)); f=K*pen
    fy=np.where(which==0,-f*y/r,np.where(which==2,-f,0)); fz=np.where(which==0,-f*z/r,np.where(which==1,-f*sg,0)); E+=.5*K*np.sum(pen**2)
    pr=np.where(hook&(y>YS),np.maximum(m['zr']-az,0),0); E+=.5*K*np.sum(pr**2); fz=fz-K*pr*sg
    np.add.at(Fy,i,fy); np.add.at(Fz,i,fz); np.add.at(G,i,fy*(-a*s[i]+b*c[i])+fz*(a*c[i]+b*s[i]))
    cy=np.cumsum(Fy[::-1])[::-1]; cz=np.cumsum(Fz[::-1])[::-1]; G[:n]+=ds*(-s*cy[1:]+c*cz[1:]); G[n]=cy[0]; G[n+1]=cz[0]
    front=(~hook)&(y<-60); T=z>0
    inf=dict(tips=f[(which==0)].sum(),flT=f[(which==1)&T].sum(),flB=f[(which==1)&~T].sum(),hkT=f[-2]*(which[-2]==2),hkB=f[-1]*(which[-1]==2),
             grip=(ZB-az[-2],ZB-az[-1]),back=(y[-2]-YS,y[-1]-YS),gap=(r-m['Rtip'])[front],Y=Y,Z=Z,sig=6*np.abs(m['kb']*d)[m['nl']:-m['nl']].max()/(m['W']*m['face']**2))
    return E,G,inf
def start(m):
    a=np.radians(60); na,nl=m['na'],m['nl']; th=-a+(np.arange(na)+.5)*2*a/na; ph=np.r_[np.full(nl,np.pi),np.pi/2-th,np.zeros(nl)]
    return np.r_[ph,[-64.8+18.,-(ZB+m['leg']/2)]]
def solve(m,q=None,g=9.81,pull=(),Ks=(5.,50.),its=80):
    q=start(m) if q is None else q.copy(); n=m['n']; h=np.r_[np.full(n,1e-6),1e-5,1e-5]
    for K in Ks:
        lam=1e-3
        E,G,inf=fun(m,q,g,pull,K)
        for it in range(its):
            H=np.empty((n+2,n+2))
            for j in range(n+2):
                u=q.copy(); u[j]+=h[j]; H[j]=(fun(m,u,g,pull,K)[1]-G)/h[j]
            H=(H+H.T)/2; D=np.diag(np.r_[np.full(n,300.),.05,.05])
            ok=False
            for _ in range(14):
                try: L=np.linalg.cholesky(H+lam*D); st=-np.linalg.solve(L.T,np.linalg.solve(L,G))
                except np.linalg.LinAlgError: lam=max(lam*6,1e-4); continue
                st*=min(1,.1/np.abs(st[:n]).max(),4/np.abs(st[n:]).max())
                e,gn,inn=fun(m,q+st,g,pull,K)
                if e<=E+1e-12: q=q+st; E,G,inf=e,gn,inn; lam=max(lam/5,1e-12); ok=True; break
                lam*=6
            res=max(np.abs(G[:n]).max()/100,np.abs(G[n:]).max())
            if res<1e-4 or not ok: break
    inf['res']=res; inf['q']=q; return inf
def line(x): return f"grip {x['grip'][0]:5.2f}/{x['grip'][1]:5.2f} press {x['flT']:.2f}/{x['flB']:.2f} hooks {x['hkT']:.2f}/{x['hkB']:.2f} ribs {x['tips']:.2f} N, gap {x['gap'].min():.2f}..{x['gap'].max():.2f}, {x['sig']:.1f} MPa res {x['res']:.0e}"
if __name__=='__main__':
    face,R0=float(sys.argv[1]),float(sys.argv[2]); m=build(face=face,R0=R0); x=solve(m); print(f"face {face} R0 {R0}  rest: "+line(x),flush=True)
    print("     upside down: "+line(solve(m,x['q'],g=-9.81)),flush=True)
