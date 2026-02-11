#!/bin/bash

PORT="${PORT:-5678}"

echo "🔧 CV Generator - Starting up..."

echo "⚡ Freeing port $PORT..."
lsof -ti:$PORT | xargs kill -9 2>/dev/null
sleep 0.5

if lsof -ti:$PORT > /dev/null 2>&1; then
  echo "❌ Failed to free port $PORT"
  exit 1
fi
echo "✅ Port $PORT is free"

echo "📦 Checking node_modules..."
if [ ! -d "node_modules" ]; then
  echo "📥 Installing dependencies..."
  npm install
fi
echo "✅ Dependencies ready"

echo "🐍 Checking Python venv..."
if [ ! -d "venv" ]; then
  echo "📥 Creating virtual environment..."
  python3 -m venv venv
  source venv/bin/activate
  pip install -r requirements.txt
else
  source venv/bin/activate
fi
echo "✅ Python venv active"

echo "🚀 Starting Vite dev server on port $PORT..."
npx vite --port $PORT
