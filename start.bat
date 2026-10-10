@echo off
setlocal
title Wealth Manager v2.0 - Local Dev Server

echo ========================================================
echo  [WINDOWS CHECK] Validating Dependencies and Modules
echo ========================================================

:: 1. Verify Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not found in PATH.
    echo Please install Node.js from https://nodejs.org
    pause
    exit /b 1
)
echo [OK] Node.js is installed.

:: 2. Verify Python
where py >nul 2>nul
if %errorlevel% equ 0 (
    echo [OK] Python launcher py detected.
) else (
    where python >nul 2>nul
    if %errorlevel% equ 0 (
        echo [OK] Python detected.
    ) else (
        echo [INFO] Python not in PATH. Node will run standalone.
    )
)

:: 3. Auto-install Express if missing
if not exist "node_modules\express" (
    echo [AUTO-FIX] Missing Express dependency. Installing...
    call npm install express
    echo [SUCCESS] Dependencies installed.
) else (
    echo [OK] Dependencies: express verified.
)

echo ========================================================
echo  Starting Wealth Manager on http://localhost:3000
echo ========================================================
echo.
call node server.mjs
pause