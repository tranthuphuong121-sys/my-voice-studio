@echo off
chcp 65001 >nul
title Dang nhap ChatGPT (Codex) cho My Voice Studio
echo ============================================================
echo  DANG NHAP CHATGPT (KHONG CAN API KEY)
echo  1. Trinh duyet se mo trang dang nhap ChatGPT
echo  2. Dang nhap tai khoan ChatGPT cua ban va bam Cho phep
echo  3. Quay lai cua so nay khi bao thanh cong
echo ============================================================
echo.
codex.exe login
echo.
codex.exe login status
pause
