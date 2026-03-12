#!/bin/bash
set -e

if [ -f .env ]; then
  export $(grep -v '^#' .env | grep -v '^$' | xargs)
fi

PORT="${PORT:-5678}"
API_PORT=$((PORT + 1))
EXTRACTION_PORT="${EXTRACTION_PORT:-9000}"
export EXTRACTION_SERVICE_URL="${EXTRACTION_SERVICE_URL:-http://localhost:$EXTRACTION_PORT}"

echo ""
echo "🔧 CV Generator - Starting up..."
echo "================================="

echo "⚡ Freeing ports $PORT, $API_PORT, and $EXTRACTION_PORT..."
lsof -ti:$PORT | xargs kill -9 2>/dev/null && echo "   ✅ Killed process on port $PORT" || echo "   ✅ Port $PORT is free"
lsof -ti:$API_PORT | xargs kill -9 2>/dev/null && echo "   ✅ Killed process on port $API_PORT" || echo "   ✅ Port $API_PORT is free"
lsof -ti:$EXTRACTION_PORT | xargs kill -9 2>/dev/null && echo "   ✅ Killed process on port $EXTRACTION_PORT" || echo "   ✅ Port $EXTRACTION_PORT is free"
sleep 1

echo "🧹 Killing zombie LibreOffice processes..."
pkill -9 -f soffice 2>/dev/null && echo "   ✅ Killed leftover soffice processes" || echo "   ✅ No soffice processes found"

echo "📦 Checking node_modules..."
if [ ! -d "node_modules" ]; then
  echo "   📥 Installing dependencies..."
  npm install
fi
echo "   ✅ Dependencies ready"

echo "🐍 Checking extraction-service Python venv..."
if [ ! -d "extraction-service/venv" ]; then
  echo "   📥 Creating extraction-service venv..."
  cd extraction-service
  python3 -m venv venv
  source venv/bin/activate
  pip install -r requirements.txt
  cd ..
else
  cd extraction-service
  source venv/bin/activate
  cd ..
fi
echo "   ✅ Extraction service venv ready"

echo "📄 Starting extraction microservice on port $EXTRACTION_PORT..."
cd extraction-service
source venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port "$EXTRACTION_PORT" &
EXTRACTION_PID=$!
cd ..
sleep 1

if kill -0 $EXTRACTION_PID 2>/dev/null; then
  echo "   ✅ Extraction service running (PID: $EXTRACTION_PID)"
else
  echo "   ❌ Extraction service failed to start"
  exit 1
fi

echo "🖥️  Starting API server on port $API_PORT..."
node server/index.js &
API_PID=$!
sleep 1

if kill -0 $API_PID 2>/dev/null; then
  echo "   ✅ API server running (PID: $API_PID)"
else
  echo "   ❌ API server failed to start"
  exit 1
fi

echo "🌐 Starting Vite dev server on port $PORT..."
npx vite --port $PORT &
VITE_PID=$!
sleep 2

if kill -0 $VITE_PID 2>/dev/null; then
  echo "   ✅ Vite dev server running (PID: $VITE_PID)"
else
  echo "   ❌ Vite dev server failed to start"
  kill $API_PID 2>/dev/null
  exit 1
fi

echo ""
echo "================================="
echo "🟢 All services running"
echo "   Frontend:  http://localhost:$PORT"
echo "   API:       http://localhost:$API_PORT"
echo "   Extraction: http://localhost:$EXTRACTION_PORT"
echo ""
echo "Press Ctrl+C to stop all services"
echo ""

trap "echo ''; echo '🛑 Shutting down...'; kill $API_PID $VITE_PID $EXTRACTION_PID 2>/dev/null; echo '   ✅ All services stopped'; exit 0" INT TERM

wait
