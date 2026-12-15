from singing import *
import pathlib
from fastapi.testclient import TestClient
from server import app
import zipfile
from tempfile import TemporaryDirectory
def tone(f,sec=2):
    t=np.arange(int(SR*sec))/SR
    return .2*np.sin(f*2*np.pi*t)+.08*np.sin(2*f*2*np.pi*t)
guide=wavebytes(tone(330))
take=wavebytes(tone(220,2.2))
c=TestClient(app,base_url='http://127.0.0.1:8765',headers={'Origin':'http://127.0.0.1:8765','X-Studio':'local'})
r=c.post('/music/follow',files={'audio':('guide.wav',guide),'take':('take.wav',take)},data={'strength':100})
assert r.status_code==200,r.text[:200]
f,_=contour(read(r.content))
print('pitch',np.median(f))
assert 325<np.median(f)<335
assert len(read(r.content))==2*SR
if __name__=='__main__':
    x=tone(196,9)
    r=c.post('/music/split',files={'audio':('x.wav',wavebytes(x))})
    assert r.status_code==200,r.text[:200]
    with zipfile.ZipFile(io.BytesIO(r.content)) as z:
        a,b=[read(z.read(k),44100) for k in ('voice.wav','music.wav')]
        print('stems',a.shape,b.shape)
        assert len(a)==9*44100 and np.max(abs(a+b-read(wavebytes(x),44100)))<.001
