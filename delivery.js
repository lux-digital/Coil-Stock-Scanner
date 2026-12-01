/* Delivery log and Excel actions. Only reviewed text values are stored on this phone. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const KEY='coil-stock-deliveries-v1';
  const FIELDS={partNo:'PO #',coilId:'Coil ID #',netLb:'Net LB',grossLb:'Gross LB',lengthFt:'Footage',colour:'Colour'};
  const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
  const id=()=>globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2);
  const empty=()=>({id:id(),bol:'',date:today(),rows:[]});
  let state;
  try {
    const saved=JSON.parse(localStorage.getItem(KEY)||'null');
    state=saved?.version===1&&Array.isArray(saved.deliveries)&&saved.deliveries.length?saved:{version:1,activeId:null,deliveries:[]};
  } catch(error) {state={version:1,activeId:null,deliveries:[]};}
  if (!state.deliveries.length) state.deliveries.push(empty());
  if (!state.deliveries.some(d=>d.id===state.activeId)) state.activeId=state.deliveries.at(-1).id;
  const current=()=>state.deliveries.find(d=>d.id===state.activeId);
  const say=message=>{$('deliveryStatus').textContent=message;};
  function save() {
    try {localStorage.setItem(KEY,JSON.stringify(state));say('Saved on this phone. Download the Excel sheet when the truck is complete.');return true;}
    catch(error) {say('Phone storage is unavailable. Download this sheet before closing the app.');return false;}
  }
  function summary(coil,index) {return `${index+1}. ${coil.coilId||'Coil ID missing'} · ${coil.partNo||'PO # missing'}`;}
  function renderRows() {
    const list=$('deliveryRows'),delivery=current();
    list.replaceChildren();
    $('deliveryCount').textContent=delivery.rows.length+' coil'+(delivery.rows.length===1?'':'s');
    $('deliveryEmpty').hidden=delivery.rows.length>0;
    $('downloadDelivery').disabled=!delivery.rows.length;
    $('shareDelivery').disabled=!delivery.rows.length;
    delivery.rows.forEach((coil,index)=>{
      const details=document.createElement('details');details.className='delivery-row';details.dataset.id=coil.id;
      const heading=document.createElement('summary');heading.textContent=summary(coil,index);details.append(heading);
      const fields=document.createElement('div');fields.className='delivery-row-fields';
      for(const [key,label] of Object.entries(FIELDS)){
        const wrap=document.createElement('div'),caption=document.createElement('label'),input=document.createElement('input');
        caption.textContent=label;input.setAttribute('aria-label',label+' for coil '+(index+1));
        input.dataset.field=key;input.value=coil[key]||'';
        input.type=['netLb','grossLb','lengthFt'].includes(key)?'number':'text';
        if(input.type==='number'){input.min='0';input.step='any';input.inputMode='decimal';}
        wrap.append(caption,input);fields.append(wrap);
      }
      const remove=document.createElement('button');remove.type='button';remove.className='secondary';remove.dataset.remove=coil.id;remove.textContent='REMOVE COIL';
      details.append(fields,remove);list.append(details);
    });
  }
  function renderHistory() {
    const select=$('deliverySelect');select.replaceChildren();
    for(const delivery of state.deliveries){
      const option=document.createElement('option');option.value=delivery.id;
      option.textContent=(delivery.bol?'BOL '+delivery.bol:'New delivery')+' · '+delivery.date+' · '+delivery.rows.length+' coils';
      select.append(option);
    }
    select.value=state.activeId;
  }
  function render() {
    const delivery=current();$('deliveryBol').value=delivery.bol;$('deliveryDate').value=delivery.date;
    renderHistory();renderRows();
  }
  function addFromScan(values,priorId=null) {
    const delivery=current();
    if(!delivery.bol.trim()){alert('Enter the BOL number for this truck first.');$('deliveryBol').focus();return null;}
    const coil=Object.fromEntries(Object.keys(FIELDS).map(key=>[key,String(values[key]??'').trim()]));
    if(!coil.coilId){alert('Check the label and enter the Coil ID before adding it to the truck.');$('coilId').focus();return null;}
    const missing=Object.entries(FIELDS).filter(([key])=>!coil[key]).map(([,name])=>name);
    if(missing.length&&!confirm('These sheet fields are blank: '+missing.join(', ')+'. Add this coil anyway?'))return null;
    const duplicate=delivery.rows.find(row=>row.coilId.trim().toUpperCase()===coil.coilId.toUpperCase()&&row.id!==priorId);
    if(duplicate&&!confirm('This Coil ID is already on this truck. Replace the saved row with these readings?'))return null;
    const original=delivery.rows.find(row=>row.id===priorId);
    const target=duplicate||original;
    if(target) Object.assign(target,coil);
    else delivery.rows.push({id:id(),...coil});
    if(duplicate&&original&&duplicate!==original) delivery.rows=delivery.rows.filter(row=>row!==original);
    save();renderHistory();renderRows();
    return {id:target?.id||delivery.rows.at(-1).id,replaced:!!target,count:delivery.rows.length};
  }
  function download(blob,name) {
    const url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download=name;document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  function workbook() {const delivery=current();return {blob:CoilDeliverySheet.buildWorkbook(delivery),name:CoilDeliverySheet.filename(delivery)};}
  $('deliveryBol').addEventListener('input',e=>{current().bol=e.target.value;save();renderHistory();});
  $('deliveryDate').addEventListener('change',e=>{current().date=e.target.value;save();renderHistory();});
  $('deliverySelect').addEventListener('change',e=>{
    if(window.CoilScannerBusy?.()){alert('Finish or stop the current scan before changing trucks.');renderHistory();return;}
    state.activeId=e.target.value;window.CoilResetForDelivery?.();save();render();
  });
  $('newDelivery').addEventListener('click',()=>{
    if(window.CoilScannerBusy?.()){alert('Finish or stop the current scan before starting another truck.');return;}
    if(current().rows.length&&!confirm('Start a new truck? This delivery stays saved on this phone. Download its Excel sheet before clearing phone data.'))return;
    if(!current().rows.length){current().bol='';current().date=today();}
    else {const next=empty();state.deliveries.push(next);state.activeId=next.id;}
    window.CoilResetForDelivery?.();save();render();$('deliveryBol').focus();
  });
  $('deliveryRows').addEventListener('input',e=>{
    const field=e.target.dataset.field;if(!Object.hasOwn(FIELDS,field))return;
    const row=current().rows.find(coil=>coil.id===e.target.closest('.delivery-row')?.dataset.id);
    if(!row)return;row[field]=e.target.value;
    const index=current().rows.indexOf(row);e.target.closest('.delivery-row').querySelector('summary').textContent=summary(row,index);
    save();
  });
  $('deliveryRows').addEventListener('click',e=>{
    const rowId=e.target.dataset.remove;if(!rowId||!confirm('Remove this coil from the delivery?'))return;
    current().rows=current().rows.filter(row=>row.id!==rowId);save();renderHistory();renderRows();
  });
  $('downloadDelivery').addEventListener('click',()=>{
    try {const {blob,name}=workbook();download(blob,name);say('Excel sheet downloaded. You can share it from your phone’s Files app.');}
    catch(error) {alert(error.message);if(!current().bol.trim())$('deliveryBol').focus();}
  });
  $('shareDelivery').addEventListener('click',async()=>{
    try {
      const {blob,name}=workbook();
      const file=typeof File==='function'?new File([blob],name,{type:CoilDeliverySheet.MIME}):null;
      let canShare=false;
      try {canShare=!!file&&!!navigator.share&&!!navigator.canShare?.({files:[file]});}catch(error) {}
      if(canShare){
        try {await navigator.share({files:[file],title:'Coil receiving — BOL '+current().bol});say('Excel sheet shared.');}
        catch(error) {if(error.name!=='AbortError'){download(blob,name);say('Sharing was unavailable; the Excel sheet was downloaded instead.');}}
      } else {download(blob,name);say('File sharing is unavailable here; the Excel sheet was downloaded instead.');}
    } catch(error) {alert(error.message);if(!current().bol.trim())$('deliveryBol').focus();}
  });
  render();save();
  window.CoilDelivery={addFromScan,activeId:()=>state.activeId};
})();
