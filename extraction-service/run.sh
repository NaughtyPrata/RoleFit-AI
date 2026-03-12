#!/bin/bash
# Run extraction microservice
# Usage: ./run.sh  or  PORT=9000 ./run.sh

set -e
cd "$(dirname "$0")"

if [ ! -d "venv" ]; then
  echo "Creating venv..."
  python3 -m venv venv
  source venv/bin/activate
  pip install -r requirements.txt
else
  source venv/bin/activate
fi

PORT="${PORT:-9000}"
echo "Starting extraction service on port $PORT..."
uvicorn app.main:app --host 0.0.0.0 --port "$PORT"
