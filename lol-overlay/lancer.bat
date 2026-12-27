@echo off
cd /d "%~dp0"
if not exist .venv\ok (
  py -3 -m venv .venv || goto erreur
  .venv\Scripts\python -m pip install -r requirements.txt || goto erreur
  echo ok> .venv\ok
)
.venv\Scripts\python main.py %*
if errorlevel 1 goto erreur
exit /b 0
:erreur
echo.
echo Echec. Verifie que Python 3.11 ou plus est installe : https://www.python.org/downloads/
pause
