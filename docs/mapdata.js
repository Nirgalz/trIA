import {example,examplePosition} from './example.js';
import {splitReply} from './reply.js';

export function readMap(answer) {
  const {json} = splitReply(answer);
  if (!json) throw Error('The latest reply has no JSON map.');
  return JSON.parse(json);
}

export function graphData(map) {
  if (map?.schemaVersion !== 'tria-map-v1' || !Array.isArray(map.nodes) || !Array.isArray(map.relations))
    throw Error('Expected nodes and relations from a tria-map-v1 map.');
  const ids = new Set();
  const nodes = map.nodes.map((n,i) => {
    if (!n || typeof n.id !== 'string' || !n.id || ids.has(n.id)) throw Error('Invalid or duplicate node ID.');
    ids.add(n.id);
    const types = Array.isArray(n.types) ? n.types.filter(t=>typeof t==='string') : [];
    if (map === example) {
      const [x,y,depth] = examplePosition(n.id);
      return {id:n.id,types,label:n.label,x,y,fx:x,fy:y,depth};
    }
    const angle = map.nodes.length > 24 ? i*Math.PI*(3-Math.sqrt(5)) : 2*Math.PI*i/map.nodes.length;
    const radius = map.nodes.length === 1 ? 0 : 70*(map.nodes.length > 24 ? Math.sqrt((i+1)/map.nodes.length) : 1);
    const x = radius*Math.sin(angle), y = radius*Math.cos(angle);
    return {id:n.id,types,label:String(n.label ?? n.id),x,y,fx:x,fy:y,depth:radius*0.45*Math.sin(angle*2+0.4)};
  });
  const groups = new Map(), edgeIds = new Set();
  const links = map.relations.map(r => {
    if (!r || typeof r.id !== 'string' || !r.id || edgeIds.has(r.id) || !ids.has(r.fromId) || !ids.has(r.toId))
      throw Error('Invalid relation ID or endpoint.');
    edgeIds.add(r.id);
    const link = {id:r.id,source:r.fromId,target:r.toId,from:r.fromId,to:r.toId,verb:String(r.verb ?? r.id),
      relationType:typeof r.relationType === 'string' ? r.relationType : null,
      dimensions:Array.isArray(r.dimensions) ? r.dimensions.filter(d=>typeof d==='string') : []};
    const pair = JSON.stringify([link.from,link.to].sort());
    if (!groups.has(pair)) groups.set(pair,[]);
    groups.get(pair).push(link);
    return link;
  });
  for (const group of groups.values()) group.forEach((link,i) => {
    const offset = (i-(group.length-1)/2)*0.45;
    link.curve = link.from===link.to ? 0.6+i*0.25 : offset*(link.from<link.to ? 1 : -1);
  });
  return {nodes,links};
}
