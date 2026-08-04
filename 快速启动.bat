@echo off
chcp 65001 >nul 2>&1
title Autumn Poetry Creation Hut

set DEFAULT_PORT=999
set P=%~1
if not defined P set P=%DEFAULT_PORT%

echo.
echo  ==================================================
echo    Autumn Poetry Creation Hut - Quick Start
echo  ==================================================
echo.
echo  Port: %P%
echo.
echo  URL: http://localhost:%P%/autumn/
echo.
echo  Press Ctrl+C or close window to stop.
echo  ==================================================
echo.

call npm install
call npx vite --port %P%
