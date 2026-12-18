const fs=require('fs');
function parseCSV(t){
  const rows=[]; let row=[], cur='', q=false;
  for(let i=0;i<t.length;i++){
    const c=t[i];
    if(q){ if(c==='"'){ if(t[i+1]==='"'){cur+='"';i++;} else q=false; } else cur+=c; }
    else if(c==='"') q=true;
    else if(c===','){ row.push(cur); cur=''; }
    else if(c==='\n'){ row.push(cur.replace(/\r$/,'')); rows.push(row); row=[]; cur=''; }
    else if(c!=='\r') cur+=c;
  }
  if(cur.length!==0||row.length>0){ row.push(cur); rows.push(row); }
  return rows;
}
function clean(v){ return v==null?'':String(v).trim(); }
const d='C:/Users/User/Downloads';
const ibRaw=parseCSV(fs.readFileSync(d+'/2026 Dec- Jabil Inbound Shipment Tracker -DEC(Inbound Tracker DEC) (1).csv','utf8')).filter(r=>r.some(x=>String(x).trim()));
let hi=-1; for(let i=0;i<Math.min(10,ibRaw.length);i++){ if(ibRaw[i][0]&&ibRaw[i][0].trim().toUpperCase()==='OUTSTANDING DAYS'){hi=i;break;} }
const ibHead=ibRaw[hi].map(h=>clean(h));
const inbound=ibRaw.slice(hi+1).filter(r=>r.some(x=>String(x).trim())).map(r=>{
  const o={}; ibHead.forEach((h,i)=>{ o[h]=clean(r[i]); });
  return o;
});
const obRaw=parseCSV(fs.readFileSync(d+'/JABIL_Outbound_Tracker_NOV  & DEC  2026_(Main Tracker Nov & Dec) (1).csv','utf8')).filter(r=>r.some(x=>String(x).trim()));
const obHead=obRaw[0].map(h=>clean(h));
const outbound=obRaw.slice(1).filter(r=>r.some(x=>String(x).trim())).map(r=>{
  const o={}; obHead.forEach((h,i)=>{ o[h]=clean(r[i]); });
  return o;
});
const DATA_JSON='window.__JABIL_DATA__='+JSON.stringify({inbound,outbound},null,2)+';';
fs.writeFileSync('C:/Users/User/jabil-control-tower/data.js',DATA_JSON);
console.log('inbound',inbound.length,'outbound',outbound.length,'written data.js');
