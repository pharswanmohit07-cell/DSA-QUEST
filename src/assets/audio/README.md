# Audio assets

This directory contains the music files used by DSA Quest.

## Added asset

- **File:** `20-good-time.ogg`
- **Original pack filename:** `20 - Good Time.ogg`
- **Source pack:** Ninja Adventure - Asset Pack by pixel-boy
- **Format:** OGG Vorbis, stereo, 44.1 kHz
- **Duration:** approximately 64 seconds
- **Handling:** copied byte-for-byte; no re-encoding or audio edits

The project maintainer confirmed permission to include this asset in this public repository.

## Integration note

`20-good-time.ogg` is loaded by the audio module for the opening manga. When adding future assets, follow the existing audio/music loading pattern and test switching, looping, volume, and cleanup without changing existing tracks.

## Playback routing

- The Home screen uses `/audio/15-CreditTheme.ogg`; village gameplay uses `dsa-quest-adventure-q5.ogg`.
- The opening manga uses `20-good-time.ogg`. The short `LevelUp2.wav` cue accompanies campaign reveals and manga scene changes.
- The Array Knowledge Scroll uses `/audio/jingles/Peaceful.ogg` only while that trial is active, then restores village music.
- Achievement milestones and zero-heart failures use their respective random jingle sets; claiming the blank-scroll reward uses `Success1.wav`.
- Cutscene visuals start immediately. If the short cue is not ready, the reveal continues silently rather than waiting for late audio.
