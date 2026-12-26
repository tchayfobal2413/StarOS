"""Lists what looks like a gun barrel in the models: python3 tools/guns/find.py [name…] (see pick.py)."""
import json,struct,glob,sys,os
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components as cc
from multiprocessing import Pool
CT={5120:'i1',5121:'u1',5122:'i2',5123:'u2',5125:'u4',5126:'f4'};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def load(f):
    b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);B=b[28+n:]
    if any('draco' in e.lower() or 'meshopt' in e.lower() for e in j.get('extensionsUsed',[])): return None
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];t=np.dtype('<'+CT[a['componentType']]);c=NC[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0);s=v.get('byteStride',0) or t.itemsize*c
        raw=np.frombuffer(B,np.uint8,count=s*(a['count']-1)+t.itemsize*c,offset=o)
        x=np.lib.stride_tricks.as_strided(raw,(a['count'],t.itemsize*c),(s,1)).copy().view(t).reshape(-1,c)
        if a.get('normalized'): x=np.maximum(x/np.iinfo(t).max,-1)
        return x
    out=[]
    def mat(n):
        if 'matrix' in n: return np.array(n['matrix'],float).reshape(4,4).T
        M=np.eye(4);x,y,z,w=n.get('rotation',[0,0,0,1]);R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
        M[:3,:3]=R*np.array(n.get('scale',[1,1,1]));M[:3,3]=n.get('translation',[0,0,0]);return M
    def walk(i,P,path):
        n=j['nodes'][i];M=P@mat(n);path=path+[n.get('name','')]
        if 'mesh' in n:
            for p in j['meshes'][n['mesh']]['primitives']:
                v=acc(p['attributes']['POSITION']).astype(float);ix=acc(p['indices']).ravel().astype(int) if 'indices' in p else np.arange(len(v))
                m=(j.get('materials') or [{}])[p.get('material',0)].get('name','')
                out.append((path,m,v@M[:3,:3].T+M[:3,3],ix.reshape(-1,3)))
        for c in n.get('children',[]): walk(c,M,path)
    for r in j['scenes'][j.get('scene',0)]['nodes']: walk(r,np.eye(4),[])
    return out
def find(f):
    name=os.path.basename(f)[:-4];parts=load(f)
    if parts is None: return name,None,None
    tris=np.concatenate([v[t] for _,_,v,t in parts]);lo=tris.min((0,1));hi=tris.max((0,1));L=(hi-lo).max()
    cands=[]
    for path,m,v,t in parts:
        if any(k in ' '.join(path) for k in ('Gear','Bogie','Ramp')): continue
        q,inv=np.unique(np.round(v,3),axis=0,return_inverse=True);inv=inv.ravel();e=inv[t]
        n,l=cc(coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,2]])),shape=(len(q),len(q))),directed=False)
        a=np.full((n,3),1e9);z=np.full((n,3),-1e9);np.minimum.at(a,l,q);np.maximum.at(z,l,q)
        cnt=np.bincount(l,minlength=n);d=z-a;w=d[:,:2].max(1);r=d[:,:2].min(1)
        ok=(d[:,2]>=3.2*w)&(d[:,2]>.35)&(w>=.035)&(w<=1.1)&(r>.72*w)&(cnt>=12)
        for i in np.nonzero(ok)[0]:
            # round: corners of the box empty
            p=q[l==i][:,:2];c=(a[i]+z[i])/2;k=np.hypot(*(p-c[:2]).T).max()
            if k>w[i]*.5*1.22: continue
            cands.append((c[0],c[1],z[i][2],w[i],d[i][2],path,m))
    T=tris;a2=T[:,:,:2];good=[]
    for c in cands:
        p=np.array(c[:2]);u=a2-p
        cr=lambda x,y:x[:,0]*y[:,1]-x[:,1]*y[:,0]
        s0=cr(u[:,0],u[:,1]);s1=cr(u[:,1],u[:,2]);s2=cr(u[:,2],u[:,0]);ar=s0+s1+s2
        h=(np.abs(ar)>1e-9)&(((s0>=0)&(s1>=0)&(s2>=0))|((s0<=0)&(s1<=0)&(s2<=0)))
        zz=(s1[h]*T[h,0,2]+s2[h]*T[h,1,2]+s0[h]*T[h,2,2])/ar[h]
        zz=zz[zz>c[2]+.01]
        tip=c[2]
        if len(zz):
            if zz.max()>tip+.6: continue
            tip=zz.max()
        good.append([c[0],c[1],tip,c[3],c[4],c[5],c[6]])
    # one muzzle for barrels side by side
    good.sort(key=lambda g:-g[2]);groups=[]
    for g in good:
        for G in groups:
            if np.hypot(g[0]-G[0][0],g[1]-G[0][1])<max(.45,g[3]) and abs(g[2]-G[0][2])<4: G.append(g);break
        else: groups.append([g])
    res=[]
    for G in groups:
        front=[g for g in G if g[2]>G[0][2]-.4];xs=[g[0] for g in front];ys=[g[1] for g in front]
        res.append([round((min(xs)+max(xs))/2,2),round((min(ys)+max(ys))/2,2),round(G[0][2],2),round(max(g[3] for g in front),3),round(max(g[4] for g in G),2),len(front),G[0][5],G[0][6]])
    return name,res,[round(float(x),1) for x in np.r_[lo,hi]]
if __name__=='__main__':
    here=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','web','models')
    files=[os.path.join(here,n+'.glb') for n in sys.argv[1:]] or sorted(glob.glob(here+'/*.glb'))
    with Pool() as p:
        for n,r,_ in p.imap(find,files):
            print(n)
            for i,g in enumerate(r or []): print(f'  {i}: at {g[0]}, {g[1]}, {g[2]}  width {g[3]}  length {g[4]}  barrels {g[5]}  in {"/".join(filter(None,g[6]))}')
