#!/usr/bin/env bash
# 화면 코드(ES 모듈) 문법 검사. 사용: ./check_js.sh web/orig/js [폴더 …]
# 오류가 있으면 파일 이름과 내용을 적고 종료 코드 1. publish.sh(배포 전)와 check.sh(고친 뒤 확인)가 같이 쓴다.
# node --check는 .js 파일이면 같은 이름의 const를 두 번 선언해도 0으로 끝난다(12/26 node 26.5.0에서 확인). .mjs로 복사해야 모듈 규칙으로 본다.
command -v node >/dev/null || { echo "node가 없어 화면 코드 문법 검사를 건너뜀"; exit 0; }
TMP=$(mktemp -d) || exit 1
trap 'rm -r "$TMP"' EXIT
BAD=0
for D in "$@"; do
  for F in "$D"/*.js; do
    [ -f "$F" ] || continue
    M="$TMP/$(basename "$F" .js).mjs"
    cp "$F" "$M"
    if ! ERR=$(node --check "$M" 2>&1); then BAD=1; echo "문법 오류 $F"; echo "$ERR" | head -4; fi
  done
done
exit $BAD
