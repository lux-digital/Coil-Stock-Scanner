const assert=require('node:assert/strict');
const {buildWorkbook,filename,MIME}=require('../delivery-sheet.js');

async function entries(blob) {
  const data=Buffer.from(await blob.arrayBuffer()),parts=new Map();
  for(let at=0;at<data.length;){
    if(data.readUInt32LE(at)!==0x04034b50)break;
    const size=data.readUInt32LE(at+18),nameLength=data.readUInt16LE(at+26),extra=data.readUInt16LE(at+28);
    const name=data.subarray(at+30,at+30+nameLength).toString('utf8');
    const start=at+30+nameLength+extra;
    parts.set(name,data.subarray(start,start+size).toString('utf8'));
    at=start+size;
  }
  return parts;
}

(async()=>{
  const delivery={bol:'006017 & West',date:'2026-12-01',rows:[
    {partNo:'L2386V',coilId:'0260625018-010-1',netLb:'8576',grossLb:'8819',lengthFt:'2264',colour:'Kona'},
    {partNo:'L<2386',coilId:'0002',netLb:'',grossLb:'8995',lengthFt:'',colour:'Knotty & Cedar'}
  ]};
  const blob=buildWorkbook(delivery);
  assert.equal(blob.type,MIME);
  assert.equal(filename(delivery),'Coil-Receiving-006017-West-2026-12-01.xlsx');
  const parts=await entries(blob),sheet=parts.get('xl/worksheets/sheet1.xml');
  assert.ok(parts.has('[Content_Types].xml'));
  assert.match(sheet,/<dimension ref="A1:H3"\/>/);
  assert.match(sheet,/<c r="A2" s="2" t="inlineStr"><is><t xml:space="preserve">L2386V<\/t><\/is><\/c>/);
  assert.match(sheet,/<c r="C2" s="3"><v>8576<\/v><\/c>/);
  assert.match(sheet,/<c r="C3" s="2"\/>/);
  assert.match(sheet,/<c r="B3" s="2" t="inlineStr"><is><t xml:space="preserve">0002<\/t><\/is><\/c>/);
  assert.match(sheet,/<c r="A3"[^>]*>.*?L&lt;2386<\/t>/);
  assert.match(sheet, /Knotty &amp; Cedar/);
  assert.equal((sheet.match(/006017 &amp; West/g)||[]).length,2);
  assert.equal((sheet.match(/<c r="H[23]" s="4"><v>\d+<\/v><\/c>/g)||[]).length,2);
  assert.match(sheet,/<autoFilter ref="A1:H3"\/>/);
  assert.throws(()=>buildWorkbook({...delivery,bol:' '}),/BOL/);
  assert.throws(()=>buildWorkbook({...delivery,rows:[]}),/coil/);
  assert.throws(()=>buildWorkbook({...delivery,date:'2026-02-30'}),/valid date/);
  const many=await entries(buildWorkbook({...delivery,rows:Array.from({length:150},(_,i)=>({...delivery.rows[0],coilId:String(i)}))}));
  assert.match(many.get('xl/worksheets/sheet1.xml'),/<dimension ref="A1:H151"\/>/);
  console.log('Delivery Excel checks passed');
})().catch(error=>{console.error(error);process.exitCode=1;});
