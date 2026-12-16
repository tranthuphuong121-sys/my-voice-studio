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
AI_CFG=DATA_DIR/'ai-config.json'

def load_ai_cfg():
    import json
    try:
        if AI_CFG.exists():return json.loads(AI_CFG.read_text('utf-8'))
    except Exception:pass
    return {'provider':'codex','apiKey':'','model':'chatgpt-login'}

def cli_logged_in(prov):
    import shutil
    if prov=='codex':
        exe=shutil.which('codex.exe') or shutil.which('codex')
        if not exe:return False
        try:
            r=subprocess.run([exe,'login','status'],stdin=subprocess.DEVNULL,capture_output=True,text=True,timeout=5)
            return r.returncode==0 and 'Logged in' in (r.stdout+r.stderr)
        except Exception:return False
    if prov=='claude':
        return bool(shutil.which('claude.cmd') or shutil.which('claude'))
    return False

@app.get('/ai/config')
def get_ai_cfg(request:Request):
    if request.client.host not in ('127.0.0.1','::1'):raise HTTPException(403)
    c=load_ai_cfg()
    prov=c.get('provider','codex')
    ok=cli_logged_in(prov) if prov in ('codex','claude') else (prov=='ollama' or bool(c.get('apiKey')))
    return {'configured':ok,'provider':prov,'model':c.get('model','chatgpt-login')}

@app.post('/ai/config')
async def set_ai_cfg(request:Request):
    import json
    if request.client.host not in ('127.0.0.1','::1'):raise HTTPException(403)
    body=await request.json()
    cur=load_ai_cfg()
    provider=body.get('provider',cur.get('provider','codex'))
    key=str(body.get('apiKey','')).strip() or cur.get('apiKey','')
    defaults={'codex':'chatgpt-login','claude':'claude-login','ollama':'qwen2.5:3b','openai':'gpt-4o-mini','gemini':'gemini-2.5-flash'}
    model=str(body.get('model','')).strip() or defaults.get(provider,'chatgpt-login')
    DATA_DIR.mkdir(exist_ok=True)
    AI_CFG.write_text(json.dumps({'provider':provider,'apiKey':key,'model':model},ensure_ascii=False,indent=2),'utf-8')
    ok=cli_logged_in(provider) if provider in ('codex','claude') else (provider=='ollama' or bool(key))
    return {'configured':ok,'provider':provider,'model':model}

@app.post('/ai/assist')
async def ai_assist(request:Request):
    import json,httpx,shutil,re
    cfg=load_ai_cfg()
    prov=cfg.get('provider','codex')
    key=cfg.get('apiKey','').strip()
    if prov not in ('codex','claude','ollama') and not key:
        raise HTTPException(400,'Chưa đăng nhập AI hoặc chưa nhập khóa API trong Cài đặt.')
    body=await request.json()
    prompt=str(body.get('prompt','')).strip()
    task=str(body.get('task','lyrics'))
    if not prompt:raise HTTPException(400,'Hãy nhập mô tả yêu cầu cho AI.')
    sys_msg=(
        "Bạn là trợ lý sáng tác nhạc tiếng Việt cho ứng dụng My Voice Studio (kiểu Suno). "
        "Trả về DUY NHẤT JSON hợp lệ (không markdown) với các khóa: "
        "lyrics (chuỗi lời bài hát/câu nói tiếng Việt), "
        "emotion (1 trong: Bình thường, Dịu dàng, Vui vẻ, Yêu thương, Trìu mến, Xúc động, Hạnh phúc, Phấn khích, Buồn, Nghẹn ngào, Tức giận, Nghiêm túc, Ngạc nhiên, Lo lắng, Hồi hộp, Hài hước, Thì thầm, Kể chuyện), "
        "bpm (số nguyên 65-170 phù hợp phong cách), "
        "style (số nguyên 0-7 tương ứng: 0=Ballad, 1=Acoustic, 2=V-pop, 3=Bolero, 4=Lo-fi, 5=EDM, 6=Rock, 7=Ru ngủ), "
        "caption (mô tả bản phối tiếng Anh chi tiết kiểu Suno: nhạc cụ, nhịp, không khí), "
        "notes (mảng số nguyên MIDI 52-76 cho giai điệu từng tiếng trong lời, tối đa 32 phần tử), "
        "durations (mảng số 0.5, 1, 1.5, hoặc 2 độ dài phách tương ứng mỗi nốt)."
    )
    ctx=str(body.get('context','')).strip()
    user_msg=f"Tác vụ: {task}. Yêu cầu: {prompt}"+(f". Ngữ cảnh/Lời: {ctx}" if ctx else "")
    try:
        if prov=='codex':
            exe=shutil.which('codex.exe') or shutil.which('codex')
            if not exe:raise HTTPException(400,'Chưa cài Codex CLI. Hãy chạy Dang-nhap-ChatGPT.bat.')
            with tempfile.TemporaryDirectory() as td:
                out_f=Path(td)/'out.txt'
                r=subprocess.run([exe,'exec','--skip-git-repo-check','--sandbox','read-only','-C',td,'-o',str(out_f),sys_msg+'\n\n'+user_msg],
                    stdin=subprocess.DEVNULL,capture_output=True,text=True,timeout=45)
                if r.returncode!=0 or not out_f.exists():
                    raise HTTPException(502,'Chưa đăng nhập ChatGPT. Hãy chạy Dang-nhap-ChatGPT.bat. '+(r.stderr or r.stdout)[:120])
                txt=out_f.read_text('utf-8').strip()
        elif prov=='claude':
            exe=shutil.which('claude.cmd') or shutil.which('claude')
            if not exe:raise HTTPException(400,'Chưa cài Claude CLI. Hãy chạy Dang-nhap-Claude.bat.')
            r=subprocess.run([exe,'-p',sys_msg+'\n\n'+user_msg,'--output-format','text'],
                stdin=subprocess.DEVNULL,capture_output=True,text=True,timeout=45)
            if r.returncode!=0:
                raise HTTPException(502,'Cần đăng nhập lại Claude (chạy Dang-nhap-Claude.bat). '+(r.stderr or r.stdout)[:120])
            txt=r.stdout.strip()
        else:
            async with httpx.AsyncClient(timeout=45) as client:
                if prov=='ollama':
                    r=await client.post('http://127.0.0.1:11434/api/chat',
                        json={'model':cfg.get('model','qwen2.5:3b'),'format':'json','stream':False,
                              'messages':[{'role':'system','content':sys_msg},{'role':'user','content':user_msg}]})
                    if r.status_code>=400:raise HTTPException(502,f'Ollama lỗi {r.status_code}: {r.text[:160]}')
                    txt=r.json()['message']['content']
                elif prov=='openai':
                    r=await client.post('https://api.openai.com/v1/chat/completions',
                        headers={'Authorization':f'Bearer {key}'},
                        json={'model':cfg.get('model','gpt-4o-mini'),'response_format':{'type':'json_object'},
                              'messages':[{'role':'system','content':sys_msg},{'role':'user','content':user_msg}]})
                    if r.status_code>=400:raise HTTPException(502,f'OpenAI lỗi {r.status_code}: {r.text[:160]}')
                    txt=r.json()['choices'][0]['message']['content']
                else:
                    model=cfg.get('model','gemini-2.5-flash')
                    r=await client.post(f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
                        params={'key':key},
                        json={'systemInstruction':{'parts':[{'text':sys_msg}]},
                              'contents':[{'parts':[{'text':user_msg}]}],
                              'generationConfig':{'responseMimeType':'application/json'}})
                    if r.status_code>=400:raise HTTPException(502,f'Gemini lỗi {r.status_code}: {r.text[:160]}')
                    txt=r.json()['candidates'][0]['content']['parts'][0]['text']
        m=re.search(r'\{[\s\S]*\}',txt)
        return json.loads(m.group(0) if m else txt)
    except HTTPException:raise
    except Exception as e:raise HTTPException(502,f'Lỗi gọi AI: {str(e)[:160]}')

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
def process(operation:str,audio:UploadFile|None=None,text:str=Form(''),voice:str=Form('')):
    global tts,asr
    if operation not in ('words','speak') or not status()['ready']:
        raise HTTPException(503,'Kiểm tra cài đặt AI.')
    with lock,tempfile.TemporaryDirectory() as td:
        src=Path(td)/'in.wav'
        out=Path(td)/'out.wav'
        if operation=='speak' and voice.strip():
            try:
                from vieneu import Vieneu
                if tts is None:
                    tts=Vieneu(mode='v3turbo',backend='onnx')
                if not text.strip():
                    raise ValueError('Hãy nhập lời cần đọc.')
                vdata=tts.get_preset_voice(voice.strip())
                result=tts.infer(text=text,voice=vdata)
                tts.save(result,str(out))
                return Response(out.read_bytes(),media_type='audio/wav')
            except Exception as e:
                raise HTTPException(500,'Mô hình chưa chạy được. '+str(e)[:160])
        if not audio:
            raise HTTPException(400,'Thiếu tệp âm thanh.')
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
