# Zou! 走

A free music game for a first trip to China: write 240 everyday words on the beat, on six metro lines. Lives at https://hanzi.justgotochina.com

Plain HTML, CSS and JavaScript, no build step, no outside requests, no tracking. The first visit saves everything on the phone, so it works offline.

- Words, meanings, notes: `js/words.js` (audio files are numbered in the same order)
- After changing words: `node tools/build_data.mjs`
- After adding characters to any text: `python tools/font.py <Fusion Pixel zh_hans .ttf>`, or they fall back to the phone's own font
- Look: a 1990s pocket electronic dictionary. `js/lcd.js` draws all Chinese as pixels from the stroke data
- Tests: `node tools/test_strokes.mjs`, `node tools/test_play.mjs <url> <folder>`
- **Before every commit:** `node tools/version.mjs`, otherwise phones keep the old version

## Credits and licences
- Idea inspired by [Gongchang](https://guv.sh/gongchang/) by the guv team. No code, words or design taken from it.
- `audio/`: Yue Tan, Chen Wang, Nicolas Vion, Hugo Pierre Lopez, [Audio-CMN](https://github.com/hugolpz/audio-cmn), CC BY-SA 4.0. Trimmed and levelled; 31 words (mostly city names) are joined from single syllables. These files stay CC BY-SA 4.0.
- `data/strokes.json`: Make Me a Hanzi via hanzi-writer-data, Arphic Public License (`licenses/ARPHICPL.TXT`).
- `fonts/`: Fusion Pixel (subset, `licenses/FusionPixel-OFL.txt`) and Space Grotesk (`licenses/SpaceGrotesk-OFL.txt`), SIL Open Font License.
