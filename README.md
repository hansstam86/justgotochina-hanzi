# Zou! 走

A free music game for a first trip to China: write 80 everyday words on the beat. Lives at https://hanzi.justgotochina.com

Plain HTML, CSS and JavaScript, no build step, no outside requests, no tracking. The first visit saves everything on the phone, so it works offline.

- Words, meanings, notes: `js/words.js` (audio files are numbered in the same order)
- After changing words: `node tools/build_data.mjs`
- Tests: `node tools/test_strokes.mjs`, `node tools/test_play.mjs <url> <folder>`
- **Before every commit:** `node tools/version.mjs`, otherwise phones keep the old version

## Credits and licences
- Idea inspired by [Gongchang](https://guv.sh/gongchang/) by the guv team. No code, words or design taken from it.
- `audio/`: Yue Tan, Chen Wang, Nicolas Vion, Hugo Pierre Lopez, [Audio-CMN](https://github.com/hugolpz/audio-cmn), CC BY-SA 4.0. Trimmed and levelled; 你好, 扫码, 高铁, 手机 and 中国 are joined from single syllables. These files stay CC BY-SA 4.0.
- `data/strokes.json`: Make Me a Hanzi via hanzi-writer-data, Arphic Public License (`licenses/ARPHICPL.TXT`).
- `fonts/`: Space Grotesk, SIL Open Font License (`licenses/SpaceGrotesk-OFL.txt`).
