import {Config} from '@remotion/cli/config';

// Set BROWSER=/path/to/chrome to use an installed browser instead of Remotion's download.
if (process.env.BROWSER) {
  Config.setBrowserExecutable(process.env.BROWSER);
  Config.setChromeMode('chrome-for-testing');
}
