@echo off
title Mining Gate System - Production Loader
echo ===================================================
echo    STARTING MINING AUTO-SYSTEM (OFFICIAL)
echo ===================================================

:: [1] Check Network for Cloud WAHA
echo [1/4] Checking Cloud Connection...
ping -n 1 google.com >nul
if %errorlevel% neq 0 (
    echo [!] WARNING: No Internet detected. WhatsApp alerts will fail.
)

:: [2] Start AI Services in Background
echo [2/4] Initializing AI Engines (ANPR & Material)...
start /min "ANPR_Engine" cmd /k "call venv\Scripts\activate.bat && cd ai_services\anpr && uvicorn service:app --port 8001"
start /min "Material_Engine" cmd /k "call venv\Scripts\activate.bat && cd ai_services\material_detection && uvicorn material_service:app --port 8002"

:: [3] Start Backend
echo [3/5] Starting System Backend...
start /min "Backend_API" cmd /k "call venv\Scripts\activate.bat && cd backend && python -m uvicorn app.main:app --host 0.0.0.0 --port 8000"

:: [4] Start Ngrok
echo [4/5] Starting Ngrok Tunnel...
start /min "Ngrok_Tunnel" cmd /k "ngrok.exe http --url=cacoethic-indiscriminatingly-delaney.ngrok-free.dev 8000"

:: [5] Launch Frontend
echo [5/5] Opening User Dashboard...
start "Frontend Vite" cmd /k "cd frontend && npm run dev"
timeout /t 5
start http://localhost:5173

echo ===================================================
echo    SYSTEM IS LIVE. DO NOT CLOSE MINIMIZED WINDOWS.
echo ===================================================
pause
