// Mobile Lighthouse run against the local preview build.
import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';

const URL_TO_TEST = process.env.LH_URL ?? 'http://127.0.0.1:4173/';
const CHROME = process.env.CHROME_PATH ?? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const LCP_BUDGET_MS = 1500;

const chrome = await chromeLauncher.launch({
  chromePath: CHROME,
  chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'],
});

try {
  const result = await lighthouse(URL_TO_TEST, {
    port: chrome.port,
    output: 'json',
    logLevel: 'error',
    onlyCategories: ['performance'],
    formFactor: 'mobile',
    screenEmulation: { mobile: true, width: 390, height: 844, deviceScaleFactor: 2, disabled: false },
    throttling: {
      rttMs: 150,
      throughputKbps: 1638.4,
      cpuSlowdownMultiplier: 4,
      requestLatencyMs: 562.5,
      downloadThroughputKbps: 1474.56,
      uploadThroughputKbps: 675,
    },
  });
  const lhr = result.lhr;
  const lcp = lhr.audits['largest-contentful-paint']?.numericValue ?? Infinity;
  const score = (lhr.categories.performance?.score ?? 0) * 100;
  console.log(`Lighthouse mobile: performance ${score.toFixed(0)}, LCP ${(lcp / 1000).toFixed(2)} s / ${(LCP_BUDGET_MS / 1000).toFixed(1)} s`);
  if (lcp > LCP_BUDGET_MS) process.exitCode = 1;
} finally {
  await chrome.kill();
}
