@echo off
setlocal
title Vitae AI
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo O Node.js ainda nao esta instalado.
  echo Baixe a versao LTS em: https://nodejs.org/
  echo.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Preparando o Vitae AI pela primeira vez...
  call npm.cmd install
  if errorlevel 1 (
    echo.
    echo Nao foi possivel instalar os componentes.
    pause
    exit /b 1
  )
)

echo.
echo Vitae AI iniciando em http://localhost:3000
echo Para encerrar, feche esta janela ou pressione Ctrl+C.
echo.
start "Vitae AI" cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:3000"
call npm.cmd run dev
