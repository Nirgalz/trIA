// Build each solid once using the geometry and attribute classes of the active renderer.
const solids = new Map();
const shapes = new Map([
  ['individual','sphere'], ['group','cube'], ['technical_object','cylinder'],
  ['system','octahedron'], ['semantic_node','tetrahedron']
]);

export function shapeFor(types) {
  for (const type of types) if (shapes.has(type)) return shapes.get(type);
  return 'sphere';
}

function solid(shape, template) {
  let vertices, faces;
  if (shape === 'cube') {
    vertices = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
    faces = [[0,1,2,3],[4,5,6,7],[0,1,5,4],[2,3,7,6],[1,2,6,5],[0,3,7,4]];
  } else if (shape === 'octahedron') {
    vertices = [[1.6,0,0],[0,1.6,0],[-1.6,0,0],[0,-1.6,0],[0,0,1.6],[0,0,-1.6]];
    faces = [[0,1,4],[1,2,4],[2,3,4],[3,0,4],[0,1,5],[1,2,5],[2,3,5],[3,0,5]];
  } else if (shape === 'tetrahedron') {
    vertices = [[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]];
    faces = [[0,1,2],[0,1,3],[0,2,3],[1,2,3]];
  } else {
    vertices = []; faces = [];
    const sides = 16;
    for (const y of [-1,1]) for (let i=0;i<sides;i++) {
      const a=i*2*Math.PI/sides;
      vertices.push([1.2*Math.cos(a),y,1.2*Math.sin(a)]);
    }
    const ring = Array.from({length:sides},(_,i)=>i);
    faces.push(ring,ring.map(i=>i+sides));
    for (const i of ring) {
      const j=(i+1)%sides;
      faces.push([i,j,j+sides,i+sides]);
    }
  }
  const positions = [];
  for (const face of faces) for(let i=1;i<face.length-1;i++) {
    const [a,b,c] = [vertices[face[0]],vertices[face[i]],vertices[face[i+1]]];
    const [x,y,z] = b.map((v,j)=>v-a[j]), [u,v,w] = c.map((val,j)=>val-a[j]);
    const outward = a[0]*(y*w-z*v)+a[1]*(z*u-x*w)+a[2]*(x*v-y*u);
    for(const vertex of outward>0 ? [a,b,c] : [a,c,b]) positions.push(...vertex.map(k=>k*4.6));
  }
  const geometry = template.clone();
  geometry.clearGroups();
  geometry.setIndex(null);
  for (const name of Object.keys(geometry.attributes)) geometry.deleteAttribute(name);
  const Attribute = template.getAttribute('position').constructor;
  geometry.setAttribute('position',new Attribute(new Float32Array(positions),3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}

export function applyNodeShape(mesh,coords,node) {
  const shape = shapeFor(node.types);
  if (shape === 'sphere') return;
  if (!solids.has(shape)) solids.set(shape,solid(shape,mesh.geometry));
  mesh.geometry = solids.get(shape);
}
