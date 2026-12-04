import {readFile, writeFile, mkdir, rename, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';

const version = '1.79.0';
const url = 'https://cdn.jsdelivr.net/npm/3d-force-graph@'+version+'/dist/3d-force-graph.min.js';
const directory = join(tmpdir(),'tria-graph-assets');
const file = join(directory,'forcegraph-'+version+'.js');
let pending;

async function bundle() {
  try {return await readFile(file);} catch(error) {if(error.code!=='ENOENT') throw error;}
  const response = await fetch(url,{signal:AbortSignal.timeout(20000)});
  if (!response.ok) throw Error('Could not download the 3D graph engine.');
  const bytes = Buffer.from(await response.arrayBuffer());
  await mkdir(directory,{recursive:true});
  const temporary = file+'.'+randomUUID();
  try {await writeFile(temporary,bytes);await rename(temporary,file);}
  finally {await rm(temporary,{force:true});}
  return bytes;
}

export async function serveGraphEngine(res) {
  try {
    pending ??= bundle();
    const bytes = await pending;
    res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'}).end(bytes);
  } catch {
    pending = undefined;
    res.writeHead(503,{'Content-Type':'text/plain'}).end('3D graph engine unavailable.');
  }
}
