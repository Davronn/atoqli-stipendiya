@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22 LTS kerak: https://nodejs.org/
  pause
  exit /b 1
)
call npm install
if errorlevel 1 goto failed
call npx --yes netlify-cli login
if errorlevel 1 goto failed
echo.
echo Avval README_UZ.md dagi ADMIN_PASSWORD sozlamasini kiriting.
echo Birinchi safar yangi Netlify sayt yaratish taklif qilinadi.
call npx --yes netlify-cli deploy --build --prod
if errorlevel 1 goto failed
pause
exit /b 0
:failed
echo Deploy tugamadi. Yuqoridagi xabarni tekshiring.
pause
