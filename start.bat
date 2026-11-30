@echo off
setlocal
pushd "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Install Node.js and add it to PATH before starting PathPilot.
  popd
  exit /b 1
)
node -e "Promise.all([fetch('http://127.0.0.1:5176',{signal:AbortSignal.timeout(8000)}).then(r=>r.ok,()=>false),fetch('http://127.0.0.1:5031/health',{signal:AbortSignal.timeout(8000)}).then(async r=>r.ok&&(await r.json()).status==='ready').catch(()=>false)]).then(([web,api])=>process.exit(web&&api?0:web||api?2:1))"
if errorlevel 2 (
  echo A preview service is already running. Check the canonical frontend and API before starting another instance.
  popd
  exit /b 2
)
if not errorlevel 1 (
  echo PathPilot is already running at http://127.0.0.1:5176 with its existing backend configuration.
  popd
  exit /b 0
)
if not exist "Backend\.env" (
  echo Configure Backend\.env using Backend\.env.example before starting PathPilot.
  popd
  exit /b 1
)
start "PathPilot Backend" /D "%CD%\Backend" cmd /k npm run dev
start "PathPilot Frontend" /D "%CD%\Frontend" cmd /k npm run dev
popd
exit /b 0
