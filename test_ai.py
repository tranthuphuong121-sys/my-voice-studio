"""Run after starting server.py. Pass a 3–8 s authorized reference WAV."""
import os,sys,wave,shutil,zipfile
from playwright.sync_api import sync_playwright
from array import array
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox'])
    p=b.new_page()
    p.set_default_timeout(15000)
    p.on('dialog',lambda d:(print(d.message),d.accept()))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto('http://127.0.0.1:8765/')
    def click(s):p.get_by_role('button',name=s,exact=True).first.click()
    p.locator('textarea').fill('Mẫu tham chiếu kiểm thử')
    p.locator('input[type=file]').first.set_input_files(sys.argv[1])
    click('Lưu mẫu')
    click('Giọng AI')
    with p.expect_download() as z:click('Xuất dữ liệu giọng thật')
    with zipfile.ZipFile(z.value.path()) as f:print(f.namelist())
    click('Ghép câu')
    p.locator('textarea').fill('Mẹ yêu các con rất nhiều. Chúc cả nhà một ngày thật vui!')
    click('Tách & ghép lại')
    p.locator('.hybrid select').select_option(index=1)
    for _ in range(2):
        click('Tạo bản nghe thử')
        p.get_by_text('Bản nháp AI',exact=False).first.wait_for(timeout=300000)
        click('Lưu mẫu')
    with p.expect_download() as d:click('Xuất WAV')
    with wave.open(str(d.value.path())) as f:
        x=array('h',f.readframes(f.getnframes()))
        print('AI WAV',len(x)/f.getframerate(),max(x))
        assert max(x)>100 and len(x)>24000
    if len(sys.argv)>2:shutil.copyfile(d.value.path(),sys.argv[2])
    assert not errors,errors
    b.close()
