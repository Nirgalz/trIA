export function createJournal(panel, toggle, close, filter, list) {
  const history = [];
  const types = new Set();
  function append(entry) {
    const row = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = entry.time + '  ' + entry.type;
    const payload = document.createElement('pre');
    payload.textContent = JSON.stringify(entry.data, null, 2);
    row.append(summary, payload);
    list.prepend(row);
  }
  function render() {
    list.replaceChildren();
    for (const entry of history) if (!filter.value || filter.value === entry.type) append(entry);
  }
  function record(type, data = {}) {
    const entry = {time: new Date().toLocaleTimeString('fr-FR'), type, data};
    history.push(entry);
    if (!types.has(type)) {
      types.add(type);
      filter.add(new Option(type, type));
    }
    if (!panel.hidden && (!filter.value || filter.value === type)) append(entry);
  }
  function show(visible) {
    panel.hidden = !visible;
    toggle.setAttribute('aria-expanded', String(visible));
    record('journal.visibility', {visible});
    if (visible) { render(); close.focus(); } else toggle.focus();
  }
  toggle.onclick = () => show(panel.hidden);
  close.onclick = () => show(false);
  filter.onchange = () => { record('journal.filter', {type:filter.value}); render(); };
  return record;
}
