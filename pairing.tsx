import React, { useState, useEffect, useRef } from "react";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { Camera, QrCode } from "lucide-react";

export function ComputerQR({ onReveal }: { onReveal?: () => Promise<void> | void }) {
  const [image, setImage] = useState("");
  const [remaining, timer] = useState(0);
  const [loading, setLoading] = useState(false);
  function hide() {
    setImage("");
    timer(0);
  }
  useEffect(() => {
    if (!image) return;
    let end = Date.now() + 60000;
    let tick = setInterval(() => {
      let t = Math.ceil((end - Date.now()) / 1000);
      if (t <= 0) hide();
      else timer(t);
    }, 500);
    let close = () => {
      if (document.hidden) hide();
    };
    document.addEventListener("visibilitychange", close);
    return () => {
      clearInterval(tick);
      document.removeEventListener("visibilitychange", close);
    };
  }, [image]);
  async function reveal() {
    setLoading(true);
    try {
      await onReveal?.();
      let r = await fetch("/pair/qr", {
        method: "POST",
        cache: "no-store",
        headers: { "X-Studio": "local", "X-Pair-Intent": "display" },
      });
      if (!r.ok) throw Error("Mở lại WiFi.bat trên máy này.");
      let data = await r.text();
      if (!data.startsWith("MVS17|"))
        throw Error("Không có mã trong phiên này.");
      let src = await QRCode.toDataURL(data, {
        errorCorrectionLevel: "M",
        scale: 10,
        margin: 4,
      });
      if (!document.hidden) {
        timer(60);
        setImage(src);
      }
    } catch (e) {
      alert(e.message);
    } finally {
      setLoading(false);
    }
  }
  return (
    <section className="qrbar">
      <div className="row between">
        <b>Ghép điện thoại</b>
        <button disabled={loading} onClick={image ? hide : reveal}>
          <QrCode />
          {image ? "Ẩn mã QR" : "Hiện mã QR"}
        </button>
      </div>
      {image && (
        <div className="pairguide">
          <img alt="Mã ghép nối riêng tư" src={image} />
          <p>
            Trong ứng dụng Android, chọn <b>Kết nối PC → Quét mã QR</b>. Kiểm
            tra IP rồi bấm Ghép ngay.
          </p>
          <small>
            Tự ẩn sau {remaining} giây. Mã vẫn có hiệu lực đến khi đóng
            WiFi.bat. Không chia sẻ ảnh mã này.
          </small>
        </div>
      )}
    </section>
  );
}

export function Scan({
  done,
  cancel,
}: {
  done: (ip: string, key: string) => void;
  cancel: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [message, setMessage] = useState("Đang mở camera…");
  useEffect(() => {
    let off = false,
      stream: MediaStream | undefined,
      loop: number,
      timeout: number;
    const v = video.current!,
      c = document.createElement("canvas"),
      ctx = c.getContext("2d", { willReadFrequently: true })!;
    function stop() {
      off = true;
      clearTimeout(loop);
      clearTimeout(timeout);
      stream?.getTracks().forEach((t) => t.stop());
      v.srcObject = null;
    }
    function background() {
      if (document.hidden) {
        stop();
        cancel();
      }
    }
    function frame() {
      if (off) return;
      if (v.readyState >= 2 && v.videoWidth) {
        let ratio = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
        c.width = Math.round(v.videoWidth * ratio);
        c.height = Math.round(v.videoHeight * ratio);
        ctx.drawImage(v, 0, 0, c.width, c.height);
        let q = jsQR(
          ctx.getImageData(0, 0, c.width, c.height).data,
          c.width,
          c.height,
          { inversionAttempts: "dontInvert" },
        );
        if (q) {
          let valid = /^MVS17\|([0-9.]{7,15})\|([A-Z2-7]{26})$/.exec(q.data);
          if (valid) {
            stop();
            done(valid[1], valid[2]);
            return;
          }
          setMessage(
            "Mã này không thuộc My Voice Studio. Hãy quét mã trên máy tính của bạn.",
          );
        }
      }
      loop = window.setTimeout(frame, 220);
    }
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
          },
        });
        if (off) {
          stop();
          return;
        }
        v.srcObject = stream;
        await v.play();
        if (off) return;
        setMessage(
          "Đưa trọn mã QR vào khung. Camera chỉ xử lý hình ảnh ngay trên điện thoại.",
        );
        frame();
      } catch {
        if (!off) {
          stop();
          setMessage("Chưa mở được camera. Có thể nhập IP và mã bằng tay.");
        }
      }
    }
    document.addEventListener("visibilitychange", background);
    timeout = window.setTimeout(() => {
      stop();
      cancel();
    }, 60000);
    start();
    return () => {
      stop();
      document.removeEventListener("visibilitychange", background);
    };
  }, []);
  return (
    <div className="qrscan">
      <video ref={video} autoPlay muted playsInline />
      <p>{message}</p>
      <button onClick={cancel}>Đóng camera</button>
    </div>
  );
}
