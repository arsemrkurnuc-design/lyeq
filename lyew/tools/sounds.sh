#!/bin/sh
# Elmanın kesilmesi. Kaynak: Kenney "RPG Audio" (CC0). Kullanım: tools/sounds.sh "<ogg klasörü>"
cd "$(dirname "$0")/.."; I=$1
ffmpeg -v error -y -i "$I/knife_slice.ogg" -i "$I/chop.ogg" -filter_complex "
[0]aformat=channel_layouts=mono:sample_rates=44100,volume=1.4[a];
[1]aformat=channel_layouts=mono:sample_rates=44100,asetrate=44100*1.3,aresample=44100,adelay=170,volume=0.7[b];
[a][b]amix=inputs=2:normalize=0:duration=longest,highpass=f=120,aecho=1:0.9:23|47:0.12|0.07,atrim=0:0.8,afade=t=out:st=0.45:d=0.35,alimiter=limit=0.75:level=0:attack=1:release=60" -ac 1 -ar 44100 -b:a 112k src/sounds/slice.mp3
