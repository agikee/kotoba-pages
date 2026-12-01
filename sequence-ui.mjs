import {transferBank} from './transfer-bank.mjs?v=reading-kana-1';
import {roadmap,courseSets,courseTotals,setOne,getSequenceSet} from './sequence.mjs?v=reading-kana-1';
import {sequenceRecord,sequenceStats,courseStats} from './sequence-model.mjs?v=reading-kana-1';
import {japaneseReading} from './language.mjs?v=reading-kana-1';
const number=n=>String(n).padStart(2,'0');
export function storageNote(state,h){return `<details class="storage-info"><summary>${h.storageAvailable?'이 브라우저에 자동 저장 중':'저장을 사용할 수 없어요'}</summary><p>전체 코스의 학습 위치, 읽음 표시, 익숙한 단어, 첫 답과 최근 답, 청해 대본 사용을 저장해요.</p><p>같은 브라우저·같은 사이트 주소에서 이어집니다. 온라인 사이트와 로컬 앱은 서로 다른 기록이며, 다른 기기와 자동 동기화되지 않습니다. 사이트 데이터를 지우거나 비공개 창을 닫으면 기록이 사라질 수 있어요.</p><p>${state.savedAt?'최근 저장: '+new Date(state.savedAt).toLocaleString('ko-KR'):'학습하면서 자동으로 저장됩니다.'}</p></details>`;}
function hasProgress(state,set,stats){
 const record=set.id===setOne.id?state.sequence:state.sequences[set.id];
 return stats.read||stats.answered||stats.recall||record?.step||record?.heard||Object.values(record?.known||{}).some(Boolean);
}
export function sequenceHome(state,h){
 const {button,icon}=h,overview=courseStats(state),active=getSequenceSet(state.activeSet),current=overview.items.find(x=>x.set.id===active.id);
 const next=current.stats.complete?courseSets.find(x=>x.number===active.number+1):null,resume=next||active;
 const started=!next&&hasProgress(state,active,current.stats);
 return `<div class="course-home"><header class="course-heading"><h1 tabindex="-1">나의 일본어 코스</h1><p>익숙한 회화에서 깊이 있는 읽기까지, 한 세트씩.</p></header>
 <section class="resume-panel" aria-label="이어서 배울 세트"><div class="resume-copy"><span class="resume-label">${started?'이어서 배우기':'다음 배움'} · 세트 ${number(resume.number)}</span><h2>${resume.title}</h2><p>${resume.goal}</p></div>${button((started?'이어서 배우기':'시작하기')+icon('arrow'),'sequence-open','primary',`data-set="${resume.id}"`)}</section>
 <div class="course-list-heading"><h2>전체 코스</h2><span>${courseTotals.sets}세트 · ${overview.completed}세트 완료</span></div>
 <div class="course-outline">${roadmap.map(phase=>`<details class="course-group" id="phase-${phase.phase}" ${phase.phase===resume.phase?'open':''}><summary><span class="phase-range">${phase.tag}</span><span class="phase-copy"><strong>${phase.title}</strong><span>${phase.goal}</span></span><span class="phase-chevron" aria-hidden="true">${icon('chevron')}</span></summary><div class="course-rows">${overview.items.filter(x=>x.set.phase===phase.phase).map(({set,stats})=>`<button class="course-row ${set.id===active.id?'is-current':''}" data-action="sequence-open" data-set="${set.id}"><span class="set-number">${number(set.number)}</span><span class="set-copy"><strong>${set.title}</strong><span>${set.goal}</span></span><span class="set-state">${stats.complete?'완료':hasProgress(state,set,stats)?'학습 중':''}</span>${icon('arrow')}</button>`).join('')}</div></details>`).join('')}</div>
 <details class="course-about"><summary>코스 안내</summary><p>한 세트는 읽기 → 단어 → 문법 → 연습 → 듣기 → 복습으로 이어져요. 설명만 읽거나 원하는 단계로 이동해도 괜찮아요.</p><p>학습 ${courseTotals.learn}세트, 구간 복습 ${courseTotals.review}세트, 종합 확인 ${courseTotals.checkpoints}세트로 구성됩니다. 학습 세트에서 핵심 어휘 ${courseTotals.words}개와 문법 ${courseTotals.grammar}개를 다루고, 본문과 복습에서 다시 사용합니다.</p><p>읽기 기반부터 N1 유형의 장문·통합 이해까지 순서대로 배우는 코스입니다. 모든 설명·읽는 법·번역을 볼 수 있는 학습용 자료이며, 종합 확인 결과는 JLPT 합격 예측 점수가 아닙니다. 시험 준비에는 공식 예제와 다양한 글·음성으로 실전 연습을 병행하세요.</p><div class="official-links"><a href="https://www.jlpt.jp/e/about/levelsummary.html" target="_blank" rel="noopener">JLPT 수준 안내 ↗</a><a href="https://www.jlpt.jp/e/samples/forlearners.html" target="_blank" rel="noopener">공식 예제 ↗</a></div></details>
 ${storageNote(state,h)}<details class="legacy-access"><summary>기존 학습 자료</summary><div class="button-row">${button('참고 수업 14단계','nav','secondary','data-view="library"')}${button('실력 진단','nav','secondary','data-view="diagnosis"')}</div></details></div>`;
}
function passage(lines,key,h,{showReading=true}={}){
 return `<div class="set-passage">${lines.map((line,i)=>`<p>${h.rich(line,key+'-'+i,'',{showReading})}</p>`).join('')}</div>`;
}
function questionCard(q,s,h,index){
 const a=s.answers[q.id],retry=h.retry.has(q.id),chosen=!!a&&!retry;
 return `<article class="set-question" id="${q.id}"><div class="question-eyebrow"><span>${number(index+1)}</span><span>${q.skill}</span></div><h3>${q.title}</h3>${q.prompt?`<div class="set-question-context">${h.rich(q.prompt,'seq-q-'+q.id)}</div>`:''}<div class="choices">${h.orderedOptions(q).map((option,i)=>{
 const correct=chosen&&option.index===q.answer,selected=chosen&&option.index===a.choice;
 return `<div class="choice-shell"><button class="choice ${correct?'right':''} ${selected&&!correct?'wrong':''}" data-action="sequence-answer" data-id="${q.id}" data-choice="${option.index}" ${chosen?'disabled':''}><span class="choice-letter">${String.fromCharCode(65+i)}</span><span class="choice-text">${h.ja(option.text)}</span>${chosen&&(selected||correct)?`<span class="choice-state">${correct?selected?'선택한 정답':'정답':'선택한 답'}</span>`:''}</button>${h.hasJapanese(option.text)?`<div class="choice-meaning">${h.optionMeaning(option.text,'seq-q-'+q.id+'-option-'+i)}</div>`:''}</div>`;
 }).join('')}</div>${chosen?`<div class="practice-feedback ${a.choice===q.answer?'success':''}" tabindex="-1" role="status"><b>${a.choice===q.answer?'정답이에요.':'이렇게 이해해 보세요.'}</b><p>${h.rich(q.explanation,'seq-feedback-'+q.id)}</p></div><button class="text-button" data-action="sequence-retry" data-id="${q.id}">다시 풀기</button>${a.choice!==q.answer&&transferBank[q.id]?`<button class="text-button alternate-review" data-action="transfer-open" data-id="${q.id}">다른 예문으로 복습하기 →</button>`:''}`:`<button class="text-button" data-action="sequence-answer" data-id="${q.id}" data-choice="-1">모르겠어요 · 해설 보기</button>`}</article>`;
}
function grammarBlock(g,key,h,index){
 const {rich}=h;
 return `<article class="concept-card"><span class="concept-index">문법 ${index+1}</span><h2>${rich(g.pattern,key+'-grammar')}</h2><div class="formation"><span>형태</span><div>${rich(g.form,key+'-form')}</div></div><ul class="grammar-notes">${g.notes.map((n,i)=>`<li>${rich(n,key+'-note-'+i)}</li>`).join('')}</ul>${g.examples.map((example,i)=>`<div class="teaching-example"><span>예문 ${i+1}</span><div>${rich(example,key+'-example-'+i)}</div></div>`).join('')}<div class="usage-note"><b>비교하기</b><div>${rich(g.contrast,key+'-contrast')}</div><p>${g.contrastNote}</p></div></article>`;
}
function listening(set,s,h){
 return `<div class="listening-player"><audio controls preload="metadata" data-seq-audio aria-label="일본어 청해 음성" src="${set.audio}"></audio><p id="audio-status" role="status"></p><details id="sequence-transcript" ${s.transcript?'open':''}><summary>대본 보기</summary>${set.transcriptLines?passage(set.transcriptLines,set.id+'-transcript',h,{showReading:false}):h.rich(set.transcript,set.id+'-transcript')}</details></div>${set.listen.map((q,i)=>questionCard(q,s,h,i)).join('')}`;
}
function checkpointContent(set,s,h){
 const key=set.id;
 if(s.step===0)return `<p class="study-intro">앞 구간에서 배운 내용을 새 자료로 확인해요. 모든 단계는 자유롭게 이동할 수 있고, 답은 자동으로 저장됩니다.</p>${passage(set.readingA,key+'-readingA',h)}`;
 if(s.step===1||s.step===2)return set.apply.filter(q=>q.section===s.step).map((q,i)=>questionCard(q,s,h,i)).join('');
 if(s.step===3)return `${set.stage===3?passage(set.readingA,key+'-reference',h):''}${passage(set.readingB,key+'-readingB',h)}<h2 class="practice-heading">읽고 확인하기</h2>${set.apply.filter(q=>q.section===3).map((q,i)=>questionCard(q,s,h,i)).join('')}`;
 if(s.step===4)return listening(set,s,h);
 const stats=sequenceStats(s,set),pending=[...set.apply,...set.listen].filter(q=>s.answers[q.id]?.choice!==q.answer);
 return `<section class="checkpoint-result"><h2>이번 구간의 학습 기록</h2><p class="check-score">${stats.totalAnswered} / ${stats.totalQuestions}문제 응답 <span>최근 답 기준 ${stats.totalCorrect}문제 정답</span></p><p class="study-intro">번역과 해설을 참고한 학습 기록입니다. 정식 JLPT 점수나 합격 여부를 뜻하지 않아요.</p>${pending.length?`<h3>다시 확인할 내용</h3><div class="review-rows">${pending.map(q=>`<button class="course-row" data-action="sequence-revisit" data-id="${q.id}"><span class="set-copy"><span>${q.skill} · ${s.answers[q.id]?'다시 보기':'아직 풀지 않음'}</span><strong>${q.title}</strong></span>${h.icon('arrow')}</button>`).join('')}</div>`:'<p class="study-intro">모든 문제의 답과 근거를 확인했어요. 다음 구간에서도 배운 표현을 다시 만나게 됩니다.</p>'}</section>`;
}
function stepContent(state,h){
 const set=h.set,s=h.sequence,{rich}=h,key=set.id;
 if(set.kind==='checkpoint')return checkpointContent(set,s,h);
 if(s.step===0)return `${set.kind==='review'?'<p class="study-intro">앞선 여섯 세트의 내용을 다시 읽고 구분하는 복습입니다. 같은 문제의 새 답은 원래 세트의 복습 기록에도 반영됩니다.</p>':''}${passage(set.readingA,key+'-readingA',h)}<details class="reading-map"><summary>글의 흐름</summary>${set.readingGuide.map(([label,text])=>`<p><b>${label}</b> ${text}</p>`).join('')}</details>`;
 if(s.step===1)return set.words.map((w,i)=>`<article class="set-word"><div class="set-word-heading"><div class="set-word-title"><h2>${h.ja(w.term)}<span class="word-reading" lang="ja">${japaneseReading(w.term)}</span></h2><p class="word-definition">${w.meaning}</p></div><button class="text-button" data-action="sequence-known" data-word="${i}" aria-pressed="${!!s.known[i]}">${s.known[i]?'다시 보기':'익숙해요'}</button></div>${s.known[i]?'':`<p>${w.usage}</p><div class="word-combination"><span>함께 쓰는 말</span><div>${rich(w.combination,key+'-combo-'+i)}</div></div><div class="teaching-example"><span>예문</span><div>${rich(w.example,key+'-word-example-'+i)}</div></div>`}</article>`).join('');
 if(s.step===2){const points=set.grammarPoints||[set.grammar];return points.map((g,i)=>set.kind==='review'?`<details class="grammar-revisit"><summary>${rich(g.pattern,key+'-review-g'+i)}</summary>${grammarBlock(g,key+'-g'+i,h,i)}</details>`:grammarBlock(g,key+'-g'+i,h,i)).join('')+`<article class="expression-card"><span class="concept-index">함께 쓰는 표현</span><h2>${rich(set.connector.pattern,key+'-connector')}</h2><div class="teaching-example"><div>${rich(set.connector.example,key+'-connector-example')}</div></div><p class="concept-explanation">${set.connector.note}</p></article>`;}
 if(s.step===3)return `${passage(set.readingB,key+'-readingB',h)}<h2 class="practice-heading">문제 풀기</h2>${set.apply.map((q,i)=>questionCard(q,s,h,i)).join('')}`;
 if(s.step===4)return listening(set,s,h);
 return `<section class="recall-panel">${set.recall.map((q,i)=>questionCard(q,s,h,i)).join('')}</section>`;
}
export function sequenceScreen(state,h){
 const set=h.set,s=h.sequence,labels=set.kind==='checkpoint'?['자료','어휘','문법','독해','듣기','정리']:['읽기','단어','문법','연습','듣기','복습'],next=courseSets.find(item=>item.number===set.number+1);
 return `<div class="sequence-reader"><header class="study-header"><div>${h.button(h.icon('back')+' 코스 목록','nav','text-button','data-view="plan"')}<span>세트 ${number(set.number)}</span></div><h1 tabindex="-1">${set.title}</h1></header><nav class="study-tabs" aria-label="세트 학습 단계">${set.steps.map((item,i)=>`<button data-action="sequence-step" data-step="${i}" aria-label="${labels[i]} · ${item.name}" ${s.step===i?'aria-current="step"':''}>${labels[i]}</button>`).join('')}</nav><section class="study-content" aria-label="${set.steps[s.step].name}">${stepContent(state,h)}</section><div class="study-footer">${s.step>0?h.button('이전','sequence-step','secondary',`data-step="${s.step-1}"`):h.button('목록','nav','secondary','data-view="plan"')}${s.step<5?h.button('다음: '+labels[s.step+1]+' '+h.icon('arrow'),'sequence-next'):next?h.button('다음 세트 '+h.icon('arrow'),'sequence-open','primary',`data-set="${next.id}"`):h.button('코스 목록','nav','primary','data-view="plan"')}</div></div>`;
}
