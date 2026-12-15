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
    for i in range(2):
        if i:
            click('Giọng của tôi')
            click('Thêm hồ sơ')
            click('Thu âm')
        p.locator('textarea').fill('Câu hát thử')
        p.locator('input[type=file]').first.set_input_files(sys.argv[1])
        click('Lưu mẫu')
    click('Giai điệu')
    p.get_by_text('Tách bài hát',exact=True).first.wait_for()
    p.locator('.songbox input[type=file]').first.set_input_files(pair)
    click('Đo cao độ')
    p.locator('.chart circle').first.wait_for()
    click('Nốt theo từng chữ')
    p.locator('.lyricword').first.wait_for()
    print('notes',p.locator('.lyricword').count())
    for idx in [1,2]:
        p.get_by_label('Người hát').select_option(index=idx)
        p.get_by_label('Câu hát').select_option(index=1)
        click('Tạo và thêm lớp hát')
        p.get_by_role('button',name='Gỡ lớp').nth(idx-1).wait_for()
    assert p.evaluate('document.documentElement.scrollWidth<=390')
    with p.expect_download() as d:click('Xuất bản hát WAV')
    with wave.open(str(d.value.path())) as f:
        samples=array('h',f.readframes(f.getnframes()))
        print('WAV',len(samples),f.getframerate(),max(samples))
        assert max(samples)>200 and len(samples)>48000
    p.wait_for_timeout(600)
    p.reload()
    click('Giai điệu')
    assert p.get_by_role('button',name='Gỡ lớp').count()==2
    assert not errors,errors
    print('song stored OK')
    b.close()
