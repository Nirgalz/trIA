import {watch} from 'node:fs';

export function watchInterface(directory) {
  const clients = new Set();
  const version = {server: Date.now(), page: 0, style: 0};
  const frame = () => 'data: ' + JSON.stringify(version) + '\n\n';
  let timer;
  const watcher = watch(directory, {recursive: true}, (_, filename) => {
    if (filename && /\.css$/i.test(filename)) version.style++;
    else version.page++;
    clearTimeout(timer);
    timer = setTimeout(() => {
      for (const client of clients) client.write(frame());
    }, 100);
  });
  return {
    connect(res) {
      res.writeHead(200, {'Content-Type': 'text/event-stream'});
      res.write(frame());
      clients.add(res);
      res.once('close', () => clients.delete(res));
    },
    close() {
      clearTimeout(timer);
      watcher.close();
      for (const client of clients) client.end();
    }
  };
}
