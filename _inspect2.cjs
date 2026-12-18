const fs=require('fs');
function parseCSV(t){
  // robust quoted CSV parser
  const rows=[]; let row=[], cur='', q=false;
  for(let i=0;i<t.length;i++){
    const c=t[i];
    if(q){ if(c==='"'){ if(t[i+1]==='"'){cur+='"'; i++;} else q=false; } else cur+=c; }
    else if(c==='"') q=true;
    else if(c===','){ row.push(cur); cur=''; }
    else if(c==='\n'){ row.push(cur.replace(/\r$/,'')); rows.push(row); row=[]; cur=''; }
    else if(c==='\r'){ /* skip */ }
    else cur+=c;
  }
  if(cur.length||row.length){ row.push(cur); rows.push(row); }
  return rows;
}
function num(v){ if(v==null) return 0; const n=parseFloat(String(v).replace(/[, ]/g,'')); return isNaN(n)?0:n; }
function dist(map,key){ map[key]=(map[key]||0)+1; }

const inPath='C:/Users/User/Downloads/2026 Dec- Jabil Inbound Shipment Tracker -DEC(Inbound Tracker DEC) (1).csv';
const outPath='C:/Users/User/Downloads/JABIL_Outbound_Tracker_NOV  & DEC  2026_(Main Tracker Nov & Dec) (1).csv';

const ibRows=parseCSV(fs.readFileSync(inPath,'utf8')).filter(r=>r.some(c=>String(c).trim()));
console.log('INBOUND total non-empty rows incl titles:', ibRows.length);
// header is row index with OUTSTANDING DAYS at col0
let hi=-1;
for(let i=0;i<Math.min(10,ibRows.length);i++){ if(ibRows[i][0].trim().toUpperCase()==='OUTSTANDING DAYS'){ hi=i; break; } }
console.log('HEADER ROW INDEX:', hi);
const header=ibRows[hi].map(h=>String(h).trim());
console.log('HEADER ('+header.length+' cols):');
header.forEach((h,i)=>console.log('  '+i+': '+JSON.stringify(h)));
const data=ibRows.slice(hi+1).filter(r=>r.some(c=>String(c).trim()));
console.log('\nDATA ROWS:', data.length);
// column indices
const idx={}; header.forEach((h,i)=>idx[h.toUpperCase()]=i);
function col(r,name){ const i=idx[name.toUpperCase()]; return i==null?'':String(r[i]??'').trim(); }
console.log('\nSTATUS dist:', (()=>{const m={}; data.forEach(r=>dist(m,col(r,'STATUS')||'(blank)')); return m;})());
console.log('REMARK dist:', (()=>{const m={}; data.forEach(r=>dist(m,col(r,'REMARK')||'(blank)')); return m;})());
console.log('TYPE dist:', (()=>{const m={}; data.forEach(r=>dist(m,col(r,'TYPE')||'(blank)')); return m;})());
console.log('FCL/LCL dist:', (()=>{const m={}; data.forEach(r=>dist(m,col(r,'FCL/LCL')||'(blank)')); return m;})());
console.log('PALLET TYPE dist:', (()=>{const m={}; data.forEach(r=>dist(m,col(r,'PALLET TYPE')||'(blank)')); return m;})());
let totPlts=0, totCtns=0, totQty=0, totVal=0;
data.forEach(r=>{ totPlts+=num(col(r,'TOTAL PLTS')); totCtns+=num(col(r,'TOTAL CTNS')); totQty+=num(col(r,'QTY')); totVal+=num(col(r,'VALUE (RM)')); });
console.log('SUM TOTAL PLTS:', totPlts, ' TOTAL CTNS:', totCtns, ' QTY:', totQty, ' VALUE:', totVal);
console.log('SUPPLIERS sample:', (()=>{const m={}; data.forEach(r=>dist(m,col(r,'SUPPLIER')||'(blank)')); return Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,12);})());
console.log('ADDITIONAL REMARKS nonempty:', data.filter(r=>col(r,'ADDITIONAL REMARKS')).length);
console.log('PENDING SORTING count:', data.filter(r=>col(r,'REMARK').toUpperCase()==='PENDING SORTING').length);
console.log('OPEN count:', data.filter(r=>col(r,'STATUS').toUpperCase()==='OPEN').length);
console.log('CLOSED count:', data.filter(r=>col(r,'STATUS').toUpperCase()==='CLOSED').length);
console.log('CUSTOMS nonempty:', data.filter(r=>col(r,'CUSTOMS / FZ DECLARATION NO.')).length);
console.log('VEHICLE nonempty:', data.filter(r=>col(r,'VEHICLE NUMBER')).length);
console.log('SAMPLE ROW keys:', JSON.stringify(data[0].slice(0,10)));
console.log('ETA sample:', data.slice(0,5).map(r=>col(r,'ETA')));
console.log('ARRIVAL sample:', data.slice(0,5).map(r=>col(r,'ARRIVAL DATE')+' '+col(r,'ARRIVAL TIME')));

// OUTBOUND
const obRows=parseCSV(fs.readFileSync(outPath,'utf8')).filter(r=>r.some(c=>String(c).trim()));
console.log('\n==== OUTBOUND ====');
console.log('total rows incl header:', obRows.length);
const oh=obRows[0].map(h=>String(h).trim());
console.log('HEADER ('+oh.length+' cols):');
oh.forEach((h,i)=>console.log('  '+i+': '+JSON.stringify(h)));
const odata=obRows.slice(1).filter(r=>r.some(c=>String(c).trim()));
console.log('DATA ROWS:', odata.length);
const oidx={}; oh.forEach((h,i)=>oidx[h.toUpperCase()]=i);
function ocol(r,name){ const i=oidx[name.toUpperCase()]; return i==null?'':String(r[i]??'').trim(); }
console.log('Critical dist:', (()=>{const m={}; odata.forEach(r=>dist(m,ocol(r,'Critical SPQ / DNL Criteria')||'(blank)')); return m;})());
console.log('EMS dist:', (()=>{const m={}; odata.forEach(r=>dist(m,ocol(r,'EMS / Customer')||'(blank)')); return m;})());
console.log('Mode dist:', (()=>{const m={}; odata.forEach(r=>dist(m,ocol(r,'Shipment Mode')||'(blank)')); return m;})());
console.log('PGI dist:', (()=>{const m={}; odata.forEach(r=>dist(m,ocol(r,'Order Status PGI')||'(blank)')); return m;})());
console.log('Goods dist:', (()=>{const m={}; odata.forEach(r=>dist(m,ocol(r,'Goods Collected').toUpperCase()||'(blank)')); return m;})());
console.log('Staged dist:', (()=>{const m={}; odata.forEach(r=>dist(m,ocol(r,'Staged Location')||'(blank)')); return m;})());
let op=0,oc=0; odata.forEach(r=>{op+=num(ocol(r,'PLTS QTY')); oc+=num(ocol(r,'CTN QTY'));});
console.log('SUM PLTS QTY:',op,' CTN QTY:',oc);
console.log('K2 missing count:', odata.filter(r=>!ocol(r,'Declaration Form (K2)')).length);
console.log('K2 sample:', odata.slice(0,3).map(r=>ocol(r,'Declaration Form (K2)')));
console.log('Remarks nonempty:', odata.filter(r=>ocol(r,'Remarks')).length);
console.log('DOCUMENT dist:', (()=>{const m={}; odata.forEach(r=>dist(m,ocol(r,'DOCUMENT').toUpperCase()||'(blank)')); return m;})());
