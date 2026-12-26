#!/usr/bin/env bash
# 데모 배포판 갱신: 최신 자료(DATA_ROOT + 밤사이 프롬프트 brief)로 스냅샷을 만들고 Vercel 운영 배포(https://4digit-demo.vercel.app).
# model/run_day.sh가 PUBLISH=1일 때 단계마다 부른다. 손으로 돌려도 된다. Vercel CLI 로그인이 필요하다.
# 종료 코드(12/26): 0 배포 완료 · 3 화면 자료 만들기 실패 · 4 화면 코드 문법 오류 · 5 Vercel 배포 실패 · 6 다른 배포가 끝나지 않음
# 3·4·6이면 올리지 않는다. 배포판에는 마지막으로 성공한 화면이 남는다.
export PATH=/opt/homebrew/bin:/usr/bin:/bin:$PATH
cd "$(dirname "$0")"
OB=$(cd .. && pwd)
if [ -f "$OB/local.conf" ]; then set -a; . "$OB/local.conf"; set +a; fi   # 컴퓨터마다 다른 경로(DATA_ROOT 등). git에 올리지 않음
PY=${PY_APP:-$(dirname "$OB")/.venv/bin/python}; [ -x "$PY" ] || PY=python3
echo "--- 데모 배포 $(date +%H:%M:%S)"
# 12/26: 두 배포가 겹치면 build_snapshot.py가 같은 임시 폴더(data.part)를 함께 쓴다. 먼저 시작한 배포를 5분까지 기다린다.
# 15분 넘은 잠금은 중간에 꺼진 배포가 남긴 것이라 치운다.
LOCK=.publish.lock; OWN=0
for i in $(seq 1 "${PUBLISH_WAIT_TRIES:-60}"); do
  if mkdir "$LOCK" 2>/dev/null; then OWN=1; trap 'rmdir "$LOCK" 2>/dev/null' EXIT; break; fi
  [ -n "$(find "$LOCK" -maxdepth 0 -mmin +15 2>/dev/null)" ] && rmdir "$LOCK" 2>/dev/null && continue
  [ "$i" = 1 ] && echo "다른 배포가 도는 중 → 끝나기를 기다림"
  sleep 5
done
[ "$OWN" = 1 ] || { echo "배포 안 함: 다른 배포가 끝나지 않음"; exit 6; }
"$PY" -c "from core import extras as X; print(X.fetch_us_market())" 2>&1 | tail -1   # 11/19 홈 v2 미국 시장 칩(실패해도 계속)
# 12/26: 전에는 파이프 뒤 tail의 종료 코드만 남아서, 화면 자료를 못 만들어도 이전 자료를 올리고 '배포 완료'로 적었다(11/26~12/25 실패 11번 중 4번).
SNAP=$("$PY" build_snapshot.py --days 10 2>&1); RC=$?
echo "$SNAP" | grep -v WARNING | tail -1
if [ $RC -ne 0 ]; then echo "배포 안 함: 화면 자료 만들기 실패(종료 코드 $RC)"; echo "$SNAP" | tail -5; exit 3; fi
./check_js.sh web/orig/js || { echo "배포 안 함: 화면 코드 문법 오류"; exit 4; }
# 11/18 추가: CLI 접근 토큰은 8시간짜리라, 만료 직후 자동 실행이 'Not authorized'로 실패한 적이 있다(11/18 05:10).
# 실패하면 vercel whoami로 토큰을 새로 받고 20초 뒤 한 번만 다시 올린다. 성공 경로는 그대로.
if OUT=$(vercel deploy --prod --yes </dev/null 2>&1); then
  echo "배포 완료 $(date +%H:%M:%S) https://4digit-demo.vercel.app"
else
  echo "배포 실패(종료 코드 $?) → 토큰 새로 받고 한 번 더"; echo "$OUT" | tail -2
  vercel whoami </dev/null >/dev/null 2>&1; sleep "${PUBLISH_RETRY_SEC:-20}"
  if OUT=$(vercel deploy --prod --yes </dev/null 2>&1); then
    echo "배포 완료(다시 시도) $(date +%H:%M:%S) https://4digit-demo.vercel.app"
  else
    echo "배포 실패(종료 코드 $?): vercel 로그인·네트워크 확인"; echo "$OUT" | tail -5
    exit 5
  fi
fi
