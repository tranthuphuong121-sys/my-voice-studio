from fastapi import FastAPI, UploadFile, Form, HTTPException, Request
from fastapi.responses import FileResponse, Response
from starlette.middleware.trustedhost import TrustedHostMiddleware
from pathlib import Path
from threading import Lock
import os
os.environ.setdefault('HF_HUB_DISABLE_XET','1')
os.environ.setdefault('HF_HUB_DOWNLOAD_TIMEOUT','90')
import tempfile, webbrowser, threading, importlib.util, subprocess

def app_version():
    try:
        n=subprocess.check_output(['git','rev-list','--count','HEAD'],cwd=Path(__file__).parent,text=True,stderr=subprocess.DEVNULL).strip()
        if n:return f'1.9.{n}'
    except Exception:pass
    return '1.9'

app=FastAPI(docs_url=None,redoc_url=None)
app.add_middleware(TrustedHostMiddleware,allowed_hosts=['127.0.0.1'])
lock=Lock()
tts=asr=None
@app.middleware("http")
async def local(request,call_next):
    if request.method=="POST" and (request.headers.get('origin')!='http://127.0.0.1:8765' or request.headers.get('x-studio')!='local'):
        return Response(status_code=403)
    return await call_next(request)
DATA_DIR=Path(__file__).parent/'Dữ liệu bản thu'

@app.get('/local/load')
def local_load(request:Request):
    if request.client.host not in ('127.0.0.1','::1'):raise HTTPException(403)
    f=DATA_DIR/'MyVoiceStudio-backup.zip'
    if not f.exists():return Response(status_code=204,headers={'Cache-Control':'no-store'})
    return FileResponse(f,media_type='application/zip',headers={'Cache-Control':'no-store'})

@app.post('/local/save')
async def local_save(request:Request):
    if request.client.host not in ('127.0.0.1','::1'):raise HTTPException(403)
    raw=await request.body()
    if not raw:return {'ok':False}
    import io,zipfile,json,re
    DATA_DIR.mkdir(exist_ok=True)
    tmp=DATA_DIR/'MyVoiceStudio-backup.tmp'
    tmp.write_bytes(raw)
    tmp.replace(DATA_DIR/'MyVoiceStudio-backup.zip')
    try:
        with zipfile.ZipFile(io.BytesIO(raw)) as outer:
            for name in outer.namelist():
                if not name.endswith('.zip'):continue
                with zipfile.ZipFile(io.BytesIO(outer.read(name))) as pz:
                    prof=json.loads(pz.read('profile.json').decode('utf-8'))
                    pname=re.sub(r'[\\/:*?"<>|]+','_',prof.get('name','Ho_so')).strip() or 'Ho_so'
                    pdir=DATA_DIR/pname
                    pdir.mkdir(exist_ok=True)
                    for s in prof.get('samples',[]):
                        sid=s.get('id')
                        if not sid or sid not in pz.namelist():continue
                        ext='.wav' if 'wav' in str(s.get('blob','')) else '.webm'
                        sname=re.sub(r'[\\/:*?"<>|]+','_',f"{s.get('name','mau')}_{s.get('mood','')}_{sid[:6]}").strip()
                        out=pdir/(sname+ext)
                        if not out.exists():out.write_bytes(pz.read(sid))
    except Exception:pass
    return {'ok':True,'dir':str(DATA_DIR)}

@app.get('/')
def home():
    return FileResponse(Path(__file__).parent/'dist/index.html')
@app.get('/status')
def status():
    return {'version':app_version(),'pairing':bool(getattr(app.state,'pairing',False)),'music': all(importlib.util.find_spec(m) is not None for m in ('torch','torchaudio','pyworld')), 'ready':all(importlib.util.find_spec(m) is not None for m in ('vieneu','faster_whisper'))}
@app.post('/music/{op}')
def music(op:str,audio:UploadFile,take:UploadFile|None=None,strength:float=Form(90),shift:float=Form(0),vibrato:float=Form(0),glide:float=Form(20)):
    from singing import read, wavebytes, separate, contour, follow
    import io,zipfile,math
    with lock:
        try:
            raw=audio.file.read(145000001)
            if len(raw)>145000000:raise ValueError('Tệp quá lớn, tối đa 145 MB.')
            if op=='split':
                a,b=separate(raw)
                buf=io.BytesIO()
                with zipfile.ZipFile(buf,'w') as archive:
                    archive.writestr('voice.wav',wavebytes(a,44100))
                    archive.writestr('music.wav',wavebytes(b,44100))
                return Response(buf.getvalue(),media_type='application/zip')
            y=read(raw)
            if op=='pitch':
                f,t=contour(y)
                return {'step':.01,'hz':f.round(1).tolist()}
            if op!='follow' or not take:raise ValueError('Thiếu giọng cần ghép.')
            if not (0<=strength<=100 and -12<=shift<=12 and 0<=vibrato<=100 and 0<=glide<=150):
                raise ValueError('Thông số ngoài phạm vi.')
            out=follow(y,read(take.file.read(12000000)),strength,shift,vibrato,glide)
            return Response(wavebytes(out),media_type='audio/wav')
        except ImportError as e:
            raise HTTPException(503,'Hãy chạy Music.bat để cài phần hát. '+str(e)[:100])
        except Exception as e:
            raise HTTPException(422,str(e)[:300])

@app.post('/melody/render')
def melody_render(audio:UploadFile,score:str=Form(...)):
    import json
    from melody import package
    with lock:
        try:
            raw=audio.file.read(4000001)
            if len(raw)>4000000:raise ValueError('Tối đa 30 giây giọng đọc.')
            return Response(package(raw,json.loads(score)),media_type='application/zip')
        except Exception as e:
            raise HTTPException(422,str(e)[:200])

@app.post('/song/create')
def song(caption:str=Form(...),lyrics:str=Form(''),bpm:int=Form(...),duration:int=Form(...),seed:int=Form(...)):
    from composer import render
    if not lock.acquire(False):raise HTTPException(409,'Máy đang bận. Hãy thử lại sau.')
    try:return Response(render(caption,lyrics,bpm,duration,seed),media_type='audio/wav')
    except ValueError as e:raise HTTPException(400,str(e))
    finally:lock.release()

@app.post('/{operation}')
def process(operation:str,audio:UploadFile,text:str=Form('')):
    global tts,asr
    if operation not in ('words','speak') or not status()['ready']:
        raise HTTPException(503,'Kiểm tra cài đặt AI.')
    with lock,tempfile.TemporaryDirectory() as td:
        src=Path(td)/'in.wav'
        out=Path(td)/'out.wav'
        raw=audio.file.read(30000001)
        if len(raw)>30000000 or raw[:4]!=b'RIFF':
            raise HTTPException(400,'Chỉ nhận WAV dưới 30 MB.')
        src.write_bytes(raw)
        try:
            if operation=='words':
                from faster_whisper import WhisperModel
                if asr is None:
                    asr=WhisperModel('small',device='cpu',compute_type='int8')
                import soundfile as sf
                import soxr
                signal,sr=sf.read(src,dtype='float32',always_2d=True)
                mono=signal.mean(axis=1)
                if sr!=16000:
                    mono=soxr.resample(mono,sr,16000)
                segments,_=asr.transcribe(mono,language='vi',word_timestamps=True)
                return [dict(name=w.word.strip(),start=w.start,end=w.end,prob=w.probability)
                        for seg in segments for w in seg.words if w.end>w.start]
            from vieneu import Vieneu
            if tts is None:
                tts=Vieneu(mode='v3turbo',backend='onnx')
            if not text.strip():
                raise ValueError('Hãy nhập lời cần đọc.')
            result=tts.infer(text=text,ref_audio=str(src))
            tts.save(result,str(out))
            return Response(out.read_bytes(),media_type='audio/wav')
        except Exception as e:
            raise HTTPException(500,'Mô hình chưa chạy được. Kiểm tra mạng tải mô hình và thư viện. '+str(e)[:160])
if __name__=='__main__':
    import uvicorn
    threading.Timer(1,lambda:webbrowser.open('http://127.0.0.1:8765')).start()
    uvicorn.run(app,host='127.0.0.1',port=8765)
