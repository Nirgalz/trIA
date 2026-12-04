import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {runTurn} from './codex.mjs';
import {serveGraphEngine} from './graphvendor.mjs';
import {watchInterface} from './live.mjs';

const host = '127.0.0.1:4173';
const origin = 'http://' + host;
const publicDir = new URL('../docs/', import.meta.url);
const live = watchInterface(publicDir);
const root = fileURLToPath(new URL('../', import.meta.url));
const types = {html:'text/html', css:'text/css', js:'text/javascript'};
let active = false;

function reject(res, code, message) {
  res.writeHead(code, {'Content-Type':'text/plain; charset=utf-8'}).end(message);
}
async function servePage(path, res) {
  const name = path === '/' ? 'index.html' : path.slice(1);
  if (!/^[a-z]+\.(html|css|js)$/.test(name)) return reject(res,404,'Not found.');
  let body;
  try { body = await readFile(new URL(name,publicDir)); }
  catch { return reject(res,404,'Not found.'); }
  res.writeHead(200, {'Content-Type':types[name.split('.').pop()] + '; charset=utf-8'}).end(body);
}
async function readMessages(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 524288) throw new Error('The chat history is too long. Reload the page to start a new conversation.');
    chunks.push(chunk);
  }
  const {messages} = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!Array.isArray(messages) || messages.length % 2 !== 1 || !messages.every((m,i) =>
    m?.role === (i % 2 ? 'assistant' : 'user') && typeof m.content === 'string' && m.content.trim()))
    throw new Error('Invalid chat history.');
  return messages;
}
async function chat(req,res) {
  if (req.headers.origin !== origin || req.headers['content-type'] !== 'application/json')
    return reject(res,403,'A local request is required.');
  let messages;
  try { messages = await readMessages(req); } catch (error) { return reject(res,400,error.message); }
  if (active) return reject(res,409,'A turn is already in progress.');
  active = true;
  const controller = new AbortController();
  res.once('close', () => controller.abort());
  res.writeHead(200, {'Content-Type':'application/x-ndjson; charset=utf-8'});
  const emit = entry => { if (!res.destroyed) res.write(JSON.stringify(entry) + '\n'); };
  emit({type:'connector.started'});
  try {
    await runTurn(messages, emit, controller.signal, root);
    emit({type:'connector.done'});
  } catch (error) { emit({type:'connector.failed',message:error.message}); }
  finally { active = false; res.end(); }
}
const server = http.createServer(async (req,res) => {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
  if (req.headers.host !== host) return reject(res,403,'Unknown host.');
  if (req.method === 'POST' && req.url === '/api/chat') return chat(req,res);
  if (req.method === 'GET' && req.url === '/forcegraph.js') return serveGraphEngine(res);
  if (req.method === 'GET' && req.url === '/api/live') return live.connect(res);
  if (req.method === 'GET') return servePage(req.url.split('?')[0],res);
  reject(res,405,'Method not allowed.');
});
server.on('close', () => live.close());
server.on('error', error => { live.close(); console.error(error.message); process.exitCode = 1; });
server.listen(4173,'127.0.0.1',() => console.log('trIA · ' + origin));
