// Native history entries keep mouse Back/Forward, keyboard and browser controls in sync.
export function viewHistory(read, restore) {
  const instance = crypto.randomUUID();
  let previous = '';
  function save(replace = false) {
    const view = read();
    const key = JSON.stringify(view);
    if (!replace && key === previous) return;
    previous = key;
    const state = {...history.state, triaView:{instance,view}};
    if (replace) history.replaceState(state,'');
    else history.pushState(state,'');
  }
  window.addEventListener('popstate',event=>{
    const entry = event.state?.triaView;
    if (entry?.instance !== instance) return;
    restore(entry.view);
    previous = JSON.stringify(read());
  });
  save(true);
  return {push:()=>save(),replace:()=>save(true)};
}
