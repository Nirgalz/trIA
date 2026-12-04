// Fictional scenario. Each district runs a repair workshop and shares resources citywide.
const districts = ['Harbor','Willow','Orchard','Meadow','Market','Riverside','Hilltop','Garden','Station','Canal','Mill','Park'];
const roles = [
  ['hub','repair workshop','group'],['crew','repair crew','group'],['desk','intake desk','group'],
  ['library','tool library','system'],['store','parts store','system'],['couriers','courier team','group'],
  ['board','booking board','technical_object'],['guide','repair guide','semantic_node'],['learners','apprentice circle','group']
];
const services = [
  ['assembly','City repair assembly','group'],['fund','Shared equipment fund','system'],
  ['catalog','City parts catalogue','technical_object'],['school','Training cooperative','group'],
  ['dispatch','City dispatch desk','group']
];
const nodes = [], relations = [];
function node(id,label,type) { nodes.push({id,label,types:[type]}); }
function connect(fromId,verb,toId,dimensions,relationType=null) {
  relations.push({id:'r'+(relations.length+1),fromId,verb,toId,dimensions,relationType,period:null,evidence:[]});
}
for(const [id,title,type] of services) node(id,title,type);
for(const [i,district] of districts.entries()) {
  const local = role => district+'-'+role;
  const nearby = (offset,role) => districts[(i+offset)%districts.length]+'-'+role;
  for(const [role,title,type] of roles) node(local(role),district+' '+title,type);
  const localEdges = [
    ['desk','books repairs on','board',['technical','organizational'],'communication'],
    ['board','publishes appointments for','crew',['organizational'],'communication'],
    ['hub','assigns jobs to','crew',['organizational'],'authorization'],
    ['desk','reports recurring failures to','hub',['semantic','organizational'],'communication'],
    ['library','lends tools to','crew',['technical','physical'],'transfer'],
    ['store','supplies parts to','crew',['physical'],'transfer'],
    ['crew','demonstrates repairs to','learners',['technical','experiential'],'communication'],
    ['crew','lends instruments to','learners',['physical'],'transfer'],
    ['learners','suggest clarifications to','guide',['semantic','experiential'],null],
    ['guide','informs the work of','crew',['technical','semantic'],null],
    ['couriers','deliver spare parts to','store',['physical'],'transfer']
  ];
  for(const [a,verb,b,dims,type] of localEdges) connect(local(a),verb,local(b),dims,type);
  connect(local('hub'),'delegates a representative to','assembly',['organizational','social'],'authorization');
  connect('fund','funds equipment for',local('library'),['organizational','technical'],'transfer');
  connect(local('store'),'publishes stock levels in','catalog',['technical','semantic'],'communication');
  connect('school','offers training to',local('learners'),['experiential','social'],null);
  connect('dispatch','coordinates routes with',local('couriers'),['organizational','physical'],'communication');
  connect(local('couriers'),'collect parts from',nearby(1,'store'),['physical'],'transfer');
  connect(local('library'),'shares specialist tools with',nearby(4,'library'),['technical','social'],'transfer');
  if (i%3===0) connect(local('learners'),'test revised instructions with',nearby(2,'crew'),['experiential','semantic'],'communication');
}
connect('assembly','approves purchases from','fund',['organizational'],'authorization');
connect('catalog','publishes availability to','dispatch',['technical','semantic'],'communication');
export const example = {schemaVersion:'tria-map-v1', language:'en',mapDate:null,
  question:'How do twelve districts keep a shared repair network running?',period:null,observerId:null,
  subjectId:'assembly',focalPotentialityId:null,nodes,relations,needs:[],potentialities:[],scenarios:[],
  decisions:[],actualizations:[],openQuestions:[]};

// Positions belong to this example view. The exported analytical record contains no coordinates.
export function examplePosition(id) {
  const [district,role] = id.split('-');
  let i = districts.indexOf(district);
  if(i<0) {
    i=services.findIndex(s=>s[0]===id);
    const angle=i*2*Math.PI/services.length;
    return [26*Math.cos(angle),26*Math.sin(angle),12];
  }
  const group=i*2*Math.PI/districts.length, slot=roles.findIndex(r=>r[0]===role);
  const angle=slot*2*Math.PI/roles.length;
  return [100*Math.cos(group)+18*Math.cos(angle),100*Math.sin(group)+18*Math.sin(angle),16*Math.sin(angle+group)];
}
