"""One-session encrypted LAN transport to the existing local ASGI application."""
import asyncio,base64,ipaddress,json,os,socket,threading,webbrowser
from fastapi import FastAPI,Request,Response,HTTPException
import httpx,uvicorn
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.exceptions import InvalidTag
from server import app as studio

bridge=FastAPI(docs_url=None,redoc_url=None,openapi_url=None)
key=os.urandom(16)
secret=base64.b32encode(key).decode().rstrip('=')
cipher=AESGCM(key)
seen=set()
routes={'/song/create','/status','/words','/speak','/music/split','/music/pitch','/music/follow','/melody/render','/sync/pull','/sync/ui','/ai/assist','/sync/upload'}
headers={'Access-Control-Allow-Origin':'http://127.0.0.1:8764','Access-Control-Allow-Methods':'POST, OPTIONS',
         'Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Private-Network':'true','Cache-Control':'no-store'}
gate=asyncio.Semaphore(2)

@bridge.options('/bridge')
async def options():
    return Response(status_code=204,headers=headers)

@bridge.post('/bridge')
async def receive(request:Request):
    def fail(status=403):
        return Response(status_code=status,headers=headers)
    if request.headers.get('origin')!='http://127.0.0.1:8764':return fail()
    if not 28<=int(request.headers.get('content-length','0'))<=68000000:return fail(413)
    if gate.locked():return fail(429)
    async with gate:
        try:
            payload=await request.body()
            nonce=payload[:12]
            if nonce in seen or len(seen)>=10000:return fail()
            plain=cipher.decrypt(nonce,payload[12:],b'MVS16 request')
            seen.add(nonce)
            meta,body=plain.split(b'\n',1)
            path,ctype=json.loads(meta)
            if path not in routes or any(x in ctype for x in '\r\n'):return fail()
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=studio),base_url='http://127.0.0.1:8765') as client:
                result=await client.request('GET' if path=='/status' else 'POST',path,content=body,
                    headers={'content-type':ctype,'origin':'http://127.0.0.1:8765','x-studio':'local'})
            data=json.dumps([result.status_code,result.headers.get('content-type','')]).encode()+b'\n'+result.content
            iv=os.urandom(12)
            return Response(iv+cipher.encrypt(iv,data,b'MVS16 response'+nonce),media_type='application/octet-stream',headers=headers)
        except (InvalidTag,ValueError,TypeError):return fail()

# Served exclusively by the loopback studio. Never expose this route through the LAN relay.
pair_ip=None
sync_zip=b''
phone_zip=b''
phone_seq=0

@studio.post('/sync/upload')
async def sync_upload(request:Request):
    global phone_zip,phone_seq
    raw=await request.body()
    if len(raw)>67000000:
        raise HTTPException(413)
    if not raw:
        return {'ok':False}
    phone_zip=raw
    phone_seq+=1
    return {'ok':True,'seq':phone_seq,'bytes':len(raw)}

@studio.get('/sync/from-phone')
def sync_from_phone(request:Request,raw:int=0):
    if request.client.host not in ('127.0.0.1','::1'):
        raise HTTPException(403)
    if raw:
        if not phone_zip:
            return Response(status_code=204,headers={'Cache-Control':'no-store'})
        return Response(phone_zip,media_type='application/zip',headers={'Cache-Control':'no-store'})
    return {'seq':phone_seq,'hasData':bool(phone_zip)}

@studio.post('/sync/push')
async def sync_push(request:Request):
    global sync_zip
    if request.client.host not in ('127.0.0.1','::1'):
        raise HTTPException(403)
    raw=await request.body()
    if len(raw)>67000000:
        raise HTTPException(413)
    sync_zip=raw
    return {'ok':True,'bytes':len(raw)}

@studio.post('/sync/pull')
def sync_pull():
    if not sync_zip:
        return Response(status_code=204,headers={'Cache-Control':'no-store'})
    return Response(sync_zip,media_type='application/zip',headers={'Cache-Control':'no-store'})

@studio.post('/sync/ui')
def sync_ui():
    from pathlib import Path
    from fastapi.responses import FileResponse
    return FileResponse(Path(__file__).parent/'dist/index.html',media_type='text/html',headers={'Cache-Control':'no-store'})

@studio.post('/pair/qr')
def local_qr(request:Request):
    if request.client.host not in ('127.0.0.1','::1') or not pair_ip or request.headers.get('x-pair-intent')!='display':
        raise HTTPException(403)
    return Response('MVS17|'+pair_ip+'|'+secret,media_type='text/plain',headers={'Cache-Control':'no-store'})

def addresses():
    candidates=socket.gethostbyname_ex(socket.gethostname())[2]
    networks=[ipaddress.ip_network(n) for n in ('10.0.0.0/8','172.16.0.0/12','192.168.0.0/16')]
    return sorted(set(ip for ip in candidates if any(ipaddress.ip_address(ip) in net for net in networks)))

if __name__=='__main__':
    ips=addresses()
    if not ips:raise SystemExit("Khong tim thay IP LAN. Kiem tra ket noi Wi-Fi.")
    for i,ip in enumerate(ips):print(i+1,ip)
    ip=ips[0] if len(ips)==1 else ips[int(input("Chon so thu tu IP Wi-Fi: "))-1]
    pair_ip=ip
    studio.state.pairing=True
    server=uvicorn.Server(uvicorn.Config(bridge,host=ip,port=8766,access_log=False))
    threading.Thread(target=server.run,daemon=True).start()
    import time
    for _ in range(100):
        if server.started:break
        time.sleep(.05)
    if not server.started:raise SystemExit("Khong mo duoc cong 8766.")
    print("\nMY VOICE STUDIO 1.9   |   Wi-Fi")
    print("IP may tinh:",ip)
    print("Ma ghep noi:",'-'.join(secret[i:i+5] for i in range(0,len(secret),5)))
    print("Khong chia se ma. Dong cua so nay de ngat ket noi.\n")
    threading.Timer(1,lambda:webbrowser.open('http://127.0.0.1:8765')).start()
    uvicorn.run(studio,host='127.0.0.1',port=8765)
