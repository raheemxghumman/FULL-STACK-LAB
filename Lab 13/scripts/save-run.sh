#!/bin/sh
# Saves the latest pipeline run for the demo page (shown when GitHub's API cannot be reached). Needs the gh CLI.
set -e
cd "$(dirname "$0")/.."
repo=repos/raheemxghumman/FULL-STACK-LAB/actions
runs=$(gh api "$repo/workflows/lab-13-ci-cd.yml/runs?branch=main&per_page=6" --jq '[.workflow_runs[]|{id,run_number,html_url,head_sha,created_at,status,conclusion,display_title}]')
id=$(gh api "$repo/workflows/lab-13-ci-cd.yml/runs?branch=main&per_page=1" --jq '.workflow_runs[0].id')
jobs=$(gh api "$repo/runs/$id/jobs" --jq '[.jobs[]|{name,status,conclusion,started_at,completed_at,steps:[.steps[]|{name,status,conclusion}]}]')
printf '{"runs":%s,"jobs":%s}\n' "$runs" "$jobs" > docs/saved-run.json
