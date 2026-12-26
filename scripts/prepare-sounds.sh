#!/usr/bin/env bash
# Turns raw WAV clips into the game's small OGG files.
#   scripts/prepare-sounds.sh <folder of wavs>
# Loops get their last two seconds blended over their first two, so the join cannot be heard.
set -euo pipefail
from=$1
to="$(cd "$(dirname "$0")/.." && pwd)/public/sounds"
mkdir -p "$to"
# room-wind is the blizzard heard through walls (low-passed at 420 Hz), and chirp-curious is the
# start of chirp-happy played lower; both were cut before this step.
# sky-break is a swell of the blizzard over the low rumble of ice-rise.
# Loudness each kind of clip is brought to, so the mix in src/sound/mix.ts means something.
one_off() { ffmpeg -v error -y -i "$from/$1.wav" -af "silenceremove=start_periods=1:start_threshold=-55dB,loudnorm=I=$2:TP=-2:LRA=11" -ar 48000 -c:a libopus -b:a 112k "$to/$1.ogg"; }
loop() {
  local length fade=2 body
  length=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$from/$1.wav")
  # Short loops can spare only a little.
  fade=$(awk -v l="$length" 'BEGIN { print (l < 8) ? 0.5 : 2 }')
  body=$(awk -v l="$length" -v f="$fade" 'BEGIN { print l - f }')
  ffmpeg -v error -y -i "$from/$1.wav" -filter_complex \
    "[0]asplit=3[a][b][c];[a]atrim=$body:$length,asetpts=PTS-STARTPTS[tail];[b]atrim=0:$fade,asetpts=PTS-STARTPTS[head];[c]atrim=$fade:$body,asetpts=PTS-STARTPTS[middle];[tail][head]acrossfade=d=$fade:c1=qsin:c2=qsin[join];[join][middle]concat=n=2:v=0:a=1,volume=$2,alimiter=limit=0.8:level=false[out]" \
    -map "[out]" -ar 48000 -ac 2 -c:a libopus -b:a "$3" "$to/$1.ogg"
}
gain_to() { # decibels that bring a clip to a loudness, without squashing it
  ffmpeg -hide_banner -i "$from/$1.wav" -af ebur128 -f null - 2>&1 | awk -v want="$2" '/Integrated loudness/ { found = 1 } found && /I:/ { gain = want - $2; if (gain > 24) gain = 24; print gain "dB"; exit }'
}
for name in "${@:2}"; do
  case $name in
    music-winter) loop "$name" "$(gain_to "$name" -20)" 128k ;;
    room-wind | blizzard | gust | rub) loop "$name" "$(gain_to "$name" -21)" 96k ;;
    music-awake) one_off "$name" -19 ;;
    *) one_off "$name" -18 ;;
  esac &
done
wait
