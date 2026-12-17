@echo off
setlocal
set LOTOS_DEMO=1
cd /d "%~dp0"
.venv\Scripts\python.exe manage.py migrate || exit /b 1
.venv\Scripts\python.exe manage.py seed || exit /b 1
.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8082 --noreload
