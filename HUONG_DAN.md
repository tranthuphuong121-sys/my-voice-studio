# My Voice Studio • Hướng dẫn sử dụng

## Dùng ngay trên điện thoại hoặc máy tính

Sao lưu cả nhà trước khi cập nhật. Android tải bản mới nhất từ [GitHub Actions](https://github.com/tranthuphuong121-sys/my-voice-studio/actions): mở lượt Build Android APK thành công gần nhất trên main, tải MyVoiceStudio_1.9-apk ở mục Artifacts rồi giải nén để lấy APK. Giữ ứng dụng cũ nếu cài đè bị từ chối. Windows giải nén toàn bộ, mở MoStudio.bat. Nếu đổi đường dẫn hoặc trình duyệt, kho cũ có thể không hiện, hãy nhập lại bản sao lưu. Không có đồng bộ tự động giữa hai thiết bị.

1. Vào Giai điệu → Chọn màu nhạc. Chọn phong cách rồi bấm Nghe đệm 4 ô nhịp. Mẫu minh họa dùng chung 16 nốt, đổi phong cách sẽ đặt nhịp gợi ý. Có thể chỉnh BPM.
2. Muốn giữ giọng mình, thu lời theo hướng dẫn bên dưới. Trong Đọc lời thành bài hát, chọn mẫu → Gợi ý nốt → kiểm tra từng chữ. Chọn Phong cách đệm, nhịp, âm lượng rồi nhấn Tạo bài hát.
3. Nhấn Lưu bản phối. Đổi riêng Phong cách đệm rồi bấm Tạo bài hát và lưu lần nữa. Giọng trong phiên được tái sử dụng khi không thay đổi nốt và nhịp. So sánh các bản đã lưu ở cuối phần này. Tải ZIP để lấy giọng, nền, bản phối và bảng nốt. Nền riêng xuất ở mức gốc.
4. Bộ đệm ngoại tuyến chọn hợp âm theo nốt mỗi ô nhịp 4/4, dùng nhạc cụ tổng hợp đơn giản. Hợp âm có thể lệch khi chuyển tông hoặc dùng nốt ngoài gam. Phong cách là các mẫu tiết tấu, âm sắc mô phỏng. Đệm demo không có giọng người.

## Sáng tác AI tùy chọn

Trên Windows x64 cần Python 3.12 với py launcher, Git, CMake trên PATH và Visual Studio Build Tools 2022 có Desktop development with C++ cùng Windows SDK. Nên dùng thư mục ngắn như C:\MVS18, RAM 16 GB và dư ít nhất 12 GB ổ đĩa sau khi cài công cụ. Đây là khuyến nghị dự phòng. Lần đầu cần Internet. Chạy CaiNhacAI.bat để biên dịch ace-synth CPU và tải riêng ba tệp GGUF khoảng 2,57 GB. Nếu tải bị ngắt chạy lại. Khi báo OK, chạy Music.bat hoặc WiFi.bat để ghép Android. Đóng máy chủ cũ trước khi mở bản mới.

Vào Giai điệu → chọn phong cách → Sáng tác bằng AI. Nhập lời chia đoạn [Verse], [Chorus], chọn giọng hoặc nhạc không lời, nhịp và 15–120 giây. Thử 30 giây cho 6–8 dòng ngắn. Bấm Tạo nhạc AI và giữ màn hình mở. Thử Đổi biến thể nếu bản đầu chưa hợp. Mỗi lần tạo thành công lưu một WAV trong hồ sơ. Chỉ tải về hoặc chia sẻ khi có quyền. Mẫu trong Vi_du_bai_hat.json và Vi_du_Vpop.json.

Mô hình chạy cục bộ từ mô tả và lời, không gửi giọng lên dịch vụ AI. Điện thoại gửi yêu cầu tới máy tính đã ghép. Ca sĩ là giọng tổng hợp. Tiếng Việt còn thử nghiệm, có thể sai phát âm, thiếu câu, lặp từ. Mỗi lần sáng tác có thể đổi giai điệu. Thiết lập nhịp và tông Đô trưởng chỉ là gợi ý. Tác vụ hết hạn sau 18 phút.

Mã nguồn động cơ https://github.com/ServeurpersoCom/acestep.cpp và trọng số https://huggingface.co/Serveurperso/ACE-Step-1.5-GGUF tải riêng, xem giấy phép tại nguồn. Bản này dùng DiT Turbo Q4_K_M trực tiếp, không dùng mô hình ngôn ngữ bổ sung. Chưa kiểm thử trình cài Windows hoặc thiết bị Android vật lý.

Kiểm thử sau khi build bằng npm ci và npm run build. Chạy python test_arrange.py với Playwright và Chromium. Đặt CHROME nếu cần. Kiểm thử máy chủ dùng python test_composer.py Vi_du_bai_hat.json test.wav trong môi trường có httpx và FastAPI, với biến MVS_ENGINE trỏ tới thư mục chứa ace-synth và models nếu nằm ngoài engine.

## Cập nhật 1.7 • Ghép máy tính bằng mã QR

1. Ở bản cũ vào Giọng của tôi → Sao lưu cả nhà. Kiểm tra ZIP trong Download/MyVoiceStudio. Đừng gỡ ứng dụng cũ. Bản 1.7 cùng tên gói và chứng thư ký với bản 1.6 đã phát hành ở cuộc trò chuyện này. Cài APK mới theo tùy chọn cập nhật của Android. Nếu hệ thống từ chối, giữ nguyên bản cũ và dữ liệu.
2. Trên Windows giải nén ZIP 1.8 vào thư mục riêng, cài Python 3.12 x64 kèm py launcher. Đóng máy chủ 1.6 rồi chạy WiFi.bat mới. Chọn IP mạng riêng khi được hỏi. Chờ trang tự mở hoặc vào http://127.0.0.1:8765 trên chính máy tính. Chọn Hiện mã QR.
3. Điện thoại dùng cùng Wi-Fi riêng. Chọn Kết nối PC → Quét mã QR, cho phép camera khi dùng tính năng này. Đưa toàn bộ mã vào hình, kiểm tra IP đúng với cửa sổ lệnh của máy tính rồi chọn Ghép ngay. Nếu ứng dụng không mở được camera, nhấn Đóng camera rồi nhập IP và mã phiên thủ công. Không cần quyền camera cho ghi âm và xử lý ngoại tuyến.
4. Ảnh camera được giải mã tại điện thoại, không lưu vào kho. Camera dừng sau khi quét, khi đóng cửa sổ quét, chuyển nền hoặc sau 60 giây. Mã trên máy tính tự ẩn sau 60 giây. Việc ẩn mã hoặc ngắt kết nối điện thoại không thu hồi mã. Muốn vô hiệu hóa mã hãy đóng WiFi.bat. Không chia sẻ ảnh chụp màn hình chứa mã.
5. Kiểm thử Chromium bằng camera ảo nhận QR do chính máy chủ tạo. Đã kiểm tra ghép nối, xử lý lời đọc qua máy chủ, tải ZIP và trở lại ngoại tuyến khi máy chủ dừng. Chưa thực hiện cài đè Android hoặc thử camera vật lý. Mã kiểm thử test_qr.py chạy tương tự test_phone.py. Thư viện QR gồm qrcode và jsQR đóng gói sẵn trong trang.


## 1.6 · Android + Windows

**Android 10 trở lên** — Tải và giải nén APK từ GitHub Actions như hướng dẫn ở đầu trang, mở bằng trình quản lý tệp và cài nếu tin cậy nguồn. Đây là APK thử nghiệm ký riêng, chưa phát hành trên Google Play. Chỉ cấp quyền micro khi dùng ghi âm. Nếu thiết bị chặn cài đặt, không tắt các cơ chế bảo vệ. Có thể dùng dist/index.html trong Chrome cho phần cơ bản. Chức năng Kết nối PC dành cho APK.

**Ngoại tuyến** — Mở app, chọn Thu âm. Nhập “Mẹ yêu con”, bấm micro và đọc từng tiếng, nghỉ khoảng nửa giây giữa hai tiếng. Dừng và lưu. Chọn Giai điệu → Đọc lời thành bài hát → chọn mẫu → Gợi ý nốt → Tạo bài hát. Ứng dụng phát hiện khoảng nghỉ và gán nhãn theo thứ tự. Số khoảng có tiếng phải khớp số tiếng trong tên. Nếu hụt âm, chỉnh mốc hoặc thu lại. Thu gần micro vừa phải, trong phòng yên tĩnh. Không cần Internet. Chế độ này chỉ dịch cao độ ước lượng, chỉnh thời lượng và thêm nhạc đệm cơ bản. Sai nốt hoặc rè có thể xảy ra. Các công cụ AI nặng cần máy tính.

**Ghép máy tính** — Cùng mạng Wi-Fi riêng, không dùng mạng khách cách ly thiết bị. Máy Windows 64-bit cài Python 3.12 x64 kèm py launcher. Giải nén toàn bộ, đóng bản máy chủ cũ, chạy WiFi.bat. Lần đầu cần Internet, thời gian và vài GB trống cho thư viện và mô hình. Nếu có nhiều IP, chọn số thứ tự của IPv4 Wi-Fi, xem bằng ipconfig khi cần. Nếu Windows yêu cầu chọn phạm vi mạng cho Python, chỉ cho phép mạng riêng tin cậy. Cửa sổ lệnh in IP và mã phiên. Giữ cửa sổ này mở.

Trong APK nhấn Kết nối PC, nhập IP không có cổng, nhập mã 26 ký tự (có thể bỏ dấu gạch), bấm Ghép ngay. Cho phép mạng nội bộ nếu được hỏi. Mã mới mỗi lần chạy. Đừng chia sẻ mã hoặc ảnh màn hình. Khi ghép xong, dùng các công cụ AI trên điện thoại. Lần đầu có thể phải tải trọng số trên máy tính. Không có đồng bộ tự động giữa hai kho. Bản thu vẫn ở thiết bị, chỉ dữ liệu của tác vụ được yêu cầu mới chuyển đến máy tính. Không đóng ứng dụng khi tác vụ đang chạy. Khi lỗi liên lạc hoặc đổi mã, ứng dụng trở về ngoại tuyến và cần ghép lại. Có thể chủ động Ngắt kết nối. Tắt cửa sổ lệnh để kết thúc chia sẻ. Không mở cổng ra Internet.

**Dữ liệu** — Tải tệp trong APK vào Download/MyVoiceStudio. Trước khi gỡ hoặc nâng cấp APK, dùng Giọng của tôi → Sao lưu cả nhà và kiểm tra ZIP. Phục hồi qua Khôi phục cả nhà ở thiết bị đích. ZIP và dữ liệu ứng dụng chưa có mật khẩu. Tránh gửi tệp chứa giọng trẻ em cho người khác. Phiên bản ký bằng khóa khác có thể cần gỡ bản cũ. Không gỡ trước khi sao lưu.

**Giới hạn kiểm thử** — Đã ký và xác minh APK, chưa chạy trên điện thoại thật hoặc Windows. Thử Chromium trên Linux với giao diện 390 px, mạng thử nội bộ, PC xử lý thật và dữ liệu âm thanh thử. Tệp âm thanh lớn có thể vượt bộ nhớ điện thoại. Kênh Wi-Fi giới hạn khoảng 67 MB cho một yêu cầu sau giải mã âm thanh, nên chia bài dài. Bản thân giao diện APK được đóng gói cục bộ. Cổng 8766 chỉ nhận yêu cầu ứng dụng được mã hóa AES-GCM, máy chủ chính dùng 127.0.0.1:8765. Không có xác thực danh tính độc lập ngoài mã phiên. Chỉ dùng trên mạng tin cậy. Mã nguồn điện thoại nằm ở android/, mobile.ts, phone_server.py. Chạy npm ci, npm run build, rồi trên Linux với Android SDK 35, Build Tools 35.0.0, JDK, KEYSTORE và KS_PASS của riêng bạn, chạy bash android/build.sh. Khóa ký thử không nằm trong mã nguồn. Dùng cùng khóa cá nhân cho các bản tự biên dịch tiếp theo.


## 1.5 · Đọc lời thành bài hát

Giải nén đầy đủ và mở Music.bat theo hướng dẫn Windows bên dưới. Để nhận dạng tự động dùng Music.bat hoặc WiFi.bat. Bản độc lập yêu cầu đọc tách tiếng. Nếu đã có bản cũ, sao lưu cả nhà trước khi nâng cấp.

1. Trong Thu âm, đọc lời một câu, rõ từng tiếng, không nhạc, tránh thì thầm. Bấm Lưu mẫu. Nên bắt đầu với 5–10 giây. Giới hạn 30 giây, tối đa 64 tiếng và 60 giây sau khi ngân.
2. Trong Giai điệu → Đọc lời thành bài hát, chọn bản đã lưu rồi bấm Gợi ý nốt. Whisper ước lượng mốc tiếng. Giai điệu khởi đầu là mẫu nốt lặp có thể chỉnh. Muốn hát đúng một bài cụ thể phải nhập đúng nốt và số phách, hoặc dùng Phòng hát ở dưới cùng trang với giọng mẫu.
3. Nhấn chữ để kiểm tra, mở Mốc cắt để sửa đầu và cuối, đổi nốt, số phách, nhịp hoặc độ rung. Đổi chữ chỉ sửa nhãn. Nếu bị sót tiếng, đọc lại rõ hơn, giảm tốc độ và ngắt nhẹ. Giọng không có nguyên âm rõ sẽ được giữ dưới dạng tiếng nói ngắn, không chấm cao độ.
4. Chọn Tạo bài hát và nghe giọng riêng hoặc cả bài. ZIP có mix.wav, vocal.wav, backing.wav và notes.json. Tải xuống trước khi chuyển dự án hoặc đổi nốt. Cấu hình nốt lưu trong dự án, bản nghe chỉ tồn tại trong phiên.
5. Chỉ số error là trung vị có dấu của 1200 × log2(tần số đo / tần số chuẩn) theo cent trong khoảng 28–72% của nốt có tiếng. p90 là phân vị 90 của độ lệch tuyệt đối trong cùng khoảng. Dấu âm là thấp hơn nốt đích. Để trống nếu thiếu tín hiệu. Chỉ số này không phản ánh độ rõ lời hoặc độ giống giọng.

Bản minh họa Cả nhà mình dùng giọng nói tổng hợp, chia mốc và chọn 28 nốt thủ công. Nhạc đệm piano, guitar và dây của bản minh họa được phối riêng bằng FluidSynth và TimGM6mb, ứng dụng tạo đệm đơn giản theo nốt. Bảng notes-demo.json ghi kết quả đo lại trên giọng riêng. Chất giọng có thể còn điện tử và dấu tiếng Việt dễ thay đổi khi lên xuống nốt. Không có cam kết chất lượng vượt ca sĩ thật. Kiểm thử bổ sung bằng python test_read.py cau-thu.wav khi máy chủ đang mở.

## Phòng hát 1.4

**Để dùng đủ tính năng trên Windows 64-bit**, giải nén ZIP vào thư mục mới. Cài Python 3.12 hoặc 3.11 x64 có Python Launcher. Đóng máy chủ cũ rồi nhấp Music.bat. Chờ cài đặt và mở http://127.0.0.1:8765 trên cùng máy. Có thể cần vài GB dung lượng, mạng Internet khi cài đặt và tải trọng số lần đầu. Demucs tải khoảng 319 MiB. Không yêu cầu GPU. Nếu thấy thông báo cài đặt lỗi, xem cửa sổ lệnh và chạy lại sau khi kiểm tra kết nối. Không chép thư mục .venv của máy khác. AI.bat dành cho giọng nói và không tự cài phần nhạc. HTML riêng dùng cho các thao tác cơ bản.

### Thử song ca

1. Sao lưu cả nhà ở ứng dụng cũ. Mở bản mới và chỉ khôi phục nếu chưa thấy dữ liệu. Cùng trình duyệt và địa chỉ localhost chính xác có thể đã có dữ liệu cũ. Nếu khôi phục hai lần, ứng dụng tạo bản sao.
2. Tạo từng hồ sơ và thu cùng một câu ngắn 3–8 giây, hát gần nhịp gốc, không để nhạc nền lọt vào micro. Nên đeo tai nghe. Chỉ dùng giọng được phép và có sự đồng ý của người giám hộ với giọng trẻ em.
3. Chọn hồ sơ giữ bản phối, mở dự án, vào Giai điệu. Tách bài hát nhận tệp âm thanh trình duyệt giải mã được, tối đa 6 phút và 145 MB. Tác vụ CPU có thể kéo dài nhiều phút. Không đóng cửa sổ. Có thể tải riêng hai tệp stereo WAV 44,1 kHz bằng Tải tệp. Nhập giọng mẫu dùng khi đã có giọng đơn, không tạo nhạc nền.
4. Đặt Từ và Đến theo giây để chọn câu tương ứng, dài 0,15–30 giây. Loại khoảng dạo. Bấm Đo cao độ hoặc Nốt theo từng chữ. Chạm từng chữ để nghe. Dấu ? chỉ độ tin cậy nhận dạng dưới 70%. Nốt trung vị không thể hiện toàn bộ luyến láy. Nên xem thêm biểu đồ. Mốc chữ có thể sai.
5. Chọn người và bản thu khớp lời. Bám nốt 100% lấy đường cao độ mẫu sau làm mượt, 0% giữ cao độ bản thu nhưng vẫn căn thời gian. Dịch tông áp dụng cho giọng riêng, không đổi tông nền. Rung là biên độ hiệu ứng theo cent, 100 cent bằng một bán âm. Tạo và thêm lớp hát lưu một bản âm thanh mới trong kho của hồ sơ đang phối. Đổi người và tạo thêm tại cùng mốc để song ca hoặc chọn mốc khác để hát nối tiếp. Nếu chọn lại thông số hãy gỡ hoặc tắt lớp cũ trước khi tạo lại.
6. Chỉnh mức nhạc, từng lớp giọng và thời điểm vào, bấm Nghe phối rồi Xuất bản hát WAV. Bản phối là mono 16-bit, 44,1 hoặc 48 kHz. Tách bài mới sẽ thay bản phối hiện tại. Nên tạo dự án riêng từng bài. Gỡ lớp khỏi bản phối không xóa bản trong kho. Muốn xóa hoàn toàn cần kiểm tra cả kho của hồ sơ đang phối và các bản sao đã xuất.

### Phạm vi thực tế

Mô hình Hybrid Demucs trong TorchAudio tách gần đúng, có thể còn tiếng nền hoặc giọng bè. WORLD và thuật toán căn thời gian theo phổ dùng bản thu thật để hát theo giai điệu, không thay ca sĩ chỉ bằng vài giây nói khác lời. Tiếng rung, sai thanh, méo âm và lệch nhịp có thể xảy ra. Phần này tách biệt với Phân vai và Phòng mix. Tất cả xử lý bài hát trên máy chủ cục bộ. Tệp giọng và nhạc lưu trong trình duyệt chưa mã hóa.

Kiểm thử Linux CPU và Chromium với tín hiệu thử và giọng tổng hợp. Đã thử tách tệp 9 giây qua ranh giới khối, chỉnh 220 Hz lên khoảng 329,9 Hz, nhận dạng đoạn ngắn, tạo hai lớp ở hai hồ sơ dùng cùng dữ liệu thử, xuất 48 kHz và mở lại dự án. Chưa xác nhận chất lượng trên một bài dài, hai giọng người thật, Windows hay Android. Tệp Mau_giai_dieu_1.4.wav là ví dụ xử lý giai điệu bằng mã riêng với giọng tổng hợp và phần đệm thử, không phải bản thu gia đình. Không có nhạc hoặc trọng số trong bộ cài.

Mã hát trong singing.py. Sau khi cài thư viện, chạy python test_music.py. Khi máy chủ hoạt động, có thể dùng python test_song_ui.py cau-thu.wav trong môi trường có Playwright, Chromium và FFmpeg, với câu rõ tiếng dài 3–8 giây. Nguồn kỹ thuật https://docs.pytorch.org/audio/2.8.0/generated/torchaudio.pipelines.HDEMUCS_HIGH_MUSDB_PLUS.html và https://github.com/JeremyCCHsu/Python-Wrapper-for-World-Vocoder. Tuân thủ giấy phép của từng thư viện, mô hình và quyền sử dụng bài hát.

## Dùng ngay

**Windows** — Giải nén toàn bộ, bấm MoStudio.bat hoặc mở dist/index.html bằng Chrome hay Edge. Không cần cài Node hoặc Python cho phòng thu cơ bản. Tệp dist/index.html rời là cùng bản chạy. Dùng một đường dẫn, một trình duyệt và một cửa sổ làm việc để tránh ghi đè.

**Android không cài APK** — Tải tệp HTML rồi chọn mở bằng Chrome. Nếu trình quản lý tệp chỉ cho xem trước, hãy mở ứng dụng từ một địa chỉ HTTPS riêng do bạn kiểm soát hoặc dùng máy tính. Vuốt ngang thanh dưới để tìm các mục. Nếu micro không khả dụng, dùng ứng dụng Ghi âm của điện thoại rồi chọn Nhập âm thanh. Chỉ đọc được định dạng trình duyệt giải mã được. Có thể chuyển sang WAV trước khi nhập. Chưa thử trên điện thoại thật.

## Điểm mới và cách chuyển từ bản cũ

1. Trước khi đổi tệp hoặc chuyển sang AI.bat, ở bản cũ mở Giọng của tôi → Sao lưu cả nhà nếu có. Bản 1.0 và 1.1 cần Sao lưu ZIP từng người. Tệp gia đình chứa giọng, dự án và liên kết vai. ZIP chưa mã hóa, không gồm bản nháp. Giữ ở nơi riêng tư.
2. Ở bản mới, dùng Khôi phục cả nhà cho gói gia đình hoặc Khôi phục bản sao cho từng người. Hồ sơ nhập được thêm riêng, có thể phải chọn lại vai nếu nhập từng người. Đợi dòng ĐANG LƯU biến mất trước khi đóng.
3. Nút Phân vai ở đầu trang cho phép chọn nhiều giọng cùng đọc một dòng, chỉnh thời gian vào và âm lượng từng người. ZIP CapCut xuất mix.wav, loi.srt và voice-1.wav, voice-2.wav… cùng mốc thời gian với danh-sach.txt. Chỉ dùng bản tổng hoặc các giọng riêng, tránh phát trùng. Các track trong Phòng mix là một bản phối khác.
4. Trong Ghép câu nhập lời rồi Tách & ghép lại. Thu cụm sẽ đưa phần còn thiếu sang phòng thu. Khi lưu, các khối thiếu khớp lời được liên kết thành một khối. Trở lại Ghép câu để nghe. Chỉnh sửa có thể mất khi tách lại từ đầu.
5. Nếu dùng máy chủ, chọn một giọng thật rõ tiếng dài 3–8 giây trong cùng hồ sơ. Chọn Tạo bản nghe thử ở từng cụm, nghe lại, kiểm tra lời rồi bấm Lưu mẫu. Bỏ bản nháp nếu chưa ưng. Mẫu AI đã lưu mang nhãn AI · VieNeu và không được dùng làm tham chiếu. Giọng AI cũng có thể tạo nguyên câu. Mô hình đọc theo mẫu, không tự huấn luyện lại. Độ tự nhiên và giống giọng phụ thuộc bản thu.
6. Xuất dữ liệu giọng thật tạo WAV kèm metadata.csv phân cách bằng dấu | và review.json. Nhãn là nội dung do người dùng nhập. Kiểm tra từng bản, quyền sử dụng, tiếng nền và lời thực tế trước khi dùng cho huấn luyện. Bộ lọc dựa trên nhãn nguồn và điểm âm lượng, không phát hiện được tệp AI nhập từ ngoài.

## Thu thử trong 2 phút

1. Trong Thu âm, chọn Mẹ, bấm micro, xác nhận quyền dùng giọng và cấp quyền micro. Đọc, bấm ô vuông, nghe đoạn đã cắt. Chỉnh Từ và Đến nếu âm đầu hoặc âm cuối bị hụt. Bấm Lưu mẫu. Nghe mẫu chỉ phát bản đã lưu.
2. Thu tiếp yêu, các, con, rất, nhiều. Để có nhiều sắc thái, thu lại cùng chữ với nhãn cảm xúc khác. Chỉ đổi nội dung khi bản nháp đúng với nhãn mới.
3. Hoặc nhập “Mẹ yêu các con rất nhiều”, đọc từng chữ cách nhau nửa giây. Lưu rồi vào Kho âm thanh, chọn Tách theo khoảng nghỉ. Nghe và sửa tên từng đoạn trước khi lưu. Đoạn tách có liên kết ID với bản gốc. Cắt thủ công dùng mốc giây.
4. Mở Ghép câu, thử “Con yêu mẹ”. Bấm Tách & ghép lại. Ứng dụng ưu tiên cụm dài đã có. Để sửa từng chữ khi có bản thu nguyên câu, đổi tên mẫu nguyên câu trong kho trước khi ghép. Khối có dấu + cần thu thêm. Bấm từng khối chọn bản đọc, chỉnh tốc độ, cao độ, âm lượng và khoảng nghỉ. Nghe cả câu rồi xuất WAV hoặc SRT. Tách lại đặt lại thông số. Hoàn tác và làm lại chủ yếu dành cho chỉnh khối trong phiên hiện tại.
5. Giai điệu cho đặt một nốt đích trên mỗi khối có cao độ ước lượng. Nên dùng nguyên âm hoặc tiếng hát rõ nốt. Phòng mix nhận các mẫu từ kho hoặc nhạc nền. Solo ưu tiên các track solo, tắt phần ghép câu. WAV mono 16 bit, mặc định 48 kHz, có thể chọn 44,1 kHz trong Cài đặt.
6. Dự án lưu tự động trong IndexedDB, dùng chung kho của hồ sơ hiện tại. Giọng của tôi cho tạo hồ sơ và sao lưu ZIP. ZIP chứa bản gốc đã lưu, nhãn, thông số và dự án, không kèm bản nháp. Khôi phục tạo hồ sơ mới. Chỉ nhập ZIP tin cậy. JSON dự án không chứa âm thanh.

## Quyền riêng tư và giới hạn

Bản cơ bản lưu trong trình duyệt, chưa mã hóa hoặc khóa bằng mật khẩu. Không dùng máy dùng chung cho dữ liệu nhạy cảm. Xóa dữ liệu trang, đổi đường dẫn hay trình duyệt có thể làm mất quyền truy cập. Sao lưu trước khi nâng cấp và giữ tệp ZIP ở nơi an toàn. Xóa hồ sơ không xóa bản tải về. Không dùng giọng người khác khi chưa được đồng ý. Cần sự đồng ý của người giám hộ với giọng trẻ em.

Chỉ nên làm việc với tệp ngắn. Âm thanh giải mã trong RAM, dự án dài có thể chậm hoặc hết bộ nhớ. Bản gốc nhập từ video có thể chứa hình ảnh. Cắt lặng dùng ngưỡng biên độ. Điểm chất lượng theo ba tiêu chí trong Cài đặt. Sắc thái là nhãn chọn mẫu thật kèm điều chỉnh thông số theo gợi ý. Chỉnh mạnh có thể méo giọng hoặc sai thanh. Các khối có fade ở mép, chưa đồng bộ ngữ điệu liên khối. Thống kê cộng cả đoạn cắt, nhạc và bản trùng. Danh sách luyện là bộ khởi đầu. Nhập CSV đơn giản phân cách bằng dấu phẩy, chấm phẩy hoặc xuống dòng.

## Máy chủ thử nghiệm tùy chọn

Windows có Python 3.12 hoặc 3.11 và py launcher, chạy AI.bat. Lần đầu cần mạng để tải thư viện và tải mô hình khi gọi, có thể cần vài GB trống. Chỉ chạy tại http://127.0.0.1:8765 trên cùng máy. Dữ liệu tách riêng khỏi tệp HTML, chuyển qua ZIP. Đóng cửa sổ lệnh để dừng. Không mở máy chủ ra mạng ngoài. Không yêu cầu khóa API. Hai bộ xử lý dùng CPU. Chỉ báo sẵn sàng kiểm tra sự hiện diện thư viện, không xác nhận đã tải hay chạy được trọng số.

- Kho âm thanh → Tách từ AI dùng faster-whisper small, tiếng Việt, thời gian từ ước lượng. Kiểm tra lại mỗi từ. Chưa có forced alignment.
- Giọng AI → chọn mẫu giọng sạch 3–8 giây, nhập câu ngắn, tạo nháp rồi duyệt. VieNeu v3 Turbo ONNX dùng tham chiếu. Không huấn luyện. Tác vụ đưa bản âm thanh đã cắt đến máy chủ trên máy của bạn. Mô hình có thể cần mạng để lấy tài nguyên.
- Đã kiểm thử VieNeu v3 Turbo trên CPU Linux với giọng tham chiếu tổng hợp. Chưa thử trực tiếp Windows. Tham khảo https://github.com/SYSTRAN/faster-whisper (MIT) và https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo (Apache-2.0). Trọng số không đóng gói.

Chưa có phân tích đầy đủ âm vị, nhận diện người nói, ghép chuyển âm bằng AI, chuyển giọng hát khác lời từ mẫu nói ngắn, sáng tác hoàn chỉnh từ chữ hoặc MIDI, piano roll kéo thả, DAW nhiều hiệu ứng, trợ lý hội thoại, PWA, xuất MP3/FLAC/MIDI hay đồng bộ thiết bị.

## Mã nguồn và kiểm thử

- app.tsx quản lý React, ghi âm MediaRecorder, IndexedDB, giao diện, ghép câu, sao lưu.
- audio.ts xử lý PCM, phân tích, khoảng nghỉ, dịch cao độ, WAV. style.css và index.html tạo giao diện. vite.config.mjs gói một HTML.
- server.py và requirements.txt dành cho máy chủ AI tùy chọn. test.py kiểm tra Chromium với đầu vào micro ảo, không ghi âm người thật.
- Node.js 22.12+ hoặc 24, chạy npm ci rồi npm run dev hoặc npm run build. Thử tự động cần Python với playwright, python -m playwright install chromium, FFmpeg có flite trong PATH rồi npm test. Có thể đặt biến CHROME chỉ đến tệp Chromium.

Chạy python test_ai.py mau.wav sau khi bật máy chủ để kiểm thử tạo hai cụm. Dùng tệp tham chiếu có quyền sử dụng, rõ tiếng dài 3–8 giây. Không đặt máy chủ lên Internet. Đóng cửa sổ máy chủ sau khi sử dụng để giải phóng cả bộ nhớ đệm giọng tham chiếu.

Đã kiểm thử nhận dạng 13 từ của bản đọc thử qua /words trên CPU, sử dụng faster-whisper small. Mốc thời gian ước lượng, cần nghe lại khi cắt.

## Ghi chú kiểm thử 1.8

Đã kiểm tra 8 tệp đệm riêng, hai bản phối giữ nguyên dữ liệu vocal, lưu lại qua tải trang ở chiều rộng 390 px, ghi âm với micro ảo, xuất WAV, ghép QR và ngắt máy chủ. Khi chỉ đổi phong cách, ứng dụng tận dụng giọng đã tạo trong phiên. Nếu muốn kiểm tra kết nối máy tính, hãy thay nốt hoặc nhịp để buộc ứng dụng dựng giọng lại.

Động cơ AI được kiểm thử trên Linux CPU qua FastAPI. Bản Acoustic 32 giây xuất stereo PCM 16 bit 48 kHz. Giải mã theo từng khối 128 khung để giảm áp lực bộ nhớ. Tốc độ phụ thuộc cấu hình. Tránh chạy nhiều bộ tạo nhạc cùng lúc. Chưa có thước đo chất lượng tương đương Suno. Để giữ chính xác từng chữ, dùng Đọc lời thành bài hát, sửa các mốc và nghe từng tiếng.
