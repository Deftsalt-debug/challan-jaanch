# August 2026 recording

[Watch or download the submission](https://github.com/Deftsalt-debug/challan-jaanch/blob/0dd1b668fbb8689f62c50e879c7f67211bbfe6df/submission/challan-jaanch-submission.mp4). It shows the 28 August interface using fictional cases. See the [original script](https://github.com/Deftsalt-debug/challan-jaanch/blob/0dd1b668fbb8689f62c50e879c7f67211bbfe6df/docs/DEMO_SCRIPT.md), [narration](https://github.com/Deftsalt-debug/challan-jaanch/blob/0dd1b668fbb8689f62c50e879c7f67211bbfe6df/docs/VIDEO_NARRATION.txt) and [cover](video-cover.png).

[The receipt](video.json) contains the Git revision, full byte count, SHA-256 and the original MP4 movie header. The unit suite checks the header and the submitted summary length. CI retrieves the historical MP4 in a separate job, checks the actual container, enforces the two-minute limit and compares the checksum. To verify the original locally, run `npm run check:video -- --original /path/to/download.mp4`.

The thirteen historic captures in `video-assets/` contain JPEG data under their original `.png` names. The composition script uses ten. Preserve those paths when reproducing the recording. The rest are retained as source material.

On macOS, `submission/video-production/build-silent-demo.sh` renders the original scenes from [the source captures](video-assets/) to an ignored MP4. Use `npm run check:video` to verify its duration. A fresh encode can differ from the original bytes.
