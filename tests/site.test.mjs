// Run: node --test tests/
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';

const SITE = fileURLToPath(new URL('..', import.meta.url));
const read = page => readFileSync(join(SITE, page), 'utf8');

test('the privacy page covers what the planner form collects', () => {
  const page = read('privacy.html');
  const section = (page.match(/<h2>Planner emails[\s\S]*?(?=<h2>)/) || [''])[0];
  for (const said of [/your email address/, /phone/, /where you found/, /Resend/, /United States/, /unsubscribe/i, /deleted/])
    assert.match(section, said);
  assert.doesNotMatch(page, /\u2014/);
});

test('the planner is where the emails say it is', () => {
  const file = join(SITE, 'assets/planner-2027.pdf');
  assert.ok(existsSync(file));
  assert.equal(readFileSync(file).subarray(0, 5).toString(), '%PDF-');
  assert.ok(statSync(file).size < 3_000_000); // quick enough to open on a phone
});

test('every link and picture on the site leads somewhere', () => {
  for (const page of ['index.html', 'go/index.html', 'privacy.html', 'support.html']) {
    for (const [, link] of read(page).matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(https?:|mailto:|data:|#)/.test(link)) continue;
      const path = link.split(/[?#]/)[0];
      if (!path) continue;
      const file = normalize(join(SITE, path.startsWith('/') ? '.' : dirname(page), path));
      assert.ok(existsSync(file), `${page} links to ${link}`);
    }
  }
});
