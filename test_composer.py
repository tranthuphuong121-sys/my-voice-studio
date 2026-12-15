"""Use the actual installed CPU engine. Pass a request JSON and output WAV."""
import json,sys,asyncio,httpx,wave,io,math
from array import array
from pathlib import Path
from server import app
async def main():
    req=json.loads(Path(sys.argv[1]).read_text(encoding='utf8'))
    fields={k:req[k] for k in ['caption','lyrics','bpm','duration','seed']}
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url="http://127.0.0.1:8765") as client:
        assert (await client.post('/song/create',data=fields)).status_code==403
        headers={'origin':str(client.base_url).rstrip('/'),'x-studio':'local'}
        assert (await client.post('/song/create',data=dict(fields,duration=0),headers=headers)).status_code==400
        res=await client.post('/song/create',data=fields,headers=headers)
        assert res.status_code==200,res.text[:200]
        with wave.open(io.BytesIO(res.content)) as f:
            duration=f.getnframes()/f.getframerate()
            a=array('h',f.readframes(f.getnframes()))
            rms=math.sqrt(sum(x*x for x in a)/len(a))
            print(f.getparams(),duration,rms)
            assert abs(duration-fields['duration'])<2 and rms>10
        Path(sys.argv[2]).write_bytes(res.content)
asyncio.run(main())
