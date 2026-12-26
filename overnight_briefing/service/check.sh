#!/usr/bin/env bash
# 화면을 고친 뒤 한 번에 확인: 로컬 서버 다시 띄우기 → 화면 점검(smoke) → 주요 화면 캡처(눈으로 볼 것).
# 원래 버전(smoke_orig·smoke_clock)은 오류 0이어야 한다. 수연 버전(smoke_front)은 예상이 없는 12/11 화면에서 오류 6이 나오는 상태로 두기로 했다(12/26).
# 사용: ./check.sh [캡처 폴더] [날짜 YYYYMMDD]     끝나면 캡처 폴더의 png를 열어 본다. 배포는 ./publish.sh
cd "$(dirname "$0")"
OB=$(cd .. && pwd)
if [ -f "$OB/local.conf" ]; then set -a; . "$OB/local.conf"; set +a; fi   # 컴퓨터마다 다른 경로(DATA_ROOT 등). git에 올리지 않음
PY=${PY_APP:-$(dirname "$OB")/.venv/bin/python}; [ -x "$PY" ] || PY=python3
OUT=${1:-/tmp/ob_shots}; T=${2:-20261116}
kill $(lsof -ti tcp:8520) 2>/dev/null; sleep 1
nohup "$PY" -m uvicorn api.index:app --host 127.0.0.1 --port 8520 > /tmp/ob_uvicorn.log 2>&1 &
for i in {1..40}; do curl -s -o /dev/null http://127.0.0.1:8520/api/meta && break; sleep 2; done
./check_js.sh web/orig/js web/js && echo "화면 코드 문법 이상 없음"
# 화면 시험 셋은 서로 독립이라 동시에 돌린다. 전체 출력은 $OUT/smoke_*.txt. 위에서 띄운 서버까지 기다리지 않게 시험 번호만 wait 한다
mkdir -p "$OUT"; PIDS=()
for S in orig clock front; do "$PY" tests/smoke_$S.py > "$OUT/smoke_$S.txt" 2>&1 & PIDS+=($!); done
wait "${PIDS[@]}"
for S in orig clock front; do echo "smoke_$S: $(grep -v WARNING "$OUT/smoke_$S.txt" | grep -E ' ok / |"bad"' | tail -1)"; done
"$PY" tests/shots.py http://127.0.0.1:8520 "$OUT" "$T" 2>&1 | tail -1
