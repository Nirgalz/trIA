const key = 'tria.live-reload.v1';

export function takeSnapshot() {
  try {
    const saved = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    return JSON.parse(saved);
  } catch { return null; }
}

export function followChanges({busy, snapshot, warn}) {
  const source = new EventSource('/api/live');
  let previous;
  let pending = false;
  function reloadWhenIdle() {
    if (!pending || busy()) return;
    try { sessionStorage.setItem(key, JSON.stringify(snapshot())); }
    catch {
      warn('Actualisation différée : impossible de conserver la discussion dans cet onglet.');
      return;
    }
    source.close();
    location.reload();
  }
  source.onmessage = ({data}) => {
    const next = JSON.parse(data);
    if (previous && (previous.server !== next.server || previous.page !== next.page)) pending = true;
    if (!pending && previous && previous.style !== next.style) {
      for (const link of document.querySelectorAll('link[rel="stylesheet"]')) {
        const url = new URL(link.href);
        url.searchParams.set('v', next.style);
        link.href = url.href;
      }
    }
    previous = next;
    reloadWhenIdle();
  };
  return reloadWhenIdle;
}
