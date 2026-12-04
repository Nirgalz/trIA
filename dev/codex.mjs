import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {join, delimiter} from 'node:path';

function command() {
  if (process.env.CODEX_BIN) return [process.env.CODEX_BIN];
  if (process.platform !== 'win32') return ['codex'];
  for (const dir of (process.env.PATH || '').split(delimiter).filter(Boolean)) {
    const native = join(dir, 'codex.exe');
    if (existsSync(native)) return [native];
    const cli = join(dir, 'node_modules', '@openai', 'codex', 'bin', 'codex.js');
    if (existsSync(cli)) return [process.execPath, cli];
  }
  throw new Error('Codex CLI was not found. Check the installation and your PATH.');
}

function stop(child) {
  if (!child.pid || child.exitCode !== null || child.signalCode) return;
  if (process.platform === 'win32') {
    const killer = spawn('taskkill.exe', ['/pid', String(child.pid), '/t', '/f'], {windowsHide:true, stdio:'ignore'});
    killer.on('error', () => child.kill());
  } else child.kill();
}

export async function runTurn(messages, emit, signal, cwd) {
  const instructions = await readFile(new URL('../prompts/tria-initial.md', import.meta.url), 'utf8');
  const prompt = instructions + '\n\nConversation history (oldest first). Respond to the last user message.\n' + JSON.stringify(messages);
  const [binary, ...prefix] = command();
  const child = spawn(binary, [...prefix, 'exec', '--sandbox','read-only','--skip-git-repo-check','--ephemeral','--json','-'],
    {cwd, stdio:['pipe','pipe','pipe'], windowsHide:true});
  const done = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', resolve);
  });
  const abort = () => stop(child);
  signal.addEventListener('abort', abort, {once:true});
  if (signal.aborted) abort();
  let diagnostic = '';
  let failed = false;
  function logDiagnostic(line) {
    diagnostic = line;
    emit({type:'codex.stderr', text:line});
  }
  createInterface({input:child.stderr}).on('line', logDiagnostic);
  createInterface({input:child.stdout}).on('line', line => {
    let entry;
    try { entry = JSON.parse(line); } catch { entry = null; }
    if (typeof entry?.type !== 'string') entry = {type:'codex.stdout', text:line};
    if (entry.type === 'turn.failed') { failed = true; diagnostic = entry.error?.message || diagnostic; }
    emit(entry);
  });
  child.stdin.on('error', error => emit({type:'connector.stdin.error', message:error.message}));
  child.stdin.end(prompt, 'utf8');
  try {
    const code = await done;
    if (failed || code !== 0) throw new Error(diagnostic || 'Codex exited with code ' + code);
  } finally { signal.removeEventListener('abort', abort); }
}
