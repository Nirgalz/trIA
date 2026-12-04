// Keep the overview coordinates separate from the renderer's mutable positions.
export function createLayout(data) {
  const overview = new Map(data.nodes.map(n => [n.id, {x:n.fx, y:n.fy, z:n.depth}]));
  return function arrange(selected, depth) {
    const center = overview.get(selected);
    const neighbors = new Set();
    if (center) {
      for (const link of data.links) {
        if (link.from === selected) neighbors.add(link.to);
        if (link.to === selected) neighbors.add(link.from);
      }
      neighbors.delete(selected);
    }
    const ring = new Map([...neighbors].sort().map((id,i) => [id,i]));
    const radius = Math.max(28, ring.size * 21 / (2*Math.PI));
    for (const n of data.nodes) {
      let {x,y,z} = overview.get(n.id);
      if (ring.has(n.id)) {
        const angle = 2*Math.PI*ring.get(n.id)/ring.size;
        x = center.x + radius*Math.sin(angle);
        y = center.y + radius*Math.cos(angle);
        z = center.z + 0.18*radius*Math.sin(2*angle);
      }
      n.x = n.fx = x;
      n.y = n.fy = y;
      n.z = n.fz = z*depth;
    }
    return center && {target:{x:center.x,y:center.y,z:center.z*depth},radius:ring.size ? radius : 12};
  };
}
