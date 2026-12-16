@echo off
rem Trae los ultimos cambios de GitHub (si hay git) y abre la app en Edge.
cd /d "%~dp0"
where git >nul 2>nul && git pull --ff-only --quiet
start "" msedge --app="file:///%~dp0index.html"
