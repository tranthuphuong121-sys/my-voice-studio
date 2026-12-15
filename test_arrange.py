import tempfile,pathlib,wave,math,os,zipfile,hashlib
from array import array
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
    t=pathlib.Path(td)
    with wave.open(str(t/'pair.wav'),'wb') as w:
        w.setparams((1,2,48000,0,'NONE',''))
        for hz in [220,330]:
            w.writeframes(array('h',[int(10000*math.sin(i*hz*math.pi/24000)) for i in range(22000)]).tobytes()+bytes(38000))
    b=pw.chromium.launch(executable_path=os.getenv("CHROME"),args=["--no-sandbox"])
    p=b.new_page(viewport={'width':390,'height':850})
    p.set_default_timeout(8000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:(print(d.message),d.accept()))
    p.goto(pathlib.Path("dist/index.html").resolve().as_uri())
    def click(s):p.get_by_role('button',name=s,exact=True).first.click()
    p.locator('textarea').fill('Mẹ yêu')
    p.locator('input[type=file]').first.set_input_files(str(t/'pair.wav'))
    click('Lưu mẫu')
    click('Giai điệu')
    tracks=set()
    for i in range(8):
        p.locator('.genres button').nth(i).click()
        with p.expect_download() as d:click('Tải đệm mẫu')
        path=d.value.path()
        with wave.open(str(path)) as f:
            samples=array('h',f.readframes(f.getnframes()))
            assert 1000<max(samples)<32767 and len(samples)>300000
        if os.getenv("DEMO_DIR"):d.value.save_as(os.path.join(os.environ['DEMO_DIR'],str(i)+'.wav'))
        tracks.add(hashlib.sha256(path.read_bytes()).hexdigest())
    assert len(tracks)==8
    p.get_by_label('Lời đọc đã lưu').select_option(index=1)
    click('Gợi ý nốt')
    voices=set()
    mixes=set()
    for i in [1,5]:
        p.get_by_label('Phong cách đệm').select_option(index=i)
        click('Tạo bài hát')
        click('Lưu bản phối')
        with p.expect_download() as d:click('Tải ZIP và bảng nốt')
        with zipfile.ZipFile(d.value.path()) as z:
            voices.add(z.read('vocal.wav'))
            mixes.add(z.read('mix.wav'))
    assert len(voices)==1 and len(mixes)==2
    p.wait_for_timeout(400)
    p.reload()
    click('Giai điệu')
    assert p.get_by_text('▶ Bản phối',exact=False).count()==2
    assert p.evaluate('document.documentElement.scrollWidth<=390') and not errors,errors
    print('OK 8 styles, 2 saved mixes with identical vocal, 390px')
    b.close()
