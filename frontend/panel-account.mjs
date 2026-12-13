import {createPanelAccount} from './panel-account-client.mjs?v=fdeaf378ecc27962';
import {createPanelAccountPanel} from './panel-account-panel.mjs?v=043a1111793dad9a';

const studio = document.getElementById('studio');
const profile = document.getElementById('account');
const menu = document.getElementById('account-menu');
const accountContent = document.getElementById('account-content');
const trialInfo = document.getElementById('trial-info');
const inStudio = () => location.hash === '#studio';
const client = createPanelAccount();
const trialKey = 'adigunpanelmaster.trial.installation.v1';
const dialog = document.createElement('dialog');
dialog.id = 'studio-account-access';
dialog.setAttribute('aria-labelledby', 'studio-access-heading');
const title = document.createElement('h2');
title.id = 'studio-access-heading';
const content = document.createElement('div');
const retry = document.createElement('button');
retry.type = 'button';
const back = document.createElement('a');
back.href = '#home';
const dot = document.createElement('span');
dot.setAttribute('aria-hidden', 'true');
dot.className = 'account-status-dot';
profile.append(dot);
dialog.append(title, content, retry, back);
document.body.append(dialog);

const words = {
  en: ['Checking studio access…', 'Your four-minute studio trial has ended.', 'Studio access could not be checked.', 'Retry', 'Back to Overview', 'Account · Signed in', 'Account · Signed out', 'Account · Offline'],
  de: ['Studiozugang wird geprüft…', 'Dein vierminütiger Studio-Testzugang ist abgelaufen.', 'Der Studiozugang konnte nicht geprüft werden.', 'Erneut versuchen', 'Zur Übersicht', 'Konto · Angemeldet', 'Konto · Abgemeldet', 'Konto · Offline'],
  yo: ['À ń ṣàyẹ̀wò ìráyè sí studio…', 'Àkókò ìdánwò ìṣẹ́jú mẹ́rin rẹ ti parí.', 'A kò lè ṣàyẹ̀wò ìráyè sí studio.', 'Gbìyànjú lẹ́ẹ̀kan sí i', 'Padà sí àkótán', 'Àkọọ́lẹ̀ · O ti wọlé', 'Àkọọ́lẹ̀ · O ti jáde', 'Àkọọ́lẹ̀ · Kò sí lórí ayélujára'],
  pcm: ['We dey check studio access…', 'Your four-minute studio trial don end.', 'We no fit check studio access.', 'Try again', 'Go back to overview', 'Account · You don sign in', 'Account · You don sign out', 'Account · Offline'],
};
const locale = () => document.documentElement.lang;
const label = index => (words[locale()] ?? words.en)[index];
let deadline = 0;
let timer;
let signedIn = false;
let checking = false;
let heading = 0;
let revision = 0;

function showStatus() {
  dot.classList.toggle('signed-in', signedIn && navigator.onLine);
  profile.title = label(navigator.onLine ? signedIn ? 5 : 6 : 7);
  profile.setAttribute('aria-label', profile.title);
  title.textContent = label(heading);
  retry.textContent = label(3);
  back.textContent = label(4);
}
function getInstallation() {
  let id = localStorage.getItem(trialKey);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(trialKey, id);
  }
  return id;
}
function lock(index, showAccount = false) {
  heading = index;
  retry.hidden = index !== 2;
  showStatus();
  if (!dialog.open) dialog.showModal();
  studio.inert = true;
  if (showAccount && !content.childElementCount) {
    const panel = createPanelAccountPanel({locale: locale(), onSessionChange: refresh});
    content.append(panel.panel);
    void panel.start();
  }
}
async function refresh() {
  if (!inStudio()) {
    revision++;
    clearTimeout(timer);
    checking = false;
    studio.inert = false;
    dialog.close();
    content.replaceChildren();
    return;
  }
  if (checking) return;
  checking = true;
  const requestId = ++revision;
  clearTimeout(timer);
  lock(0);
  const started = performance.now();
  try {
    const installationId = navigator.locks
      ? await navigator.locks.request(trialKey, getInstallation)
      : getInstallation();
    const result = await client.startTrial(installationId);
    if (requestId !== revision) return;
    signedIn = result.step === 'signed-in';
    const max = signedIn ? 28800000 : 240000;
    if (!Number.isFinite(result.remainingMs) || result.remainingMs < 0 || result.remainingMs > max) {
      throw new Error('Invalid account status');
    }
    const remaining = result.remainingMs - (performance.now() - started);
    if (remaining > 0) {
      deadline = performance.now() + remaining;
      content.replaceChildren();
      studio.inert = false;
      dialog.close();
      showStatus();
      timer = setTimeout(refresh, remaining);
    } else if (result.remainingMs > 0) {
      timer = setTimeout(refresh, result.remainingMs);
    } else lock(1, true);
  } catch {
    if (requestId === revision) {
      signedIn = false;
      lock(2, true);
    }
  } finally { if (requestId === revision) checking = false; }
}

dialog.addEventListener('cancel', event => event.preventDefault());
for (const type of ['keydown', 'keyup']) dialog.addEventListener(type, event => event.stopPropagation());
retry.onclick = refresh;
new MutationObserver(showStatus).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
addEventListener('online', showStatus);
addEventListener('offline', showStatus);

document.addEventListener('visibilitychange', () => {
  if (location.origin === 'https://adigunpanelmaster.hephzibahbehulah.com' && !document.hidden && inStudio() && !dialog.open && performance.now() >= deadline) void refresh();
});
function updateTrialInfo() {
  const remaining = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
  const copy = {
    en: ['Studio access is active for this account.', 'Guest trial: {seconds} seconds remaining.'],
    de: ['Der Studiozugang für dieses Konto ist aktiv.', 'Gastzugang: noch {seconds} Sekunden.'],
    yo: ['Ìráyè studio ń ṣiṣẹ́ fún àkọọ́lẹ̀ yìí.', 'Ìdánwò àlejò: ìṣẹ́jú-àáyá {seconds} tó kù.'],
    pcm: ['Studio access dey active for this account.', 'Guest trial get {seconds} seconds left.'],
  };
  if (!inStudio() || document.getElementById('trial-menu').hidden) return;
  trialInfo.textContent = (copy[locale()] ?? copy.en)[signedIn ? 0 : 1].replace('{seconds}', String(remaining));
}
if (location.origin === 'https://adigunpanelmaster.hephzibahbehulah.com') {
  addEventListener('hashchange', refresh);
  profile.removeAttribute('data-control-label');
  new MutationObserver(() => {
    if (menu.hidden) {
      accountContent.replaceChildren();
      return;
    }
    const panel = createPanelAccountPanel({
      locale: locale(),
      close: () => profile.click(),
      onSessionChange: () => { if (!menu.hidden) profile.click(); void refresh(); },
    });
    accountContent.replaceChildren(panel.panel);
    void panel.start();
  }).observe(menu, {attributes: true, attributeFilter: ['hidden']});
  new MutationObserver(updateTrialInfo).observe(document.getElementById('trial-menu'), {attributes: true, attributeFilter: ['hidden']});
  setInterval(updateTrialInfo, 1000);
  showStatus();
  void refresh();
}
