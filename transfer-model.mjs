import {transferBank} from './transfer-bank.mjs?v=reading-kana-1';
import {getSequenceQuestion,questionSet,setOne} from './sequence.mjs?v=reading-kana-1';
export {transferBank};
const all=new Map(Object.values(transferBank).flat().map(q=>[q.id,q]));
export const getTransferQuestion=id=>all.get(id);
export const freshTransfer=()=>({answers:{},active:null});
const sourceAnswer=(state,id)=>{const set=questionSet(id);return set&&(set.id===setOne.id?state.sequence:state.sequences[set.id])?.answers[id];};
export function sanitizeTransfer(raw){
 const result=freshTransfer();if(!raw)return result;
 if(all.has(raw.active))result.active=raw.active;
 for(const [id,q]of all){const a=raw.answers?.[id];if(!a||!Number.isInteger(a.choice)||a.choice< -1||a.choice>3||!Number.isInteger(a.sourceAttempt)||a.sourceAttempt<1)continue;
  result.answers[id]={choice:a.choice,first:Number.isInteger(a.first)&&a.first>=-1&&a.first<=3?a.first:a.choice,attempts:Math.max(1,Math.min(10000,Number.isInteger(a.attempts)?a.attempts:1)),sourceAttempt:a.sourceAttempt,assisted:true};
 }
 return result;
}
export function transferCleared(state,id){
 const source=sourceAnswer(state,id);if(!source)return false;
 return (transferBank[id]||[]).some(q=>{const a=state.transfer?.answers[q.id];return a?.sourceAttempt===source.attempts&&a.choice===q.answer;});
}
export function openTransfer(state,id,{next=false}={}){
 const source=sourceAnswer(state,id),variants=transferBank[id];
 if(!source||!variants?.length)return null;
 state.transfer??=freshTransfer();
 const active=all.get(state.transfer.active);
 let q=!next&&active?.sourceId===id?active:variants.find(q=>state.transfer.answers[q.id]?.sourceAttempt!==source.attempts);
 if(!q)q=variants.find(q=>state.transfer.answers[q.id]?.choice!==q.answer)||variants[0];
 state.transfer.active=q.id;return q;
}
export function answerTransfer(state,id,choice){
 const q=all.get(id),source=q&&sourceAnswer(state,q.sourceId);
 if(!q||state.transfer?.active!==id||!source||!Number.isInteger(choice)||choice< -1||choice>=q.options.length)return false;
 const prior=state.transfer.answers[id],same=prior?.sourceAttempt===source.attempts;
 state.transfer.answers[id]={choice,first:same?prior.first:choice,attempts:Math.min(10000,(same?prior.attempts:0)+1),sourceAttempt:source.attempts,assisted:true};
 return true;
}
export function currentTransferAnswer(state,id){const q=all.get(id),a=state.transfer?.answers[id];return q&&a?.sourceAttempt===sourceAnswer(state,q.sourceId)?.attempts?a:null;}
export function validateTransferState(state){
 for(const [id,a]of Object.entries(state.transfer.answers)){const q=all.get(id),source=q&&sourceAnswer(state,q.sourceId);if(!source||a.sourceAttempt>source.attempts)delete state.transfer.answers[id];}
 const active=all.get(state.transfer.active);if(!active||!sourceAnswer(state,active.sourceId))state.transfer.active=null;
}
