#!/bin/sh
# Kulenin kat kat oturması, sonra eğilmesi. Kaynak: Kenney "Impact Sounds" ve "RPG Audio" (CC0).
# Kullanım: tools/sounds.sh "<impact klasörü>" "<rpg klasörü>"
I=$1; R=$2; cd "$(dirname "$0")/.."
A="aformat=channel_layouts=mono:sample_rates=44100"
ffmpeg -v error -y -i "$I/impact_generic_light_000.ogg" -i "$I/impact_generic_light_001.ogg" -i "$I/impact_generic_light_002.ogg" -i "$I/impact_generic_light_003.ogg" -i "$I/impact_generic_light_004.ogg" -i "$I/impact_generic_light_000.ogg" -i "$I/impact_soft_heavy_001.ogg" -i "$R/creak_1.ogg" -i "$I/impact_soft_heavy_003.ogg" -i "$I/impact_mining_003.ogg" -filter_complex "
[0]$A,asetrate=30000,aresample=44100,volume=0.9[a];[1]$A,asetrate=32500,aresample=44100,adelay=115,volume=0.75[b];[2]$A,asetrate=35000,aresample=44100,adelay=230,volume=0.72[c];
[3]$A,asetrate=37500,aresample=44100,adelay=345,volume=0.7[d];[4]$A,asetrate=40500,aresample=44100,adelay=460,volume=0.68[e];[5]$A,asetrate=47000,aresample=44100,adelay=575,volume=0.62[f];
[6]$A,volume=0.5[g];[7]$A,asetrate=38000,aresample=44100,atrim=0:0.5,afade=t=out:st=0.38:d=0.12,adelay=560,volume=1.8[h];[8]$A,adelay=1130,volume=0.6[i];[9]$A,asetrate=36000,aresample=44100,adelay=1135,volume=0.22[j];
[a][b][c][d][e][f][g][h][i][j]amix=inputs=10:normalize=0:duration=longest,highpass=f=50,aecho=1:0.85:31|59:0.1|0.06,atrim=0:1.9,afade=t=out:st=1.5:d=0.4,alimiter=limit=0.75:level=0:attack=1:release=60" -ac 1 -ar 44100 -b:a 112k src/sounds/tower.mp3
