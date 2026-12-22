// Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { appStoreURL, cleanSource, destination, knownPhone, leavesForAppStore, replyFor, send, SIGNUP_URL } from '../assets/go.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.1 Mobile/15E148 Safari/604.1';
const INSTAGRAM = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 400.0.0.0';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.1 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';

test('the form sends to the live sign-up function', () => {
  assert.equal(SIGNUP_URL, 'https://sfuxgpjcuomcgkyyoaus.supabase.co/functions/v1/planner-signup');
});

test('iPhones and iPads go to the App Store', () => {
  assert.equal(destination(IPHONE, 5), 'appstore');
  assert.equal(destination(INSTAGRAM, 5), 'appstore');
  assert.equal(destination(MAC, 5), 'appstore', 'an iPad says it is a Mac, but has a touch screen');
});

test('everyone else gets the planner', () => {
  assert.equal(destination(MAC, 0), 'planner');
  assert.equal(destination(ANDROID, 5), 'planner');
  assert.equal(destination(WINDOWS, 0), 'planner');
  assert.equal(destination(WINDOWS, 10), 'planner', 'a touch-screen PC is not an iPad');
});

test('keeps the sources we use and drops anything else', () => {
  for (const source of ['invite', 'card', 'dog', 'instagram', 'tiktok', 'facebook', 'inn', 'email', 'site'])
    assert.equal(cleanSource(`?from=${source}`), source);
  assert.equal(cleanSource('?from=<script>'), 'direct');
  assert.equal(cleanSource('?from=TikTok'), 'tiktok');
  assert.equal(cleanSource('?from=constructor'), 'direct');
  assert.equal(cleanSource(''), 'direct');
});

test('the App Store link says where the visit came from', () => {
  const url = new URL(appStoreURL('invite'));
  assert.equal(url.host, 'apps.apple.com');
  assert.ok(url.pathname.endsWith('/id6841557787'));
  assert.equal(url.searchParams.get('ct'), 'invite');
  assert.equal(url.searchParams.get('mt'), '8');
  assert.match(url.searchParams.get('pt'), /^\d+$/);
});

test('an iPhone jumps to the App Store only when the link was about the app', () => {
  for (const source of ['invite', 'card', 'dog', 'email']) assert.equal(leavesForAppStore(IPHONE, 5, source), true, source);
  for (const source of ['instagram', 'tiktok', 'facebook', 'inn', 'site', 'direct'])
    assert.equal(leavesForAppStore(IPHONE, 5, source), false, source);
  assert.equal(leavesForAppStore(ANDROID, 5, 'invite'), false);
});

test('only picks your phone for you when it can tell', () => {
  assert.equal(knownPhone(IPHONE, 5), 'iphone');
  assert.equal(knownPhone(ANDROID, 5), 'android');
  assert.equal(knownPhone(WINDOWS, 0), null);
  assert.equal(knownPhone(MAC, 0), null);
});

test('says plainly what happened to a sign-up', () => {
  assert.equal(replyFor(200).done, true);
  assert.equal(replyFor(400).done, false);
  assert.match(replyFor(400).text, /email address/);
  assert.equal(replyFor(502).done, false);
  assert.match(replyFor(0).text, /hello@tickabout\.app/, 'no connection still leaves a way through');
});

/** Runs `work` against a real server that answers each request with `answer`. */
async function withServer(answer, work) {
  const server = createServer(answer);
  await new Promise(ready => server.listen(0, '127.0.0.1', ready));
  try {
    return await work(`http://127.0.0.1:${server.address().port}/`);
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test('sends the sign-up and reports the reply', async () => {
  let body = '';
  const details = { email: 'delivered@resend.dev', device: 'android', source: 'facebook', website: '' };
  const status = await withServer((request, response) => {
    request.on('data', part => { body += part; }).on('end', () => { response.statusCode = 400; response.end(); });
  }, url => send(details, url));
  assert.equal(status, 400);
  assert.deepEqual(JSON.parse(body), details);
});

test('gives up on a server that never answers', { timeout: 2000 }, async () => {
  assert.equal(await withServer(() => {}, url => send({}, url, 50)), 0);
});

test('with no address to send to, says so instead of pretending', async () => {
  assert.equal(await send({}, ''), 0);
});

test('the form waits for its script, so an email address never ends up in a web address', () => {
  const page = readFileSync(new URL('../go/index.html', import.meta.url), 'utf8');
  assert.match(page, /<button[^>]*type="submit"[^>]* disabled>/);
});

test('tells people where to turn if the planner never arrives', () => {
  // Resend sends nothing to someone who has unsubscribed, or who already asked today.
  const { done, text } = replyFor(200, 'sam@exmaple.com');
  assert.equal(done, true);
  assert.match(text, /on its way to sam@exmaple\.com\./); // so a typo is there to see
  assert.match(text, /junk/);
  assert.match(text, /hello@tickabout\.app/);
});

test('says what the emails are about before anyone signs up', () => {
  const page = readFileSync(new URL('../go/index.html', import.meta.url), 'utf8');
  assert.match(page, /a few short emails about dog days out and the Tickabout app\. Unsubscribe any time\./);
});
