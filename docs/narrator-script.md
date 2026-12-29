# The narrator's script

Short recordings, one for each line. Chapter one is recorded; chapter two is new. Save each under the name shown, as mp3, ogg, wav or m4a, in `src/story/voice/`: for example `01-arrive.mp3`.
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

### Chapter two: Skeggi

Use the same voice and settings as chapter one (Muse, "Warrior 1").

| File name | Words | How to say it |
|---|---|---|
| `12-floe` | Look. The sea is giving something back. And the cold comes with it. | "Look" and a pause. Wonder, then a shiver. |
| `13-scowl` | There is a face in there, and it does not look pleased. | Dry. Trying not to laugh. |
| `13-scowl-help` | Rub the ice away. It will not thank you. Do it anyway. | Close and kind. |
| `14-grump` | Skeggi. The bearded one. Older than this winter, and crosser. | Introducing an old friend who is difficult. |
| `15-sulk` | It says that it is not cold. It is very cold. | Two flat statements, with a pause between. |
| `15-sulk-help` | See where the wind comes from. Pinch the snow there, and raise a wall. | Encouraging, a little secret. |
| `16-room` | It says nothing. But it has moved over, to make room. | Soft. This is a big thing for Skeggi. |
| `17-stroll` | It will not walk while you are watching. So do not watch. | Whispered, as if it might hear. |
| `17-stroll-help` | Look away. Look at the window. Now, quietly, look back. | A game between two people. Leave a gap before "Now". |
| `18-lean` | The winter has come back for them. Hold your hand beside the old one. | Low and serious. |
| `18-lean-help` | Closer. Do not say anything. It would only deny it. | Very soft, with a smile. |
| `19-both` | It leaned on your hand. Only a little. It will say that it was the wind. | Slow and warm. The heart of the chapter. |
| `20-beard` | Spring took the ice from its beard. It would rather you did not mention it. | Dry again. |
| `21-count` | Two, then. And out beyond the bay, someone is counting. | Content, then curious. |

## Saying the names

They are Icelandic, so a Finnish storyteller may bend them a little. If the generator stumbles, type the spelling on the right instead.

| Name | Say | Type |
|---|---|---|
| Fimbulvetur | FIM-bul-veh-tur | Fimbul-vetur |
| Geirfuglasker | GAYR-fug-la-skehr | Geyr-fugla-sker |
| Geiri | GAY-ree | Gay-ri |
| geirfugl | GAYR-fugl | geyr-fugl |
| Skeggi | SKEG-gee, with a hard g | Skeggi |
| Gustur | GUS-tur | Gustur |
| Hrím | HREEM | Hreem |

If you change any words, change them in `src/story/lines.ts` and here too, so the captions match.
