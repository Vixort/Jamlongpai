#!/bin/sh
# Re-runs the route check and screenshots the map: sh shot.sh
cd "$(dirname "$0")" && PYTHONIOENCODING=utf-8 python route.py > out.txt 2>&1; grep -E '"(total|finish|closest_legs_m|steepest_grade_pct)"|Error| m road' out.txt
H=$(grep -o 'height="[0-9]*"' route.svg | head -1 | tr -dc 0-9)
"/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --disable-gpu --hide-scrollbars --window-size=1200,$H --screenshot="$(cygpath -w "$PWD")\route.png" "file:///$(cygpath -m "$PWD")/route.svg" 2>/dev/null
