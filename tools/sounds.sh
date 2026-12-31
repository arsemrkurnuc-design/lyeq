#!/bin/sh
# Plaka sesleri. Kaynak: Kenney "Impact Sounds" (CC0). Kullanım: tools/sounds.sh "<ogg klasörü>"
# Her plaka: ağır metal vuruş + çeliğin uzun çınlaması (plaka küçüldükçe tizleşir) + çok kısa oda yankısı
I=$1
mk() { # çıktı, vuruş, vuruşun üst sınırı (Hz), tiz çınlama hızı, gövde çınlama hızı, seviye
  ffmpeg -v error -y -i "$I/impact_plate_$2.ogg" -i "$I/impact_metal_light_003.ogg" -i "$I/impact_bell_heavy_001.ogg" -i "$I/impact_bell_heavy_000.ogg" -filter_complex "
[0]aformat=channel_layouts=mono:sample_rates=44100,lowpass=f=$3,volume=0.8[a];
[1]aformat=channel_layouts=mono:sample_rates=44100,asetrate=44100*$4,aresample=44100,volume=0.6[b];
[2]aformat=channel_layouts=mono:sample_rates=44100,asetrate=44100*$5,aresample=44100,highpass=f=300,volume=0.55[c];
[3]aformat=channel_layouts=mono:sample_rates=44100,asetrate=44100*$5*2.76,aresample=44100,highpass=f=700,volume=0.4[d];
[a][b][c][d]amix=inputs=4:normalize=0:duration=longest,highpass=f=90,aecho=1:0.9:23|41|67:0.16|0.11|0.07,atrim=0:1.2,afade=t=out:st=0.5:d=0.7,volume=$6,alimiter=limit=0.8:level=0:attack=1:release=60" -ac 1 -ar 44100 -b:a 112k "src/sounds/$1.mp3"
}
mk plate1 heavy_004 4500 0.72 1.6 1.0
mk plate2 medium_003 7000 0.95 2.0 0.95
mk plate3 light_004 12000 1.25 2.6 0.9
