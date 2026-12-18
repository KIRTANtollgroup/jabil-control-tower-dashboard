const fs=require('fs');
const d='C:/Users/User/Downloads';
const files=fs.readdirSync(d).filter(f=>/(JABIL|Jabil|Inbound|Outbound)/i.test(f) && /\.(xlsx|csv)$/i.test(f));
for(const f of files){
  const p=d+'/'+f;
  const s=fs.statSync(p);
  console.log(f+' | '+s.size+' bytes | '+new Date(s.mtime).toISOString());
}
const out=d+'/JABIL_Outbound_Tracker_NOV  & DEC  2026_(Main Tracker Nov & Dec) (1).csv';
if(fs.existsSync(out)){
  const lines=fs.readFileSync(out,'utf8').split('\n');
  console.log('\nOUTBOUND LINES: '+lines.length);
  console.log('HEADER: '+lines[0]);
  console.log('ROW1: '+lines[1].slice(0,500));
}
