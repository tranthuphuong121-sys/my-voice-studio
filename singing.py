"""Local singing studio. The guide and the take should contain the same words."""
import io
from functools import lru_cache
import numpy as np
import soundfile as sf
import soxr
from scipy.ndimage import gaussian_filter1d, median_filter
from scipy.spatial.distance import cdist

SR = 24000

def read(raw, rate=SR, limit=30):
    with sf.SoundFile(io.BytesIO(raw)) as f:
        if f.frames > f.samplerate*limit or f.channels>2 or f.frames<f.samplerate*.15:
            raise ValueError(f'Dùng âm thanh mono hoặc stereo từ 0,15 đến {limit} giây.')
        y=f.read(dtype='float32',always_2d=True)
        if f.samplerate!=rate:
            y=soxr.resample(y,f.samplerate,rate)
    if not np.isfinite(y).all() or np.max(abs(y))<.0001:
        raise ValueError('Không có tín hiệu hợp lệ.')
    return y if rate==44100 else np.ascontiguousarray(y.mean(axis=1),dtype=np.float64)

def wavebytes(y,rate=SR):
    buf=io.BytesIO()
    sf.write(buf,y,rate,subtype='PCM_16',format='WAV')
    return buf.getvalue()

@lru_cache(1)
def separator():
    import torch,torchaudio
    torch.set_num_threads(min(torch.get_num_threads(),4))
    return torchaudio.pipelines.HDEMUCS_HIGH_MUSDB_PLUS.get_model().eval()

def separate(raw):
    import torch
    model=separator()
    x=read(raw,44100,360)
    if x.shape[1]==1:
        x=x.repeat(2,axis=1)
    n=len(x)
    result=np.zeros_like(x)
    weight=np.zeros(n,np.float32)
    size=44100*8
    overlap=44100
    with torch.inference_mode():
        for i in range(0,n,size-overlap):
            block=x[i:i+size]
            length=len(block)
            z=torch.from_numpy(block.T.copy())
            center=z.mean()
            std=z.std().clamp(min=1e-5)
            z=torch.nn.functional.pad((z-center)/std,(0,size-length))
            pred=model(z[None])[0,model.sources.index('vocals'),:,:length]
            voice=(pred.T*std).numpy()
            env=np.ones(length,np.float32)
            if i:
                env[:overlap]=np.linspace(0,1,overlap)
            if i+length<n:
                env[-overlap:]=np.linspace(1,0,overlap)
            result[i:i+length]+=voice*env[:,None]
            weight[i:i+length]+=env
            if i+length>=n:break
    result/=weight[:,None]
    return result,x-result

def contour(y):
    import pyworld as pw
    f,t=pw.dio(y,SR,f0_floor=65,f0_ceil=1050,frame_period=10)
    f=pw.stonemask(y,f,t,SR)
    return f,t

def features(y):
    # Relative energy in spectral bands at 20 ms steps.
    frames=np.lib.stride_tricks.sliding_window_view(np.pad(y,480),960)[::480]
    energy=np.abs(np.fft.rfft(frames*np.hanning(960)))[:,:320].reshape(len(frames),32,10).sum(2)
    shape=np.log1p(energy)
    shape-=shape.mean(0)
    return shape/(np.linalg.norm(shape,axis=1,keepdims=True)+1e-7)

def timing(guide,take):
    a,b=features(guide),features(take)
    cost=cdist(a,b)
    m,n=cost.shape
    score=np.full((m+1,n+1),np.inf)
    score[0,0]=0
    back=np.zeros((m,n),np.uint8)
    for i in range(m):
        center=i*(n-1)/max(m-1,1)
        width=max(15,int(n*.17))
        for j in range(max(0,int(center)-width),min(n,int(center)+width+1)):
            choices=(score[i,j],score[i,j+1]+.28,score[i+1,j]+.28)
            best=min(choices)
            back[i,j]=choices.index(best)
            score[i+1,j+1]=best+cost[i,j]+2*abs(j-center)/n
    i,j=m-1,n-1
    spans=[[] for _ in range(m)]
    while i>=0 and j>=0:
        spans[i].append(j)
        direction=back[i,j]
        if direction!=2:i-=1
        if direction!=1:j-=1
    return gaussian_filter1d([np.mean(s) for s in spans],1.3)

def follow(guide,take,strength,shift,vibrato,glide):
    import pyworld as pw
    if not .35<len(take)/len(guide)<2.8:
        raise ValueError('Độ dài hai đoạn quá khác nhau. Hãy chọn lại mốc hoặc thu cùng lời.')
    f,t=contour(guide)
    original,tt=contour(take)
    if min(np.count_nonzero(f),np.count_nonzero(original))<10:
        raise ValueError('Không đủ nốt rõ. Hãy thử giọng hát đơn, ít nhạc nền.')
    spec=pw.cheaptrick(take,original,tt,SR)
    noise=pw.d4c(take,original,tt,SR)
    warp=timing(guide,take)
    ix=np.clip(np.rint(np.interp(t*50,np.arange(len(warp)),warp)*2).astype(int),0,len(tt)-1)
    src=original[ix]
    target=np.log2(np.interp(t,t[f>0],f[f>0]))
    target=gaussian_filter1d(median_filter(target,3),max(.1,glide/10))
    log=np.log2(np.maximum(src,1))
    out=2**(log+(target-log)*strength/100+shift/12+vibrato/1200*np.sin(2*np.pi*5.4*t))
    out=np.where(src>0,np.clip(out,55,1100),0.)
    y=pw.synthesize(out,spec[ix],noise[ix],SR,frame_period=10)[:len(guide)]
    y=np.pad(y,(0,len(guide)-len(y)))
    y*=min(3,.92/max(.01,np.max(abs(y))))
    return y
