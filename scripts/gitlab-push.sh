#!/usr/bin/env bash
# Create GitLab repo and push. Run: GITLAB_TOKEN=your_token ./scripts/gitlab-push.sh
# Or create repo manually at https://gitlab02.decision-science.agency/projects/new then run:
#   git remote add origin https://gitlab02.decision-science.agency/raphael.moreno/cv-generator.git
#   git push -u origin main

set -e
GITLAB_URL="https://gitlab02.decision-science.agency"
REPO_PATH="raphael.moreno/cv-generator"
REPO_NAME="cv-generator"

if [ -z "$GITLAB_TOKEN" ]; then
  echo "Set GITLAB_TOKEN: export GITLAB_TOKEN=your_personal_access_token"
  exit 1
fi

echo "Creating project on GitLab..."
RESP=$(curl -s -w "\n%{http_code}" -X POST "$GITLAB_URL/api/v4/projects" \
  -H "PRIVATE-TOKEN: $GITLAB_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"$REPO_NAME\",\"path\":\"$REPO_NAME\",\"visibility\":\"private\"}")

HTTP_CODE=$(echo "$RESP" | tail -1)
BODY=$(echo "$RESP" | sed '$d')

if [ "$HTTP_CODE" != "201" ]; then
  echo "Failed to create project (HTTP $HTTP_CODE): $BODY"
  exit 1
fi

# Get repo path from response (path_with_namespace or full path)
REPO_PATH=$(echo "$BODY" | grep -o '"path_with_namespace":"[^"]*"' | cut -d'"' -f4)
if [ -z "$REPO_PATH" ]; then
  REPO_PATH="$REPO_NAME"
fi

echo "Project created at $REPO_PATH. Adding remote and pushing..."
git remote remove origin 2>/dev/null || true
git remote add origin "$GITLAB_URL/$REPO_PATH.git"
git push -u origin main
echo "Done."
