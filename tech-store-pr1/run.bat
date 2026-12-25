@echo off
chcp 65001 >nul
setlocal EnableExtensions

cd /d "%~dp0"

set "HOST=127.0.0.1"
set "PORT=8000"

if exist ".env" (
    for /f "usebackq tokens=1,* delims==" %%A in (".env") do (
        set "LINE=%%A"
        if not "!LINE:~0,1!"=="#" if not "%%A"=="" (
            set "%%A=%%B"
        )
    )
)

set "PYTHON_EXE="
if exist ".venv\Scripts\python.exe" set "PYTHON_EXE=.venv\Scripts\python.exe"
if not defined PYTHON_EXE if exist "venv\Scripts\python.exe" set "PYTHON_EXE=venv\Scripts\python.exe"
if not defined PYTHON_EXE (
    where python >nul 2>nul && set "PYTHON_EXE=python"
)
if not defined PYTHON_EXE (
    where py >nul 2>nul && set "PYTHON_EXE=py"
)

if not defined PYTHON_EXE (
    echo [ERROR] Python не найден. Установите Python 3.11+ или создайте .venv.
    pause
    exit /b 1
)

if not exist "backend\main.py" (
    echo [ERROR] Не найден backend\main.py. Убедитесь, что run.bat лежит в корне проекта.
    pause
    exit /b 1
)

echo ========================================================
echo   LddStore - запуск FastAPI сервера
echo   Python : %PYTHON_EXE%
echo   URL    : http://%HOST%:%PORT%
echo   Docs   : http://%HOST%:%PORT%/docs
echo ========================================================
echo.
echo Для остановки сервера нажмите Ctrl+C.
echo.

if "%PYTHON_EXE%"=="py" (
    py -m uvicorn backend.main:app --reload --host %HOST% --port %PORT%
) else (
    "%PYTHON_EXE%" -m uvicorn backend.main:app --reload --host %HOST% --port %PORT%
)

if errorlevel 1 (
    echo.
    echo [ERROR] Сервер завершился с ошибкой. Проверьте установленные зависимости:
    echo         pip install -r backend\requirements.txt
    pause
)

endlocal