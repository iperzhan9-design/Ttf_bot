import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';

const browser = process.env.BROWSER ? {browserExecutable: process.env.BROWSER, chromeMode: 'chrome-for-testing'} : {};
const serveUrl = await bundle({entryPoint: 'src/index.tsx'});
const composition = await selectComposition({serveUrl, id: 'Psych', ...browser});
for (const frame of process.argv.slice(2).map(Number)) {
  await renderStill({serveUrl, composition, frame, scale: 0.25, output: `out/s/f${String(frame).padStart(4, '0')}.png`, ...browser});
}
