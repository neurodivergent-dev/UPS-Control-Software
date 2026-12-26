import http from 'http';
let s={};
const line={workMode:'Line mode',inputVoltage:'230.6',inputFrequency:'50.0',outputVoltage:'220.3',outputFrequency:'50.0',outputCurrent:'0.9',outputLoadPercent:'023',batteryCapacity:'100',batteryVoltage:'27.2',batteryRemainTime:42,temperatureView:'29',buzzerCtrl:true,warnings:[],deviceName:'FSP Champ 1K',morphological:'On-line',ioPhase:'1/1',outputRatingVoltage:220,autoReboot:'[label.enable]',ecomode:'[label.disable]',converterMode:'[label.disable]'};
const f=(ms)=>{const d=new Date(Date.now()-ms),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`};
const H=3600e3;
const ev=[[90*H,'AC failure'],[90*H-23*60e3,'AC recovery'],[50*H,'Communication established'],[30*H,'AC failure'],[30*H-4*60e3,'AC recovery'],[5*H,'Battery test']];
http.createServer((q,r)=>{let b='';q.on('data',c=>b+=c);q.on('end',()=>{
 const u=new URL(q.url,'http://x'); console.log(q.url,b);
 if(u.pathname=='/set'){s=JSON.parse(u.searchParams.get('s'));return r.end('ok')}
 if(q.url.includes('reqMonitorData')){r.setHeader('content-type','application/json');return r.end(JSON.stringify({portName:'USB4A2C91',hostName:'STUDIO',version:'2.15',workInfo:{...line,...s}}))}
 if(q.url.includes('qryEventRecords')){r.setHeader('content-type','text/html');const e=[...(s.ev||ev)];if(/battery mode/i.test(s.workMode||''))e.push([6*60e3,'AC failure']);return r.end(e.map(([a,n],i)=>`<tr><td style="display: none;">${i+1}</td><td>${i}</td><td><img src="level3.png"></td><td>${f(a)}</td><td>${n}</td><td>x</td></tr>`).join(''))}
 if(q.url.includes('realTimeCtrl')){if(s.nologin)return r.end('nologin');const t=new URLSearchParams(b).get('type');if(t=='buzzerOFF')s.buzzerCtrl=false;if(t=='buzzerON')s.buzzerCtrl=true;if(t=='secondsTestStart'){s.workMode='Battery test mode';setTimeout(()=>delete s.workMode,10000)}return r.end('success')}
 r.end('success')})}).listen(25178,'127.0.0.1');
