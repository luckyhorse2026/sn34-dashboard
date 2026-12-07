#!/usr/bin/env bash
# Refresh the dashboard data (chain + public API). Run it on a timer; PYTHON_BT is a Python with the bittensor SDK.
set -uo pipefail
cd "$(dirname "$0")"
mkdir -p raw
exec 9>"${TMPDIR:-/tmp}/sn34-dashboard-refresh.lock"
flock -n 9 || { echo "previous refresh still running"; exit 0; }
timeout 150 "${PYTHON_BT:-python3}" -I scripts/chain.py raw/chain.json 2>&1 | grep -vi warning || echo "chain read failed; keeping the last chain snapshot"
timeout 150 python3 -I scripts/build_data.py
