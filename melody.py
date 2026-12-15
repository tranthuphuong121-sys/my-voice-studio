"""Turn a single spoken vocal into editable, measured, note-timed audio."""
import io, json, zipfile
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.signal import butter, sosfilt, fftconvolve
from singing import SR,read,contour,wavebytes

def freq(n):
    return 440*2**((n-69)/12)

def render(raw,rows,bpm=118,depth=13):
    import pyworld as pw
    y=read(raw)
    if not 1<=len(rows)<=64 or not 65<=bpm<=170 or not 0<=depth<=40:
        raise ValueError('Cần 1–64 âm tiết, 65–170 BPM, rung 0–40 cent.')
    f,t=contour(y)
    if np.count_nonzero(f)<6:raise ValueError('Hãy đọc rõ hơn hoặc chọn bản thu khác.')
    spec=pw.cheaptrick(y,f,t,SR)
    noise=pw.d4c(y,f,t,SR)
    energy=np.sqrt(np.mean(np.pad(y,(0,len(t)*240-len(y))).reshape(-1,240)**2,axis=1))
    tracks=[]
    cursor=0
    for r in rows:
        left,right=float(r['start']),float(r['end'])
        note=int(r['note'])
        beats=float(r['beats'])
        if not (0<=left<right<=len(y)/SR+.02 and 40<=note<=84 and .25<=beats<=4):
            raise ValueError('Kiểm tra thời gian, nốt và số phách của '+str(r.get('name','')))
        a,b=round(left*100),min(len(t)-1,round(right*100))
        idx=np.arange(a,b)
        voiced=idx[(f[idx]>0)&(energy[idx]>.003)]
        if b-a<2:raise ValueError('Mốc quá ngắn. Kiểm tra lại '+r['name'])
        d=round(6000*beats/bpm)
        if cursor+d>6000:raise ValueError('Hãy chia thành đoạn dưới 60 giây sau khi ngân.')
        if len(voiced)<3:
            # Preserve a devoiced syllable rather than pitching consonant noise.
            tracks.append((cursor,d,(a,b),None,note))
            cursor+=d
            continue
        # Limit stretching of consonants. Extend the stable part of the vowel.
        peak=voiced[np.argmax(gaussian_filter1d(energy,1)[voiced])]
        lo=max(voiced[0],peak-4)
        hi=min(voiced[-1],peak+4)
        while lo<peak and f[lo]==0:lo+=1
        while hi>peak and f[hi]==0:hi-=1
        head=min(max(lo-a,round(.20*d)),round(.31*d))
        tail=min(max(b-1-hi,round(.20*d)),round(.30*d))
        pos=np.interp(np.arange(d),[0,head,d-tail-1,d-1],[a,lo,hi,b-1])
        u=np.arange(d)/d
        vib=depth*np.sin(2*np.pi*5.15*u*d/100)*np.clip((u-.31)*3,0,1)
        cents=vib-42*np.exp(-u*22)-21*np.exp((u-1)*22)
        # Keep part of the spoken contour outside the central sustained region.
        natural=np.interp(pos,voiced,1200*np.log2(f[voiced]))
        accent=np.clip(natural-np.median(natural),-280,280)
        cents+=accent*np.clip((abs(u-.5)-.21)*4.5,0,.83)
        hz=freq(note)*2**(cents/1200)
        hz[f[np.rint(pos).astype(int)]==0]=0
        tracks.append((cursor,d,pos,hz,note))
        cursor+=d
    out=np.zeros(cursor*240)
    report=[]
    for row,(offset,d,pos,hz,n) in zip(rows,tracks):
        if hz is None:
            a,b=pos
            z=y[a*240:min(b*240,(a+d)*240)].copy()
            z[:96]*=np.linspace(0,1,96)
            z[-96:]*=np.linspace(1,0,96)
            out[offset*240:offset*240+len(z)]=z
            continue
        k=pos.astype(int)
        frac=(pos-k)[:,None]
        s=spec[k]*(1-frac)+spec[k+1]*frac
        ap=noise[k]*(1-frac)+noise[k+1]*frac
        z=pw.synthesize(hz,s,ap,SR,frame_period=10)[:d*240]
        z=np.pad(z,(0,d*240-len(z)))
        u=np.linspace(0,1,len(z))
        z*=np.minimum(1,u*d/1.4)*np.minimum(1,(1-u)*d/3)*(1-.14*u)
        z*=min(7,.115/(np.mean(z*z)**.5+1e-6))
        out[offset*240:(offset+d)*240]=z
    out=sosfilt(butter(2,75,fs=SR,btype='highpass',output='sos'),out)
    out=.86*np.tanh(out*1.7)
    # Analyse the actual rendered PCM again, excluding attacks and releases.
    measured,_=contour(np.ascontiguousarray(np.round(out*32767)/32767))
    for row,(offset,d,pos,hz,n) in zip(rows,tracks):
        values=measured[offset+round(d*.28):offset+round(d*.72)]
        values=values[values>0]
        cents=1200*np.log2(values/freq(n)) if hz is not None and len(values)>=3 else None
        report.append(dict(name=row['name'],note=n,start=offset/100,end=(offset+d)/100,
            hz=round(freq(n),2),error=None if cents is None else round(float(np.median(cents)),1),
            p90=None if cents is None else round(float(np.percentile(abs(cents),90)),1)))
    return out,report

def backing(length,rows,bpm):
    bed=np.zeros(length)
    for i,r in enumerate(rows):
        # Open fifths under the melody, softly plucked.
        n=int(r['note'])
        for j,m in enumerate([n-24,n-12,n-5]):
            start=round((r['start']+j*.037)*SR)
            time=np.arange(min(length-start,round(1.2*SR)))/SR
            phase=2*np.pi*freq(m)*time
            bed[start:start+len(time)]+=.058*(np.sin(phase)+.2*np.sin(phase*2.001))*np.exp(-4*time)*np.minimum(1,time*95)
    return bed*np.minimum(1,np.arange(length)[::-1]/(SR*.18))

def package(raw,config):
    bpm=config['bpm']
    y,report=render(raw,config['rows'],bpm,config['depth'])
    bed=backing(len(y),report,bpm)
    mix=y*.85+bed
    buf=io.BytesIO()
    with zipfile.ZipFile(buf,'w') as z:
        for name,signal in [('vocal',y),('backing',bed),('mix',mix)]:
            z.writestr(name+'.wav',wavebytes(signal))
        z.writestr('notes.json',json.dumps(report,ensure_ascii=False))
    return buf.getvalue()
