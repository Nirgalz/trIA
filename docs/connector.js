export async function* requestTurn(messages) {
  const response = await fetch('/api/chat', {
    method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({messages})
  });
  if (!response.ok) throw new Error(await response.text() || 'Connecteur indisponible.');
  const stream = response.body.pipeThrough(new TextDecoderStream());
  let pending = '';
  for await (const chunk of stream) {
    pending += chunk;
    const lines = pending.split('\n');
    pending = lines.pop();
    for (const line of lines) if (line) yield JSON.parse(line);
  }
  if (pending.trim()) yield JSON.parse(pending);
}
