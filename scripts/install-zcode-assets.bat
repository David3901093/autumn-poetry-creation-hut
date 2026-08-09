@echo off
REM install-zcode-assets.bat
REM Windows 包装器：调用 Node.js 跑真正的安装逻辑。
REM 用法：
REM   scripts\install-zcode-assets.bat          REM 安装/更新
REM   scripts\install-zcode-assets.bat --check  REM 只检查不写入
setlocal

set "SCRIPT_DIR=%~dp0"
set "REPO_ROOT=%SCRIPT_DIR%.."
set "TARGET=%REPO_ROOT%\scripts\install-zcode-assets.mjs"

where node >nul 2>nul
if errorlevel 1 (
  echo X 未找到 node。请先安装 Node.js（建议 18+）。
  exit /b 1
)

node "%TARGET%" %*
exit /b %errorlevel%
