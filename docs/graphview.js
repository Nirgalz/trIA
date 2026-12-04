import {viewHistory} from './navigation.js';
import {createLayout} from './layout.js';
import {applyNodeShape,shapeFor} from './solid.js';
import {example} from './example.js';
import {graphData,readMap} from './mapdata.js';

const byId = id => document.getElementById(id);
const option = (text,value) => new Option(text,value);
const label = text => { const span = document.createElement('span'); span.textContent = text; return span; };

async function loadEngine() {
  if (window.ForceGraph3D) return window.ForceGraph3D;
  const script = document.createElement('script');
  script.src = location.origin === 'http://127.0.0.1:4173' ? './forcegraph.js' :
    'https://cdn.jsdelivr.net/npm/3d-force-graph@1.79.0/dist/3d-force-graph.min.js';
  await new Promise((resolve,reject) => {
    script.onload = resolve;
    script.onerror = () => reject(Error('The 3D engine could not load. Restart the local launcher after updating. First use requires internet access.'));
    document.head.append(script);
  });
  if (!window.ForceGraph3D) throw Error('The 3D engine is unavailable.');
  return window.ForceGraph3D;
}

export function mountView(saved) {
  const stage = byId('stage'), source = byId('mapsource'), dimension = byId('dimension');
  const pick = byId('element'), detail = byId('detail'), status = byId('graphstatus');
  let current, problem, data, graph, loading, active = false;
  let arrange, focus;
  let navigation, frame, cameraTimer;
  const versions = [null];
  function version(map) {
    if (!map) return 0;
    const existing = versions.indexOf(map);
    if (existing >= 0) return existing;
    return versions.push(map)-1;
  }
  const point = v => ({x:v.x,y:v.y,z:v.z});
  function viewState() {
    return {source:source.value, explicitSource, imported:version(imported), current:version(current),
      problem, selected:pick.value, dimension:dimension.value, depth:byId('depth').value,
      camera:graph ? point(graph.camera().position) : null,
      target:graph ? point(graph.controls().target) : null};
  }
  function restoreView(state) {
    clearTimeout(cameraTimer);
    const changed = source.value !== state.source || imported !== versions[state.imported] || current !== versions[state.current];
    current = versions[state.current]; imported = versions[state.imported]; problem=state.problem;
    explicitSource=state.explicitSource; importOption.disabled=!imported; source.value=state.source;
    if (changed) display();
    byId('depth').value=state.depth;
    dimension.value=state.dimension;pick.value=state.selected;
    applyDepth();
    if (graph && state.camera) graph.cameraPosition(state.camera,state.target,0);
    refresh();
  }
  let engineError = '';
  let nodes = new Map(), edges = new Map();
  const captions = byId('nodelabels');
  const metrics = document.createElement('canvas').getContext('2d');
  if (metrics) metrics.font = '600 100px system-ui';
  function nodeCaption(n) {
    const words = n.label.trim().split(/\s+/);
    const target = Math.max(8,Math.ceil(Math.sqrt(n.label.length*2)));
    const lines = [''];
    for (const word of words) {
      const last = lines.length-1;
      if (lines[last] && lines[last].length+word.length+1>target) lines.push(word);
      else lines[last] += (lines[last] ? ' ' : '')+word;
    }
    const caption = label(lines.join('\n'));
    caption.className = 'nodecaption';
    caption.dataset.id = n.id;
    const widths = lines.map(line=>metrics ? metrics.measureText(line).width/100 : line.length);
    caption.dataset.units = String(Math.max(1,lines.length,...widths));
    return caption;
  }
  let explicitSource = saved?.explicitSource ?? false;
  let imported = saved?.imported ?? null;
  const importOption = source.querySelector('[value="imported"]');
  importOption.disabled = !imported;
  const activeMap = () => source.value==='imported' ? imported : source.value==='example' ? example : current;
  function positionCaptions() {
    if (!active || !graph) return;
    // The camera's local X axis projects horizontally, including after an orbit.
    const right = graph.camera().matrixWorld.elements;
    for (const caption of captions.children) {
      if (caption.className === 'edgecaption' && caption.dataset.focus !== 'selected') continue;
      const isEdge = caption.className === 'edgecaption';
      const link = isEdge && edges.get(caption.dataset.id);
      const n = isEdge ? nodes.get(link.from) : nodes.get(caption.dataset.id);
      const to = isEdge ? nodes.get(link.to) : n;
      const anchor = link?.labelPoint;
      const {x,y} = graph.graph2ScreenCoords(anchor?.x ?? (n.fx+to.fx)/2,
        anchor?.y ?? (n.fy+to.fy)/2,anchor?.z ?? (n.fz+to.fz)/2);
      if (!isEdge) {
        const rim = graph.graph2ScreenCoords(n.fx+4*right[0],n.fy+4*right[1],n.fz+4*right[2]);
        // Use a centered square inside the silhouette, including a rotated tetrahedron.
        const side = Math.max(0.1,Math.abs(rim.x-x)*(shapeFor(n.types)==='tetrahedron' ? 0.88 : 1.4));
        caption.style.width = side+'px';
        caption.style.fontSize = Math.min(15,side/Number(caption.dataset.units))+'px';
      }
      caption.style.transform = 'translate('+Math.round(x)+'px,'+Math.round(y)+'px) translate(-50%,-50%)';
    }
  }
  function selectedNode() { return pick.value.startsWith('n:') ? pick.value.slice(2) : null; }
  function highlighted(link) {
    const node = selectedNode();
    return (!dimension.value || link.dimensions.includes(dimension.value)) &&
      (!node || link.from===node || link.to===node);
  }
  function refresh() {
    const node = selectedNode();
    const edge = pick.value.startsWith('r:') && edges.get(pick.value.slice(2));
    detail.textContent = edge ? [nodes.get(edge.from).label+' → '+nodes.get(edge.to).label, edge.verb, edge.relationType, edge.dimensions.join(' · ')].filter(Boolean).join('\n') :
      node ? [nodes.get(node).label,nodes.get(node).types.join(' · '),shapeFor(nodes.get(node).types)].filter(Boolean).join(' — ') : '';
    if (!graph) return;
    const neighbors = new Set([node]);
    if (node) for (const link of data.links) {
      if (link.from === node) neighbors.add(link.to);
      if (link.to === node) neighbors.add(link.from);
    }
    const bright = new Set();
    for (const link of data.links) if (highlighted(link)) {bright.add(link.from);bright.add(link.to);}
    for (const caption of captions.children) {
      const id = caption.dataset.id;
      const isEdge = caption.className === 'edgecaption';
      const focused = isEdge ? edges.get(id)===edge || (node && highlighted(edges.get(id))) : node && (id===node || bright.has(id));
      if (!isEdge) caption.style.opacity = !node || neighbors.has(id) ? '1' : '0';
      caption.dataset.focus = focused ? 'selected' : 'normal';
      caption.dataset.dim = Boolean((node || edge || dimension.value) && !focused &&
        (isEdge ? !highlighted(edges.get(id)) || edge : !bright.has(id) || edge));
    }
    positionCaptions();
    graph.linkVisibility(l=>!node || (l.from===node || l.to===node))
      .linkColor(l=>l===edge ? '#ffc482' : highlighted(l) ? '#91e6ce' : '#354149')
      .linkWidth(l=>l===edge ? 2.8 : highlighted(l) ? 1.5 : 0.7);
    cancelAnimationFrame(frame);
    const fading = [];
    for (const n of data.nodes) {
      const target = !node || neighbors.has(n.id) ? 1 : 0;
      n.alpha ??= 1;
      if (n.alpha !== target) fading.push({n,start:n.alpha,target});
    }
    const color = n => {
      const rgb = n.id===node ? '255,196,130' : (!node && !dimension.value || bright.has(n.id) || neighbors.has(n.id)) ? '145,230,206' : '70,86,95';
      return 'rgba('+rgb+','+n.alpha+')';
    };
    graph.nodeVisibility(n=>!node || neighbors.has(n.id) || n.alpha>0);
    const began = performance.now();
    function paint(now) {
      const t = Math.min(1,(now-began)/320);
      for (const {n,start,target} of fading) n.alpha = start+(target-start)*t;
      graph.nodeColor(n=>color(n));
      if (fading.length && t<1) frame=requestAnimationFrame(paint);
      else graph.nodeVisibility(n=>n.alpha>0);
    }
    paint(began);
  }
  function front() {
    if (!graph) return;
    const target = focus?.target ?? {x:0,y:0,z:0};
    const aspectFit = Math.max(1,stage.clientHeight/Math.max(1,stage.clientWidth));
    const distance = focus
      ? (focus.radius+12)*aspectFit/Math.tan(graph.camera().fov*Math.PI/360) + 0.4*focus.radius
      : (activeMap()===example ? 390 : 260)*aspectFit;
    graph.cameraPosition({...target,z:target.z+distance},target,0);
  }
  function display() {
    let message = '';
    try {
      if (source.value==='current' && !current) throw Error(problem || 'Send a message in Chat to create a map, or select Example map.');
      data = graphData(activeMap());
      if (!data.nodes.length) message = 'This map has no nodes yet.';
    } catch (error) { data = {nodes:[],links:[]}; message = error.message; }
    arrange = createLayout(data);
    byId('savemap').disabled = !activeMap();
    nodes = new Map(data.nodes.map(n=>[n.id,n]));
    edges = new Map(data.links.map(r=>[r.id,r]));
    dimension.replaceChildren(option('All dimensions',''), ...[...new Set(data.links.flatMap(r=>r.dimensions))].sort().map(d=>option(d,d)));
    pick.replaceChildren(option('Overview',''), ...data.nodes.map(n=>option(n.label,'n:'+n.id)),
      ...data.links.map(r=>option(nodes.get(r.from).label+' '+r.verb+' '+nodes.get(r.to).label+' ['+r.id+']','r:'+r.id)));
    status.textContent = [message || data.nodes.length+' nodes · '+data.links.length+' relations',engineError].filter(Boolean).join(' — ');
    captions.replaceChildren(...data.links.map(link=>{
      const caption = label(link.verb);
      caption.className = 'edgecaption';
      caption.dataset.id = link.id;
      return caption;
    }), ...data.nodes.map(nodeCaption));
    applyDepth();
    if (graph) front();
    refresh();
  }
  function applyDepth() {
    focus = arrange(selectedNode(),Number(byId('depth').value));
    if (graph) graph.graphData({...data});
    positionCaptions();
  }
  async function open() {
    active = true;
    if (graph) {graph.resumeAnimation();return;}
    if (loading) return;
    loading = true;
    try {
      const Engine = await loadEngine();
      graph = new Engine(stage,{controlType:'orbit'})
        .width(Math.max(1,stage.clientWidth)).height(Math.max(1,stage.clientHeight))
        .backgroundColor('#101317').showNavInfo(false).enableNodeDrag(false)
        .nodeRelSize(5.2).nodePositionUpdate(applyNodeShape)
        .linkPositionUpdate((_object,{start,end},link)=>{
          // The pinned engine calculates the Bezier path before this callback.
          link.labelPoint = link.__curve?.getPoint(0.5) ??
            {x:(start.x+end.x)/2,y:(start.y+end.y)/2,z:(start.z+end.z)/2};
        })
        .linkOpacity(0.7).cooldownTicks(1).nodeLabel(()=> '').linkLabel(l=>label(l.verb))
        .linkCurvature(l=>l.curve).linkDirectionalArrowLength(5.5).linkDirectionalArrowRelPos(0.82)
        .onNodeClick(n=>select('n:'+n.id)).onLinkClick(l=>select('r:'+l.id)).onBackgroundClick(()=>select(''));
      engineError = '';
      graph.controls().addEventListener('change',positionCaptions);
      const controls = graph.controls();
      let gesture = false, moved = false;
      controls.addEventListener('start',()=>{gesture=true;moved=false;clearTimeout(cameraTimer);});
      controls.addEventListener('change',()=>{if(gesture) moved=true;});
      controls.addEventListener('end',()=>{
        gesture=false;
        if (moved) cameraTimer=setTimeout(()=>navigation.push(),120);
      });
      graph.onEngineStop(positionCaptions);
      const before = viewState();
      display();
      pick.value=before.selected;dimension.value=before.dimension;applyDepth();front();refresh();
      navigation.replace();
      if (!active) graph.pauseAnimation();
    } catch(error) {
      engineError = error.message+' You can still use the inspector.';
      status.textContent = engineError;
    }
    finally { loading = false; }
  }
  function select(value) {
    const hadFocus = Boolean(focus);
    pick.value=value;
    applyDepth();
    if (focus || hadFocus) front();
    refresh();
    navigation.push();
  }
  new ResizeObserver(()=>{if(graph && stage.clientWidth && stage.clientHeight) {
    graph.width(stage.clientWidth).height(stage.clientHeight);
    positionCaptions();
  }}).observe(stage);
  byId('depth').oninput=()=>{applyDepth();if (focus) front();};
  byId('depth').onchange=()=>navigation.push();
  dimension.onchange=()=>{refresh();navigation.push();};
  pick.onchange=()=>select(pick.value);
  source.value = saved?.source || 'example';
  const file = byId('mapfile'), message = byId('filemessage');
  byId('loadmap').onclick = () => file.click();
  file.onchange = async () => {
    const selected = file.files[0];
    if (!selected) return;
    try {
      const parsed = JSON.parse((await selected.text()).replace(/^\uFEFF/,''));
      graphData(parsed);
      imported = parsed;
      importOption.disabled = false;
      source.value = 'imported';
      explicitSource = true;
      display();
      navigation.push();
      message.textContent = 'Loaded '+selected.name;
    } catch (error) { message.textContent = 'Import failed. '+error.message; }
    finally {file.value = '';}
  };
  byId('savemap').onclick = () => {
    const map = activeMap();
    if (!map) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(map,null,2)+'\n'],{type:'application/json'}));
    const a = document.createElement('a');
    a.href=url; a.download='tria-'+source.value+'.json';
    a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  source.onchange = () => { explicitSource = true;display();navigation.push(); };
  byId('front').onclick=()=>{front();navigation.push();};
  display();
  navigation = viewHistory(viewState,restoreView);
  return {open,snapshot:()=>({source:source.value,explicitSource,imported}),close(){active=false;graph?.pauseAnimation();},update(answer){
    try {const map=readMap(answer);graphData(map);current=map;problem='';}
    catch(error){current=null;problem=error.message;}
    if (!explicitSource) source.value='current';
    if(source.value==='current') {display();navigation.replace();}
  }};
}
