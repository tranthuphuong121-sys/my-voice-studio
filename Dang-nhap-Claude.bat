@echo off
chcp 65001 >nul
title Dang nhap Claude cho My Voice Studio
echo ============================================================
echo  DANG NHAP CLAUDE (KHONG CAN API KEY)
echo  1. Trinh duyet se mo trang dang nhap Claude
echo  2. Dang nhap tai khoan Claude cua ban va bam Authorize
echo  3. Quay lai cua so nay khi bao thanh cong
echo ============================================================
echo.
call claude.cmd auth login
pause
