# «Неге кейбір адамдар сізді өзіңізге сенімсіз етеді?»

50 s, 1080x1920, 30 fps, Kazakh subtitles, synthesized sound effects only (Remotion + React).

```bash
npm install
npm run assets   # downloads stock clips and synthesizes sounds (needs ffmpeg, python3, numpy)
npm run render   # out/psych_50s.mp4
```

To use an installed browser: `BROWSER=/path/to/chrome npm run render`.

Timeline, subtitles and sound cues live in `src/Video.tsx`.

## Footage (Pexels)

- MART PRODUCTION: videos 7271365, 7280524, 7280177
- cottonbro studio: 6716513
- Tony Litvyak: 20042308
- Gustavo Fring: 7424116
- kaboompics: 8134637
- Timur Weber: 8557555
- Mikhail Nilov: 6608989, 7681927

Source pages: `https://www.pexels.com/video/<id>/`
