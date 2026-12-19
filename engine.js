// Fictional roleplay state engine. No clinical prediction.
export const VERSION=3;
export const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const copy=x=>JSON.parse(JSON.stringify(x));
export const newProfile=(name='角色')=>({id:uid(),name,day:0,stage:'cycle',cycleDay:1,cycleLength:28,periodDays:5,known:false,symptoms:[],fetuses:[],visits:[],events:[],measurements:{weight:'',abdomen:'',fundal:'',bp:''},labor:0,postpartum:0});
export const fresh=()=>({version:VERSION,enabled:true,active:null,profiles:[],history:[],processed:[],autoRollback:true,floorFrames:[],snapshotPool:{},snapshotSeq:0});
export const phase=p=>p.stage==='cycle'?(p.cycleDay<=p.periodDays?'月经期':p.cycleDay<p.cycleLength-15?'卵泡期':p.cycleDay<=p.cycleLength-13?'排卵参考窗口':'黄体期'):p.stage==='labor'?['待产','第一产程','第二产程','第三产程'][p.labor]:p.stage==='postpartum'?'产后恢复':p.day<98?'孕早期':p.day<196?'孕中期':p.day<259?'孕晚期':p.day<294?'足月范围':'过期妊娠';
export const gest=p=>Math.floor(p.day/7)+'周+'+p.day%7+'天';
export const newFetus=()=>({id:uid(),position:'未检查',weight:'',heart:'',placenta:'',fluid:'',sex:'未知'});
export const checkpoint=(s,key)=>{s.history.push({key:String(key),profiles:copy(s.profiles),active:s.active});if(s.history.length>50)s.history.shift()};
export function restore(s,i){const h=s.history[i];if(!h)return;s.profiles=copy(h.profiles);s.active=h.active;s.history.splice(i);s.processed=[];s.floorFrames=[];s.snapshotPool={}}
export function advance(p,n){n=Math.max(0,Math.min(3650,Math.trunc(Number(n)||0)));if(p.stage==='cycle')p.cycleDay=(p.cycleDay-1+n)%Math.max(1,Math.trunc(p.cycleLength)||28)+1;else if(p.stage==='pregnancy'||p.stage==='labor')p.day+=n;else if(p.stage==='postpartum')p.postpartum+=n}
export function start(p,day=28,count=1){if(p.stage!=='cycle'){const previous=copy(p);delete previous.pregnancyArchive;(p.pregnancyArchive??=[]).push(previous)}p.symptoms=[];p.visits=[];p.events=[];p.measurements={weight:'',abdomen:'',fundal:'',bp:''};p.postpartum=0;p.stage='pregnancy';p.day=Math.max(0,Math.min(294,Math.trunc(Number(day)||0)));p.known=false;p.labor=0;p.fetuses=Array.from({length:Math.max(1,Math.min(8,Math.trunc(Number(count)||1)))},newFetus)}
export function nextLabor(p){if(p.stage==='pregnancy'){p.stage='labor';p.labor=0}else if(p.stage==='labor'){if(p.labor<3)p.labor++;else{p.stage='postpartum';p.postpartum=0}}}
export const visits=[['早孕','妊娠确认与建档'],['11–14周','早孕超声评估'],['18–22周','胎儿结构超声'],['24–28周','妊娠期糖尿病筛查'],['孕晚期','母胎状况与分娩准备']];
export const development=p=>p.day<35?'早期妊娠，发育情况需由剧情检查确认。':p.day<98?'主要器官结构形成并继续发育。':p.day<196?'胎儿生长，运动与感觉功能逐渐发展。':'胎儿持续增长，器官逐渐成熟。';
export function prompt(s){if(!s.enabled)return '';const visible=s.profiles.filter(p=>p.known);if(!visible.length)return '';return visible.map(p=>p.name+'：'+phase(p)+(p.stage==='pregnancy'||p.stage==='labor'?'，'+gest(p):'')+'；已知症状：'+(p.symptoms.join('、')||'未记录')).join('\n')+'\n仅用于虚构剧情。不要擅自推进时间、确定诊断或透露未知检查结果。'}
