import {createJournal} from './journal.js';
import {displayMessage} from './chat.js';
import {requestTurn} from './connector.js';
import {followChanges, takeSnapshot} from './live.js';

const el = id => document.getElementById(id);
const local = location.origin === 'http://127.0.0.1:4173';
const saved = local ? takeSnapshot() : null;
const journal = createJournal(...['journal','toggle','close','types','events'].map(el), saved?.journal);
const {record} = journal;
const messages = saved?.messages ?? [];
let busy = false;
if (saved) {
  for (const {type,data} of saved.journal.history) {
    if (type === 'chat.sent') displayMessage(el('feed'), 'user', data.content);
    if (type === 'item.completed' && data.item?.type === 'agent_message')
      displayMessage(el('feed'), 'assistant', data.item.text);
  }
  el('intro').hidden = !!el('feed').querySelector('article');
  el('prompt').value = saved.draft;
  el('notice').textContent = saved.notice;
}
const reloadWhenIdle = local && followChanges({
  busy: () => busy,
  snapshot: () => ({messages, journal:journal.snapshot(), draft:el('prompt').value, notice:el('notice').textContent}),
  warn: message => { el('notice').textContent = message; }
});
let mapView;
let wantMap = false;
let viewModule;
async function switchView(show) {
  wantMap = show;
  document.querySelector('.chat').hidden = show;
  el('map').hidden = !show;
  el('mapview').setAttribute('aria-pressed',String(show));
  el('chatview').setAttribute('aria-pressed',String(!show));
  if (!show) { mapView?.close(); return; }
  try {
    viewModule ??= import('./graphview.js');
    const {mountView} = await viewModule;
    if (!wantMap) return;
    if (!mapView) {
      mapView = mountView();
      const last = messages.findLast(m=>m.role==='assistant');
      if (last) mapView.update(last.content);
    }
    await mapView.open();
  } catch (error) {
    viewModule = null;
    el('graphstatus').textContent = error.message;
  }
}
el('mapview').onclick = () => switchView(true);
el('chatview').onclick = () => switchView(false);
function controls() {
  el('prompt').disabled = !local || busy;
  el('send').disabled = !local || busy || !el('prompt').value.trim();
}
el('status').textContent = local ? 'Local workspace' : 'Static site';
if (!local) {
  el('notice').textContent = 'Start the connector on your computer by running node dev/server.mjs.';
  el('local').hidden = false;
}
record('app.ready', {local});
controls();
el('prompt').oninput = controls;
el('prompt').onkeydown = event => {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    el('form').requestSubmit();
  }
};
el('form').onsubmit = async event => {
  event.preventDefault();
  const content = el('prompt').value.trim();
  if (!local || busy || !content) return;
  busy = true;
  controls();
  const turn = [...messages, {role:'user', content}];
  el('intro').hidden = true;
  displayMessage(el('feed'), 'user', content);
  record('chat.sent', {content});
  el('notice').textContent = 'Codex is responding…';
  let complete = false;
  const answers = [];
  try {
    for await (const entry of requestTurn(turn)) {
      record(entry.type, entry);
      if (entry.type === 'item.completed' && entry.item?.type === 'agent_message') {
        answers.push(entry.item.text);
        displayMessage(el('feed'), 'assistant', entry.item.text);
      }
      if (entry.type === 'connector.failed') throw new Error(entry.message);
      if (entry.type === 'connector.done') complete = true;
    }
    if (!complete || !answers.length) throw new Error('The turn ended without a complete response.');
    messages.push(turn.at(-1), {role:'assistant',content:answers.join('\n\n')});
    mapView?.update(messages.at(-1).content);
    el('prompt').value = '';
    el('notice').textContent = '';
  } catch (error) {
    record('chat.failed', {message:error.message});
    el('notice').textContent = 'Send failed. ' + error.message + ' You can try again.';
  } finally {
    busy = false;
    controls();
    el('prompt').focus();
    if (local) reloadWhenIdle();
  }
};
