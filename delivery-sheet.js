/* A small, self-contained Excel writer for one truck's receiving sheet. */
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./diagnostics.js') : root.CoilDiagnostics);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CoilDeliverySheet = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (diagnostics) {
  'use strict';
  const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const esc = value => String(value ?? '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
  const textCell = (ref, value, style=2) => `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${esc(value)}</t></is></c>`;
  function numberCell(ref, value) {
    const source=String(value ?? '').trim();
    if (!/^(?:\d+)(?:\.\d+)?$/.test(source) || !Number.isFinite(Number(source))) return `<c r="${ref}" s="2"/>`;
    return `<c r="${ref}" s="3"><v>${Number(source)}</v></c>`;
  }
  function excelDate(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return null;
    const time=Date.parse(date+'T00:00:00Z');
    return Number.isFinite(time) && new Date(time).toISOString().slice(0,10)===date ? time/86400000+25569 : null;
  }
  function buildWorkbook(delivery) {
    const bol=String(delivery?.bol ?? '').trim(),date=excelDate(delivery?.date);
    if (!bol) throw new Error('Enter the BOL number before exporting.');
    if (date===null) throw new Error('Choose a valid date received.');
    const rows=delivery?.rows;
    if (!Array.isArray(rows) || !rows.length) throw new Error('Add at least one coil before exporting.');
    const headers=['PO #','COIL ID #','NET LB','GROSS LB','FOOTAGE','COLOUR','BOL #','DATE REC.'];
    const sheetRows=[`<row r="1" ht="29" customHeight="1">${headers.map((value,i)=>textCell(String.fromCharCode(65+i)+'1',value,1)).join('')}</row>`];
    rows.forEach((coil,index)=>{
      const n=index+2;
      sheetRows.push(`<row r="${n}" ht="23" customHeight="1">`+
        textCell('A'+n,coil.partNo)+textCell('B'+n,coil.coilId)+
        numberCell('C'+n,coil.netLb)+numberCell('D'+n,coil.grossLb)+
        numberCell('E'+n,coil.lengthFt)+textCell('F'+n,coil.colour)+
        textCell('G'+n,bol)+`<c r="H${n}" s="4"><v>${date}</v></c></row>`);
    });
    const last=rows.length+1;
    const worksheet=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`+
      `<worksheet xmlns="${ns}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:H${last}"/>`+
      `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`+
      `<sheetFormatPr defaultRowHeight="20"/><cols>`+
      [[1,16],[2,29],[3,13],[4,13],[5,13],[6,25],[7,18],[8,16]].map(([n,width])=>`<col min="${n}" max="${n}" width="${width}" customWidth="1"/>`).join('')+
      `</cols><sheetData>${sheetRows.join('')}</sheetData><autoFilter ref="A1:H${last}"/>`+
      `<printOptions horizontalCentered="1"/><pageMargins left="0.35" right="0.35" top="0.55" bottom="0.55" header="0.2" footer="0.2"/>`+
      `<pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
    const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`+
      `<styleSheet xmlns="${ns}"><numFmts count="1"><numFmt numFmtId="164" formatCode="d-mmm-yyyy"/></numFmts>`+
      `<fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts>`+
      `<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF202020"/><bgColor indexed="64"/></patternFill></fill></fills>`+
      `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>`+
      `<border><left style="thin"><color rgb="FFB8B8B8"/></left><right style="thin"><color rgb="FFB8B8B8"/></right><top style="thin"><color rgb="FFB8B8B8"/></top><bottom style="thin"><color rgb="FFB8B8B8"/></bottom><diagonal/></border></borders>`+
      `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>`+
      `<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>`+
      `<xf numFmtId="0" fontId="1" fillId="1" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>`+
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>`+
      `<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`+
      `<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>`+
      `</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    const files=[
      ['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
      ['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="${ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Coil Receiving" sheetId="1" r:id="rId1"/></sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml',styles],['xl/worksheets/sheet1.xml',worksheet]
    ];
    return new Blob([diagnostics.zip(files)],{type:MIME});
  }
  function filename(delivery) {
    const safe=String(delivery.bol||'BOL').trim().replace(/[^a-z0-9_-]+/gi,'-').replace(/^-+|-+$/g,'').slice(0,45)||'BOL';
    return `Coil-Receiving-${safe}-${delivery.date}.xlsx`;
  }
  return {buildWorkbook,filename,MIME};
});
