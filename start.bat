@echo off
start "PathPilot Backend" /D "%~dp0Backend" cmd /k npm run dev
start "PathPilot Frontend" /D "%~dp0Frontend" cmd /k npm run dev
