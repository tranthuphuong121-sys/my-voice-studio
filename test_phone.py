import os,pathlib,subprocess,sys,tempfile,time,wave,math,base64,threading,zipfile
from array import array
from playwright.sync_api import sync_playwright
import re
csp=re.search('h.put\\("Content-Security-Policy","([^"]+)"',open("android/Studio.java").read())[1]
with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
    t=pathlib.Path(td)
    env={**os.environ,'HF_HUB_OFFLINE':'1'}
    code='import phone_server as f,uvicorn;open('+repr(str(t/'session'))+',"w").write(f.secret);uvicorn.run(f.bridge,host="127.0.0.1",port=8766)'
    proc=subprocess.Popen([os.getenv("AI_PYTHON","python"),"-c",code],env=env)
    try:
        with wave.open(str(t/'pair.wav'),'wb') as w:
            w.setparams((1,2,48000,0,'NONE',''))
            for hz in [220,330]:
                w.writeframes(array('h',[int(10000*math.sin(i*hz*math.pi/24000)) for i in range(22000)]).tobytes()+bytes(38000))
        b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox','--host-resolver-rules=MAP 192.168.10.20 127.0.0.1','--no-proxy-server'])
        p=b.new_page(viewport={'width':390,'height':850})
        p.context.grant_permissions(['local-network-access'],origin='http://127.0.0.1:8764')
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
        p.get_by_label('Mã ghép nối').fill((t/'session').read_text())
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
        click('Tạo bài hát')
        p.get_by_text('Ngoại tuyến',exact=True).wait_for()
        assert not errors,errors
        b.close()
    finally:proc.terminate();proc.wait()
