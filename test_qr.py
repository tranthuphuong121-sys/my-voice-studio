import os,pathlib,subprocess,sys,tempfile,time,wave,math,base64,threading,zipfile
from array import array
from playwright.sync_api import sync_playwright
import re
csp=re.search('h.put\\("Content-Security-Policy","([^"]+)"',open("android/Studio.java").read())[1]
with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
    t=pathlib.Path(td)
    env={**os.environ,'HF_HUB_OFFLINE':'1'}
    code='import phone_server as f,uvicorn,threading;f.pair_ip="192.168.10.20";f.studio.state.pairing=True;threading.Thread(target=uvicorn.run,args=(f.studio,),kwargs=dict(host="127.0.0.1",port=8765),daemon=True).start();uvicorn.run(f.bridge,host="127.0.0.1",port=8766)'
    proc=subprocess.Popen([os.getenv("AI_PYTHON","python"),"-c",code],env=env)
    try:
        with wave.open(str(t/'pair.wav'),'wb') as w:
            w.setparams((1,2,48000,0,'NONE',''))
            for hz in [220,330]:
                w.writeframes(array('h',[int(10000*math.sin(i*hz*math.pi/24000)) for i in range(22000)]).tobytes()+bytes(38000))
        time.sleep(1.4)
        pc=pw.chromium.launch(executable_path=os.getenv("CHROME"),args=["--no-sandbox"])
        desktop=pc.new_page()
        desktop.goto("http://127.0.0.1:8765/")
        desktop.get_by_text("Hiện mã QR",exact=True).click(timeout=8000)
        src=desktop.locator(".pairguide img").get_attribute("src")
        (t/"qr.png").write_bytes(base64.b64decode(src.split(",")[1]))
        desktop.get_by_text("Ẩn mã QR",exact=True).click()
        assert not desktop.locator(".pairguide img").count()
        pc.close()
        subprocess.run(["ffmpeg","-loglevel","error","-loop","1","-i",str(t/"qr.png"),"-vf","scale=400:400,pad=640:480:120:40:white,setsar=1,format=yuv420p","-frames:v","25",str(t/"video.y4m")],check=True)
        b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture='+str(t/'video.y4m'),'--no-sandbox','--host-resolver-rules=MAP 192.168.10.20 127.0.0.1','--no-proxy-server'])
        p=b.new_page(viewport={'width':390,'height':850})
        p.context.grant_permissions(['local-network-access','camera'],origin='http://127.0.0.1:8764')
        p.route('http://127.0.0.1:8764/',lambda r:r.fulfill(path="dist/index.html",content_type="text/html",headers={"Content-Security-Policy":csp}))
        p.set_default_timeout(18000)
        errors=[];messages=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:print('Console',m.text[:400]) if m.type=='error' else None)
        p.on('dialog',lambda d:(messages.append(d.message),print(d.message),d.accept()))
        p.goto('http://127.0.0.1:8764/')
        def click(s):p.get_by_role('button',name=s,exact=True).first.click()
        def upload(name,path):
            click("Thu âm")
            p.locator('textarea').fill(name)
            p.locator('input[type=file]').first.set_input_files(str(path))
            click('Lưu mẫu')
        upload('Mẹ yêu',t/'pair.wav')
        click('Giai điệu')
        p.get_by_label('Lời đọc đã lưu').select_option(index=1)
        click('Gợi ý nốt')
        click('Tạo bài hát')
        with p.expect_download() as d:click('Tải ZIP và bảng nốt')
        with zipfile.ZipFile(d.value.path()) as z:
            print('Offline:',z.namelist(),z.read('notes.json'))
        assert p.evaluate('document.documentElement.scrollWidth <= 390')
        click('Kết nối PC')
        p.get_by_label('IP máy tính').fill('192.168.10.20')
        p.get_by_label('Mã ghép nối').fill('A'*26)
        click('Ghép ngay')
        p.wait_for_timeout(500)
        assert any('Sai mã' in v for v in messages)
        print('camera',p.evaluate('''async()=>{try{let s=await navigator.mediaDevices.getUserMedia({video:true});let cfg=s.getVideoTracks()[0].getSettings();s.getTracks().forEach(t=>t.stop());return cfg.width}catch(e){return e.toString()}}'''))
        click('Quét mã QR')
        p.wait_for_timeout(1500);print('scan',p.locator('.phone').inner_text()[:200],p.evaluate('document.querySelector("video")?.readyState'), errors)
        p.get_by_text('Quét lại',exact=True).wait_for()
        assert p.get_by_label('IP máy tính').input_value()=='192.168.10.20'
        assert p.locator('video').count()==0
        print('QR accepted')
        click('Ghép ngay')
        p.get_by_text('PC · 192.168.10.20',exact=True).wait_for()
        upload('Ví dụ',sys.argv[1])
        click('Giai điệu')
        p.get_by_label('Lời đọc đã lưu').select_option(index=1)
        click('Gợi ý nốt')
        click('Tạo bài hát')
        with p.expect_download() as d:click('Tải ZIP và bảng nốt')
        print('PC zip',os.path.getsize(d.value.path()))
        proc.terminate();proc.wait()
        click('Nâng ½ cung') # Force a fresh server render instead of reusing the cached vocal.
        click('Tạo bài hát')
        p.get_by_text('Ngoại tuyến',exact=True).wait_for()
        assert not errors,errors
        b.close()
    finally:proc.terminate();proc.wait()
