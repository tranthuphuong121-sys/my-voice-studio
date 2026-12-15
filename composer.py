"""Local text-to-song bridge. No network access during synthesis."""
import os, json, tempfile, subprocess, wave
from pathlib import Path
ROOT=Path(os.getenv("MVS_ENGINE",Path(__file__).parent/"engine")).resolve()
EXE=ROOT/("ace-synth.exe" if os.name=="nt" else "ace-synth")
DIT="acestep-v15-turbo-Q4_K_M.gguf"
FILES=[DIT,"Qwen3-Embedding-0.6B-Q8_0.gguf","vae-BF16.gguf"]
def available():
    return EXE.is_file() and all((ROOT/"models"/x).is_file() for x in FILES)
def render(caption,lyrics,bpm,duration,seed):
    if not available(): raise ValueError("Thiếu ACE-Step. Chạy CaiNhacAI.bat trên máy tính trước.")
    if not (1<=len(caption.strip())<=650 and len(lyrics)<=3000 and 60<=bpm<=180 and 15<=duration<=120 and 1<=seed<=2147483647):
        raise ValueError("Kiểm tra mô tả, lời, nhịp, thời lượng và mã biến thể.")
    req=dict(synth_model=DIT,caption=caption,lyrics=lyrics or "[Instrumental]",bpm=bpm,duration=duration,seed=seed,
        vocal_language="vi" if lyrics else "unknown",keyscale="C major",timesignature="4",inference_steps=8,guidance_scale=1.0,shift=3.0,output_format="wav16")
    with tempfile.TemporaryDirectory() as d:
        path=Path(d)
        (path/"song.json").write_text(json.dumps(req,ensure_ascii=False),encoding="utf8")
        try:
            subprocess.run([str(EXE),"--models",str(ROOT/"models"),"--vae-chunk","128","--vae-overlap","16","--request","song.json"],cwd=d,check=True,timeout=1080,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        except subprocess.TimeoutExpired:raise ValueError("Đã dừng sau 18 phút. Hãy thử 15 giây.")
        except (OSError,subprocess.CalledProcessError):raise ValueError("ACE-Step không chạy được. Kiểm tra bộ nhớ, mô hình và cài đặt.")
        out=next(path.glob("song*.wav"),None)
        if not out:raise ValueError("Không có tệp nhạc trả về.")
        with wave.open(str(out)) as w:
            if w.getnframes()<w.getframerate():raise ValueError("Bản nhạc quá ngắn.")
        return out.read_bytes()
