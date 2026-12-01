import {setOne as originalSetOne,sequencePhrases as firstPhrases} from './sequence-one.mjs';
import {additionalSets,additionalPhrases,additionalGlosses} from './course-extra.mjs';
import {expandedLessons,checkpoints,expandedPhrases,expandedGlosses} from './course-expansion.mjs?v=reading-kana-1';
export const legacySets=[{...originalSetOne,number:1,phase:0,level:'읽기 기반',audioSeconds:23},...additionalSets];
const bands=[
 {title:'읽기 기반 · 말로 아는 일본어를 글로',goal:'기본 문형, 한자와 어휘, 일정·상태·조건을 연결해요.',level:'읽기 기반'},
 {title:'N3 연결 · 문장의 관계와 상황',goal:'이유·추측·변화·입장과 문장의 연결을 구분해요.',level:'N3 연결'},
 {title:'N2 확장 · 근거와 관점',goal:'다양한 주제의 글과 업무 표현을 읽고 근거·범위·반론을 파악해요.',level:'N2 확장'},
 {title:'N1 심화 · 장문과 통합 이해',goal:'추상적인 장문, 필자의 태도, 두 글의 비교와 복합 조건을 통합해요.',level:'N1 심화'},
];
const lessonsByStage=bands.map((_,stage)=>[
 ...expandedLessons.filter(s=>s.stage===stage),
 ...legacySets.filter(s=>stage===0?s.number<=6:stage===2?s.number>=7&&s.number<=18:stage===3?s.number>=19:false).map(s=>({...s,stage,kind:'learn',originalNumber:s.number,grammarPoints:[s.grammar]}))
]);
function reviewSet(sources,stage,index){
 const id=`review-${stage+1}-${index+1}`;
 const clone=(q,slot)=>({...q,id:`${id}-${slot}`,sourceId:q.id,sourceSetId:sources.find(s=>[...s.apply,...s.listen,...s.recall].some(item=>item.id===q.id))?.id});
 const listenSource=sources[Math.min(2,sources.length-1)];
 const points=sources.flatMap(s=>s.grammarPoints||[s.grammar]);
 const words=sources.flatMap(s=>s.words.slice(0,2));
 const used=new Set();const uniqueWords=words.filter(w=>{if(used.has(w.term))return false;used.add(w.term);return true;}).slice(0,8);
 return {id,stage,kind:'review',version:1,title:`구간 복습 ${index+1} · 배운 내용을 다시 연결하기`,goal:'앞선 여섯 세트의 표현과 문법을 다시 구분하고, 오답의 근거를 확인해요.',sourceSetIds:sources.map(s=>s.id),steps:sources[0].steps,readingA:sources[0].readingA,readingGuide:sources[0].readingGuide,words:uniqueWords,grammar:points[0],grammarPoints:points,connector:sources.at(-1).connector,readingB:sources.at(-1).readingB,apply:sources.flatMap(s=>s.recall.slice(0,2)).map((q,i)=>clone(q,'a'+(i+1))),audio:listenSource.audio,transcript:listenSource.transcript,transcriptLines:listenSource.transcriptLines,listen:listenSource.listen.map((q,i)=>clone(q,'l'+(i+1))),recall:sources.slice(-3).map((s,i)=>clone(s.apply.find(q=>q.prompt),'r'+(i+1)))};
}
const ordered=[];
for(let stage=0;stage<bands.length;stage++){
 const lessons=lessonsByStage[stage];
 for(let i=0;i<lessons.length;i+=6){const group=lessons.slice(i,i+6);ordered.push(...group,reviewSet(group,stage,i/6));}
 ordered.push(checkpoints.find(s=>s.stage===stage));
}
export const courseSets=ordered.map((s,i)=>({...s,number:i+1,phase:s.stage,level:bands[s.stage].level}));
export const setOne=courseSets.find(s=>s.id==='bridge-01');
const setMap=new Map(courseSets.map(s=>[s.id,s]));
export const sequenceQuestions=courseSets.flatMap(s=>[...s.apply,...s.listen,...s.recall]);
const questionMap=new Map(sequenceQuestions.map(q=>[q.id,q]));
const owners=new Map(courseSets.flatMap(s=>[...s.apply,...s.listen,...s.recall].map(q=>[q.id,s])));
export const getSequenceSet=id=>setMap.get(id)||courseSets[0];
export const getSequenceQuestion=id=>questionMap.get(id);
export const questionSet=id=>owners.get(id);
export const sequencePhrases=[...firstPhrases,...additionalPhrases,...expandedPhrases];
export const courseGlosses={...additionalGlosses,...expandedGlosses};
export const roadmap=bands.map((b,phase)=>{const group=courseSets.filter(s=>s.phase===phase);return {...b,phase,tag:String(group[0].number).padStart(2,'0')+'—'+String(group.at(-1).number).padStart(2,'0'),learnCount:group.filter(s=>s.kind==='learn').length,reviewCount:group.filter(s=>s.kind==='review').length};});
export const courseTotals={sets:courseSets.length,learn:courseSets.filter(s=>s.kind==='learn').length,review:courseSets.filter(s=>s.kind==='review').length,checkpoints:checkpoints.length,words:new Set(courseSets.filter(s=>s.kind==='learn').flatMap(s=>s.words.map(w=>w.term))).size,grammar:new Set(courseSets.filter(s=>s.kind==='learn').flatMap(s=>s.grammarPoints.map(g=>g.pattern))).size,questions:sequenceQuestions.length};
