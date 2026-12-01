const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','delivery.js'),'utf8');
const storage=new Map();

function start() {
  const ids=new Map();let next=0,resets=0;
  class Element {
    constructor(){this.dataset={};this.children=[];this.listeners={};this.hidden=false;this.value='';this.textContent='';}
    addEventListener(name,fn){this.listeners[name]=fn;}
    append(...items){this.children.push(...items);}
    replaceChildren(...items){this.children=items;}
    setAttribute(){}
    focus(){}
  }
  const get=id=>{if(!ids.has(id))ids.set(id,new Element());return ids.get(id);};
  const window={CoilScannerBusy:()=>false,CoilResetForDelivery:()=>{resets++;}};
  const context={document:{getElementById:get,createElement:()=>new Element()},window,
    globalThis:{crypto:{randomUUID:()=>String(++next)}},
    localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)},
    alert:message=>{throw Error('Unexpected alert: '+message);},confirm:()=>true,
    Date,Math,JSON,Array,Object,String,Number,setTimeout,navigator:{},URL,Blob};
  vm.runInNewContext(source,context);
  const changeBol=value=>{get('deliveryBol').value=value;get('deliveryBol').listeners.input({target:{value}});};
  return {get,window,changeBol,resetCount:()=>resets,read:()=>JSON.parse(storage.get('coil-stock-deliveries-v1'))};
}

const first=start();
first.changeBol('006017');
const reading={partNo:'L2386V',coilId:'260625018-010-1',netLb:'8576',grossLb:'8819',lengthFt:'2264',colour:'Kona'};
const saved=first.window.CoilDelivery.addFromScan(reading);
assert.ok(saved.id);
assert.equal(first.get('deliveryCount').textContent,'1 coil');
first.window.CoilDelivery.addFromScan({...reading,netLb:'8600'},saved.id);
assert.equal(first.read().deliveries[0].rows[0].netLb,'8600');
first.window.CoilDelivery.addFromScan({...reading,netLb:'8700'});
assert.equal(first.get('deliveryCount').textContent,'1 coil');
assert.equal(first.read().deliveries[0].rows[0].netLb,'8700');
const originalId=first.window.CoilDelivery.activeId();
first.get('newDelivery').listeners.click();
assert.equal(first.get('deliveryCount').textContent,'0 coils');
assert.equal(first.get('deliveryBol').value,'');
assert.notEqual(first.window.CoilDelivery.activeId(),originalId);
assert.equal(first.read().deliveries.length,2);
assert.equal(first.resetCount(),1);
first.changeBol('007001');
first.window.CoilDelivery.addFromScan({...reading,coilId:'260625018-010-2'});
assert.equal(first.read().deliveries[0].rows.length,1);
assert.equal(first.read().deliveries[1].rows.length,1);
const reopened=start();
assert.equal(reopened.get('deliveryBol').value,'007001');
assert.equal(reopened.get('deliveryCount').textContent,'1 coil');
reopened.get('deliverySelect').listeners.change({target:{value:originalId}});
assert.equal(reopened.get('deliveryBol').value,'006017');
assert.equal(reopened.get('deliveryCount').textContent,'1 coil');
console.log('Delivery separation and recovery checks passed');
