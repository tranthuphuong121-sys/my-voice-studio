import os
from playwright.sync_api import sync_playwright
import wave, tempfile, shutil, pathlib, subprocess
from array import array
with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
    src=td+'/in.wav'
    subprocess.run(['ffmpeg','-loglevel','error','-f','lavfi','-i','flite=text=hello my little sunshine','-ar','48000',src],check=True)
    b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+src])
    p=b.new_page()
    p.set_default_timeout(5000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:(print(d.message),d.accept()))
    p.goto(pathlib.Path('dist/index.html').resolve().as_uri())
    def click(name):p.get_by_role('button',name=name,exact=True).first.click()
    click('Bắt đầu thu')
    p.wait_for_timeout(1100)
    click('Tạm dừng')
    click('Tiếp tục')
    click('Dừng thu')
    click('Lưu mẫu')
    p.wait_for_function("document.querySelector('textarea').value==='yêu'")
    p.wait_for_timeout(400)
    p.reload()
    click('Ghép câu')
    p.locator('textarea').fill('Mẹ mẹ')
    click('Tách & ghép lại')
    p.locator('input[type=range]').nth(1).press('ArrowLeft')
    click('Hoàn tác')
    click('Làm lại')
    click('Nghe cả câu')
    click('Dừng nghe')
    with p.expect_download() as d:click('Xuất WAV')
    with wave.open(str(d.value.path())) as f:
        a=array('h',f.readframes(f.getnframes()))
        print('WAV',f.getframerate(),len(a),max(a))
        assert f.getframerate()==48000 and max(a)>100 and len(a)>10000
    click('Giọng của tôi')
    with p.expect_download() as d:click('Sao lưu ZIP')
    p.locator('input[type=file]').first.set_input_files(str(d.value.path()))
    p.wait_for_function("document.querySelector('header select').length===2")
    p.set_viewport_size({'width':390,'height':850})
    for x in ['Thu âm','Kho âm thanh','Ghép câu','Giai điệu','Phòng mix','Giọng AI','Dự án','Cài đặt','Trang chủ']:
        click(x)
        assert p.evaluate('document.documentElement.scrollWidth<=390'),x
    click('Thu âm')
    p.locator('textarea').fill('mẹ con')
    with wave.open(src) as w:
        fmt=w.getparams()
        voice=w.readframes(w.getnframes())
    pair=td+'/pair.wav'
    with wave.open(pair,'wb') as w:
        w.setparams(fmt)
        w.writeframes(voice+bytes(48000)+voice)
    p.locator('input[type=file]').first.set_input_files(pair)
    click('Lưu mẫu')
    click('Kho âm thanh')
    click('Tách theo khoảng nghỉ')
    p.get_by_text('Lưu đoạn',exact=True).first.wait_for()
    assert p.get_by_text('Lưu đoạn',exact=True).count()>=2
    click('Lưu đoạn')
    click('Đóng')
    click('+ Mix')
    click('Cài đặt')
    p.locator('section select').select_option('44100')
    click('Phòng mix')
    with p.expect_download() as d:click('Xuất WAV')
    with wave.open(str(d.value.path())) as f:
        assert f.getframerate()==44100
        print('Mix',f.getnframes())
    import zipfile,io
    click('Phân vai')
    p.locator('dialog textarea').first.fill('Mẹ')
    p.locator('dialog button').filter(has_text='+ Phương').first.click()
    with p.expect_download() as d:click('ZIP CapCut')
    with zipfile.ZipFile(d.value.path()) as z:
        assert 'voice-2.wav' in z.namelist()
        assert len(z.read('mix.wav'))==len(z.read('voice-2.wav'))
        print('CapCut',z.namelist())
    click('Đóng')
    click('Giọng của tôi')
    with p.expect_download() as d:click('Sao lưu cả nhà')
    p.locator('input[type=file]').nth(1).set_input_files(str(d.value.path()))
    p.wait_for_function("document.querySelector('header select').length===4")
    click('Phân vai')
    assert 'Đủ mẫu cho câu này' in p.locator('dialog').inner_text()
    click('Đóng')
    click('Ghép câu')
    p.locator('textarea').fill('Mẹ thương bé')
    click('Tách & ghép lại')
    click('Thu cụm')
    assert p.locator('textarea').input_value()=='thương bé'
    p.locator('input[type=file]').first.set_input_files(src)
    click('Lưu mẫu')
    click('Ghép câu')
    p.get_by_text('0 cụm còn thiếu',exact=False).first.wait_for()
    with p.expect_download() as d:click('Xuất WAV')
    print('Ghép cụm OK')
    assert not errors,errors
    b.close()
