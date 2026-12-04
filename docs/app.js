import {createJournal} from './journal.js';
import {displayMessage} from './chat.js';
import {requestTurn} from './connector.js';

const el = id => document.getElementById(id);
const record = createJournal(...['journal','toggle','close','types','events'].map(el));
const messages = [];
const local = location.origin === 'http://127.0.0.1:4173';
let busy = false;
function controls() {
  el('prompt').disabled = !local || busy;
  el('send').disabled = !local || busy || !el('prompt').value.trim();
}
el('status').textContent = local ? 'Espace local' : 'Version statique';
if (!local) {
  el('notice').textContent = 'Démarre le connecteur sur ton ordinateur avec node dev/server.mjs.';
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
  el('notice').textContent = 'Codex répond…';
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
    if (!complete || !answers.length) throw new Error('Tour interrompu ou sans réponse.');
    messages.push(turn.at(-1), {role:'assistant',content:answers.join('\n\n')});
    el('prompt').value = '';
    el('notice').textContent = '';
  } catch (error) {
    record('chat.failed', {message:error.message});
    el('notice').textContent = 'Échec de l’envoi. ' + error.message + ' Tu peux réessayer.';
  } finally {
    busy = false;
    controls();
    el('prompt').focus();
  }
};
