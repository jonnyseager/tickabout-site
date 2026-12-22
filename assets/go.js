// The page every post, email and share link points to: tickabout.app/go/?from=<source>
// Everyone is offered the planner. iPhones and iPads see the App Store button first, and go straight
// to the App Store when the link they tapped was about the app rather than the planner.
// `from` only says which link was tapped. Nothing here identifies anyone, and nothing is stored.

const SOURCES = ['invite', 'card', 'dog', 'instagram', 'tiktok', 'facebook', 'inn', 'email', 'site'];

// Links sent from inside the app, and from the planner and its emails: these people were promised the app.
const APP_SOURCES = ['invite', 'card', 'dog', 'email'];

// The `planner-signup` function on Supabase, which saves the contact and starts the emails.
export const SIGNUP_URL = 'https://sfuxgpjcuomcgkyyoaus.supabase.co/functions/v1/planner-signup';

export function cleanSource(search) {
  const from = (new URLSearchParams(search).get('from') || '').toLowerCase();
  return SOURCES.includes(from) ? from : 'direct';
}

export function destination(userAgent, maxTouchPoints) {
  const iPad = /Macintosh/.test(userAgent) && maxTouchPoints > 1; // iPads say they're Macs, but Macs have no touch screen
  return /iPhone|iPad|iPod/.test(userAgent) || iPad ? 'appstore' : 'planner';
}

export function appStoreURL(source) {
  return `https://apps.apple.com/app/apple-store/id6841557787?pt=128074663&ct=${source}&mt=8`;
}

export function leavesForAppStore(userAgent, maxTouchPoints, source) {
  return APP_SOURCES.includes(source) && destination(userAgent, maxTouchPoints) === 'appstore';
}

export function knownPhone(userAgent, maxTouchPoints) {
  if (destination(userAgent, maxTouchPoints) === 'appstore') return 'iphone';
  return /Android/.test(userAgent) ? 'android' : null;
}

export function replyFor(status, email) {
  if (status === 200) return { done: true, text: `That's on its way to ${email}. Give it a few minutes and check your junk folder. If it still hasn't turned up, email hello@tickabout.app and we'll send it to you.` };
  if (status === 400) return { done: false, text: "That email address doesn't look quite right. Could you check it?" };
  return { done: false, text: "Sorry, that didn't go through. Try again in a minute, or email hello@tickabout.app and we'll send it to you." };
}

/** The reply's status, or 0 if nothing answered within `patience` milliseconds. */
export async function send(details, url = SIGNUP_URL, patience = 15000) {
  if (!url) return 0;
  try {
    const reply = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(details), signal: AbortSignal.timeout(patience) });
    return reply.status;
  } catch {
    return 0;
  }
}

function start() {
  const source = cleanSource(location.search);
  const { userAgent, maxTouchPoints } = navigator;
  for (const link of document.querySelectorAll('[data-store]')) link.href = appStoreURL(source);

  if (destination(userAgent, maxTouchPoints) === 'appstore') {
    const app = document.querySelector('.go-app');
    app.classList.add('is-first');
    app.parentElement.prepend(app);
  }
  // The page stays readable underneath, because Instagram and TikTok can block the jump.
  if (leavesForAppStore(userAgent, maxTouchPoints, source)) location.replace(appStoreURL(source));

  const form = document.getElementById('planner-form');
  const button = form.querySelector('button');
  const reply = document.getElementById('planner-reply');
  const phone = knownPhone(userAgent, maxTouchPoints);
  if (phone) form.elements.device.value = phone;
  button.disabled = false;

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    reply.textContent = 'Sending...';
    const { email, device, website } = form.elements;
    const result = replyFor(await send({ email: email.value, device: device.value, source, website: website.value }), email.value.trim());
    reply.textContent = result.text;
    button.disabled = false;
    if (result.done) {
      form.classList.add('is-done');
      reply.focus();
    }
  });
}

if (typeof document !== 'undefined') start();
