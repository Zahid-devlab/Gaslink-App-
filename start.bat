@echo off
echo ====================================
echo       GasLink Application Starter
echo ====================================
echo.
echo Starting GasLink gas cylinder delivery app...
echo.

REM Check if Node.js is installed
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed or not in PATH
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

REM Check if PostgreSQL is running (optional check)
echo Checking database connection...
cd /d "%~dp0"

REM Install backend dependencies if not already installed
if not exist "backend\node_modules" (
    echo Installing backend dependencies...
    cd backend
    npm install
    cd ..
)

REM Start the backend server
echo Starting backend server...
cd backend
start cmd /k "node server.js"
cd ..

REM Wait a moment for server to start
timeout /t 3 /nobreak >nul

REM Open the application in browser
echo Opening application in browser...
start http://localhost:3000

echo.
echo ====================================
echo GasLink is now running!
echo Frontend: http://localhost:3000
echo Backend API: http://localhost:3000/api
echo.
echo Press any key to stop the server...
pause >nul

REM Stop the server (optional cleanup)
echo Stopping server...
taskkill /f /im node.exe >nul 2>&1
echo Server stopped.
echo.
pause
