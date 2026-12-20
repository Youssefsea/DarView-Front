"""Dev-only: procedurally renders equirectangular room panoramas (ray-cast box rooms)
and rectilinear 'photos' cut from them, so the viewer can be tested without real uploads."""
import numpy as np, sys
from PIL import Image
W,H=3072,1536
def dirs(w,h):
    u=(np.arange(w)+.5)/w; v=(np.arange(h)+.5)/h
    lon=(u-.5)*2*np.pi; lat=(.5-v)*np.pi
    lon,lat=np.meshgrid(lon,lat)
    return np.cos(lat)*np.sin(lon), np.sin(lat), np.cos(lat)*np.cos(lon)
def room(name,size,floor,wall,accent,windows,seed):
    sx,sy,sz=size
    dx,dy,dz=dirs(W,H)
    eye=np.array([0,-sy/2+1.6,0])
    out=np.zeros((H,W,3),float)
    tmin=np.full((H,W),1e9); 
    def hit(axis,val,d,o):
        with np.errstate(divide='ignore',invalid='ignore'):
            t=(val-o)/d
        return np.where(t>0,t,1e9)
    cands=[]
    for ax,(d,lim,o) in enumerate([(dx,sx/2,eye[0]),(dy,sy/2,eye[1]),(dz,sz/2,eye[2])]):
        for s in (-1,1):
            cands.append((ax,s,hit(ax,s*lim,d,o)))
    best=np.full((H,W),1e9); idx=np.zeros((H,W),int)
    for i,(ax,s,t) in enumerate(cands):
        m=t<best; best=np.where(m,t,best); idx=np.where(m,i,idx)
    px=eye[0]+dx*best; py=eye[1]+dy*best; pz=eye[2]+dz*best
    rng=np.random.default_rng(seed)
    wall=np.array(wall,float); floor=np.array(floor,float); accent=np.array(accent,float)
    col=np.zeros((H,W,3))
    for i,(ax,s,t) in enumerate(cands):
        m=idx==i
        if ax==1 and s==-1:  # floor: planks
            plank=((px/0.18).astype(int)%2)*0.06+ (np.sin(pz*7+np.floor(px/0.18)*3.1)*0.03)
            c=floor[None,None,:]*(0.9+plank[...,None])
            col[m]=c[m]
        elif ax==1 and s==1: # ceiling
            c=np.ones((H,W,3))*np.array([244,242,238])
            light=np.exp(-((px**2+pz**2)/ (min(sx,sz)*0.12)**2))
            c=c+light[...,None]*30
            col[m]=np.clip(c,0,255)[m]
        else:
            u = pz if ax==0 else px
            hgt=(py+sy/2)
            c=wall[None,None,:]*np.ones((H,W,1))
            c=c*(0.92 if ax==0 else 1.0)
            base=(hgt<0.12)[...,None]
            c=np.where(base,np.array([235,232,226]),c)
            # accent panel
            panel=((np.abs(u)<min(sz,sx)*0.18)&(hgt>0.9)&(hgt<2.0))
            if (i+seed)%3==0: c=np.where(panel[...,None],accent,c)
            # windows
            if i in windows:
                win=(np.abs(u)<min(sx,sz)*0.28)&(hgt>0.8)&(hgt<2.35)
                sky=np.stack([150+ (hgt-.8)*30, 195+(hgt-.8)*15, 235+ (hgt-.8)*5],-1)
                frame=((np.abs(np.abs(u)-min(sx,sz)*0.28)<0.05)|(np.abs(hgt-0.8)<0.05)|(np.abs(hgt-2.35)<0.05)|(np.abs(u)<0.03))&win
                c=np.where(win[...,None],sky,c); c=np.where(frame[...,None],[250,250,250],c)
            col[m]=c[m]
    # shading by distance + vignette
    shade=np.clip(1.12-best/ (max(sx,sz)*1.4),.7,1.1)
    col=col*shade[...,None]
    return np.clip(col,0,255).astype(np.uint8)
def rect(pano,yaw,pitch,fov,w=1600,h=1000):
    ph,pw=pano.shape[:2]
    xs=(np.arange(w)-w/2)/(w/2)*np.tan(np.radians(fov/2)); ys=-(np.arange(h)-h/2)/(w/2)*np.tan(np.radians(fov/2))
    x,y=np.meshgrid(xs,ys); z=np.ones_like(x)
    cp,sp=np.cos(np.radians(pitch)),np.sin(np.radians(pitch))
    y2=y*cp+z*sp; z2=-y*sp+z*cp
    cy,sy=np.cos(np.radians(yaw)),np.sin(np.radians(yaw))
    x3=x*cy+z2*sy; z3=-x*sy+z2*cy
    lon=np.arctan2(x3,z3); lat=np.arctan2(y2,np.hypot(x3,z3))
    u=((lon/(2*np.pi)+.5)*pw).astype(int)%pw; v=np.clip(((.5-lat/np.pi)*ph).astype(int),0,ph-1)
    return pano[v,u]
rooms={
 'living':((9,3.0,6.5),(176,140,104),(238,233,224),(196,120,84),[0,4],1),
 'kitchen':((5.5,3.0,4.2),(205,196,182),(226,230,226),(60,90,86),[1],2),
 'bedroom':((5,3.0,4.6),(160,126,96),(222,214,206),(120,132,150),[5],3),
 'terrace':((8,3.0,4),(150,150,148),(240,238,232),(210,170,110),[0,1,4,5],4),
}
for n,(size,fl,wl,ac,wins,seed) in rooms.items():
    p=room(n,size,fl,wl,ac,wins,seed)
    Image.fromarray(p).save(f'assets/pano_{n}.jpg',quality=88)
    for k,(yaw,pit) in enumerate([(0,-4),(120,-4),(240,-4)]):
        Image.fromarray(rect(p,yaw,pit,85)).save(f'assets/photo_{n}_{k}.jpg',quality=86)
print('ok')
