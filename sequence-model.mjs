import {setOne,courseSets,sequenceQuestions,getSequenceSet,getSequenceQuestion,questionSet} from './sequence.mjs?v=reading-kana-1';
import {transferCleared} from './transfer-model.mjs?v=reading-kana-1';
export const freshSequence=()=>({version:1,step:0,read:{},known:{},answers:{},help:{},heard:false,transcript:false});
export function sanitizeSequence(raw,set=setOne) {
 const s=freshSequence();if(!raw||raw.version!==1)return s;
 if(Number.isInteger(raw.step))s.step=Math.max(0,Math.min(5,raw.step));
 for(const i of [0,1,2])if(raw.read?.[i]===true)s.read[i]=true;
 for(let i=0;i<set.words.length;i++)if(raw.known?.[i]===true)s.known[i]=true;
 s.heard=raw.heard===true;s.transcript=raw.transcript===true;
 for(const q of [...set.apply,...set.listen,...set.recall]){
  if(raw.help?.[q.id]===true)s.help[q.id]=true;
  const a=raw.answers?.[q.id];if(!a||!Number.isInteger(a.choice)||a.choice< -1||a.choice>=q.options.length)continue;
  const first=Number.isInteger(a.first)&&a.first>=-1&&a.first<q.options.length?a.first:a.choice;
  s.answers[q.id]={choice:a.choice,first,firstHelp:!!a.firstHelp,help:!!a.help,attempts:Math.max(1,Math.min(10000,Number.isInteger(a.attempts)?a.attempts:1)),needsReview:!!a.needsReview||first!==q.answer||a.choice!==q.answer};
 }
 return s;
}
export function sequenceRecord(state,id=state.activeSet){
 const set=getSequenceSet(id);
 if(set.id===setOne.id)return state.sequence;
 return state.sequences[set.id]||(state.sequences[set.id]=freshSequence());
}
export function answerSequence(s,id,choice){
 const q=getSequenceQuestion(id);if(!q||!Number.isInteger(choice)||choice< -1||choice>=q.options.length)return false;
 const a=s.answers[id],help=!!s.help[id]||(q.skill.startsWith('청해')&&(s.transcript||!s.heard));
 s.answers[id]={choice,first:a?.first??choice,firstHelp:a?.firstHelp??help,help,attempts:Math.min(10000,(a?.attempts||0)+1),needsReview:!!a?.needsReview||choice!==q.answer};return true;
}
export function sequenceStats(s,set=setOne){
 const main=[...set.apply,...set.listen],all=[...main,...set.recall],answered=main.filter(q=>s.answers[q.id]),read=[0,1,2].filter(i=>s.read[i]).length;
 const totalAnswered=all.filter(q=>s.answers[q.id]).length;
 const complete=set.kind==='checkpoint'?totalAnswered===all.length:read===3&&(set.originalNumber?answered.length===main.length:totalAnswered===all.length);
 return {read,answered:answered.length,total:main.length,totalQuestions:all.length,totalAnswered,totalCorrect:all.filter(q=>s.answers[q.id]?.choice===q.answer).length,correct:answered.filter(q=>s.answers[q.id].choice===q.answer).length,firstCorrect:answered.filter(q=>s.answers[q.id].first===q.answer).length,helped:answered.filter(q=>s.answers[q.id].firstHelp).length,complete,review:all.filter(q=>s.answers[q.id]?.needsReview&&s.answers[q.id]?.choice!==q.answer),recall:set.recall.filter(q=>s.answers[q.id]).length};
}
export function answerCourseQuestion(state,id,choice){
 const owner=questionSet(id),q=getSequenceQuestion(id);
 if(!owner||owner.id!==state.activeSet)return false;
 if(!answerSequence(sequenceRecord(state),id,choice))return false;
 // A spaced review is another attempt at the original question, not a second unresolved error.
 if(q.sourceId&&q.sourceSetId){
  const original=sequenceRecord(state,q.sourceSetId);
  const current=sequenceRecord(state);
  if(current.answers[id].help)original.help[q.sourceId]=true;else delete original.help[q.sourceId];
  if(sourceIsListening(q.sourceId)){original.heard=original.heard||current.heard;original.transcript=original.transcript||current.transcript;}
  answerSequence(original,q.sourceId,choice);
 }
 return true;
}
export function sequenceReview(state){return courseSets.flatMap(set=>sequenceStats(set.id===setOne.id?state.sequence:state.sequences[set.id]||freshSequence(),set).review.filter(q=>!q.sourceId&&!transferCleared(state,q.id)).map(q=>({...q,setId:set.id,setNumber:set.number})));}
export function courseStats(state){const items=courseSets.map(set=>({set,stats:sequenceStats(set.id===setOne.id?state.sequence:state.sequences[set.id]||freshSequence(),set)}));return {items,completed:items.filter(x=>x.stats.complete).length,answered:items.reduce((n,x)=>n+x.stats.answered+x.stats.recall,0),total:sequenceQuestions.length,review:sequenceReview(state)};}

function sourceIsListening(id){return getSequenceQuestion(id)?.skill.startsWith('청해');}
