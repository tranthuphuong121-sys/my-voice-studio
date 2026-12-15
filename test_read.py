"""Start server.py first, pass an authorized 3–8 s voice recording."""
import os,sys,tempfile,wave,subprocess,pathlib,shutil
from playwright.sync_api import sync_playwright
from array import array
with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
    pair=td+'/pair.wav'
    subprocess.run(['ffmpeg','-loglevel','error','-i',sys.argv[1],'-f','lavfi','-i','sine=frequency=196:duration=9','-filter_complex','[0][1]amix=inputs=2:duration=first:normalize=0','-ar','44100','-ac','2',pair],check=True)
    b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox'])
    p=b.new_page(viewport={'width':390,'height':850})
    p.set_default_timeout(40000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:(print(d.message),d.accept('B' if d.type=='prompt' else None)))
    p.goto('http://127.0.0.1:8765/')
    def click(s):p.get_by_role('button',name=s,exact=True).first.click()
    p.locator('textarea').fill('Câu thử')
    p.locator('input[type=file]').first.set_input_files(sys.argv[1])
    click('Lưu mẫu')
    click('Giai điệu')
    p.get_by_label('Lời đọc đã lưu').select_option(index=1)
    click('Gợi ý nốt')
    click('Tạo bài hát')
    with p.expect_download() as d: click('Tải ZIP và bảng nốt')
    import zipfile,json
    with zipfile.ZipFile(d.value.path()) as z:
        a=json.loads(z.read('notes.json'))
        print(len(a),[r['error'] for r in a])
        assert len(a)>0 and len(z.read("mix.wav"))>10000
    assert p.evaluate('document.documentElement.scrollWidth<=390')
    assert not errors,errors
    b.close()
