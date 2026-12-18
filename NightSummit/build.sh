#!/bin/sh
# Builds the showcase with nsc, NightSummit's compiler: the one on the PATH, or NSC=/path/to/nsc ./build.sh.
#     ./build.sh          the showcase, optimized, as ./showcase
#     ./build.sh test     every module's tests (they read ../Showcase/Assets)
set -e
cd "$(dirname "$0")"
NSC="${NSC:-nsc}"
if [ "$1" = "test" ]; then
    for m in math content animation scene materials gltf ltc environment gi ocean renderer; do
        echo "flame::$m"
        "$NSC" test "flame/$m.ns" -I . -O | tail -1
    done
    for m in lettering people seoul; do
        echo "scenes::$m"
        "$NSC" test "scenes/$m.ns" -I . -O | tail -1
    done
else
    "$NSC" showcase.ns -I . -O -o showcase
    echo "built ./showcase"
fi
