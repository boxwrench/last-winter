# The narrator's script

Sixteen short recordings. Save each under the name shown, as mp3, ogg, wav or m4a, in `src/story/voice/`: for example `01-arrive.mp3`.
The game finds them by itself. Any that are missing stay as captions only, so you can add them a few at a time.

## The voice

An old storyteller by a fire, with a Finnish accent: unhurried, dry, kind underneath. Speaks to one child, not to a hall.
Leave small silences. Record it dry, with no music, echo or wind; the game adds those and turns the music down underneath.

If the generator takes a description: *"An elderly storyteller with a soft Finnish accent. Slow, low and warm, close to the microphone, with long pauses. Tender and a little wry. Never theatrical."*

## The lines

Lines ending in `-help` are heard only if someone has been stuck for a while.

| File name | Words | How to say it |
|---|---|---|
| `01-arrive` | Fimbulvetur. The winter that would not end. | Slow. The first word stands alone, like a door closing. |
| `02-glimmer` | On Geirfuglasker, something is caught in the ice. Rub it free. | Hushed. You have just noticed it. |
| `02-glimmer-help` | The ice is thin here. Use your hand. Be gentle. | Close and kind, to a child beside you. |
| `03-waking` | Geiri. The last geirfugl. Small, brave, never ready. | A smile on the name. |
| `04-trust` | Hold a hand still, close by. Let it come to you. | Almost a whisper. |
| `05-gap` | Listen. The sea is calling it home. But the mountain has cracked in two. | "Listen" and a pause. Then graver. |
| `05-gap-help` | Pinch the snow, and lift. Fill the crack, and it will cross. | Encouraging. |
| `06-drift` | So the winter threw down its snow. Too deep for such short legs. | Dry, a little cross with the winter. |
| `06-drift-help` | Gustur, the wind. Pinch with your left hand, and blow the snow away. | Encouraging. |
| `07-water` | The sea, at last. And so cold that even a geirfugl dare not swim. | Wonder first, then worry. |
| `07-water-help` | Hrím, the frost. Pinch with your right hand, and throw it on the water. | Encouraging, with some spark. |
| `08-shelter` | Now the winter sees you both. Hold your hand beside it. Do not let go. | The coldest moment. Low, serious, not frightening. |
| `08-shelter-help` | Closer. Quite still. It only needs to know you are there. | Very soft. |
| `09-home` | One small bird, and one warm hand. The winter had no answer to that. | Relief. Let it be slow. |
| `10-spring` | And the snow let go. Geiri is home. | Warm. The best news of the winter. |
| `11-after` | Far out on the water, something calls back. Not the last, then. Not the last. | Surprise, then quiet joy. The second "Not the last" is softer. |

## Saying the names

They are Icelandic, so a Finnish storyteller may bend them a little. If the generator stumbles, type the spelling on the right instead.

| Name | Say | Type |
|---|---|---|
| Fimbulvetur | FIM-bul-veh-tur | Fimbul-vetur |
| Geirfuglasker | GAYR-fug-la-skehr | Geyr-fugla-sker |
| Geiri | GAY-ree | Gay-ri |
| geirfugl | GAYR-fugl | geyr-fugl |
| Gustur | GUS-tur | Gustur |
| Hrím | HREEM | Hreem |

If you change any words, change them in `src/story/lines.ts` and here too, so the captions match.
