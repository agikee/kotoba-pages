import { questions, domains, lessons, courseExercises } from './data.mjs';
import { curriculumSources } from './curriculum.mjs';
import { freshState, sanitize, summarize, allocation, orderedOptions, resultText, STORAGE_KEY, reviewItems, recordCourseAnswer, completeCourseLesson, courseProgress, markLessonRead, courseResumePosition } from './model.mjs?v=reading-kana-1';
import { learningTokens, learningSentences, normalizeJapanese, japaneseReading, wordNotes, hasJapanese } from './language.mjs?v=reading-kana-1';
import {setOne,sequenceQuestions,courseSets,getSequenceSet,questionSet} from './sequence.mjs?v=reading-kana-1';
import {sequenceHome,sequenceScreen} from './sequence-ui.mjs?v=reading-kana-1';
import {answerCourseQuestion,sequenceStats,sequenceRecord,sequenceReview,courseStats} from './sequence-model.mjs?v=reading-kana-1';

import {transferBank,getTransferQuestion,currentTransferAnswer,openTransfer,answerTransfer} from './transfer-model.mjs?v=reading-kana-1';
import {transferScreen} from './transfer-ui.mjs?v=reading-kana-1';
import {CATALOG_PAGE_SIZE,catalogTagsFor,catalogPage,filterCatalog,getCatalogEntry,toggleCatalogKnown,toggleCatalogBookmark,resumeCatalogReading} from './catalog-model.mjs?v=reading-kana-1';
import {catalogScreen,catalogResults,catalogDetail} from './catalog-ui.mjs?v=reading-kana-1';

const app = document.querySelector('#app');
let storageAvailable = true;
let state;
try { state = sanitize(JSON.parse(localStorage.getItem(STORAGE_KEY))); } catch { state = freshState(); storageAvailable = false; }
const currentSet=()=>getSequenceSet(state.activeSet);
const currentSequence=()=>sequenceRecord(state);
let screen = state.transfer.active ? 'transfer' : 'home';
let transferRetry=false;
let catalogTrail=[];
let activeLesson = 1;
let studyTopic = 'grammar';
let practice = { list: [], position: 0, choice: null, finished: false, includeAll: false };
let toastTimer;
const sequenceRetry=new Set();
const paths = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5z"/>',
  book: '<path d="M12 5v15M3 4c4-1 6 0 9 1 3-1 5-2 9-1v15c-4-1-6 0-9 1-3-1-5-2-9-1z"/>',
  repeat: '<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H4m6-6-6 6 6 6"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  spark: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z"/>',
  leaf: '<path d="M19 4C10 2 3 7 5 14c1 5 7 6 11 1 2-3 3-7 3-11ZM4 21l9-11"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
  flag: '<path d="M5 22V3c6-4 8 4 14 0v10c-6 4-8-4-14 0"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/>',
};
const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${paths[name] || paths.spark}</svg>`;
const esc = text => String(text).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const ja = text => learningTokens(text).map(token => token.jp ? `<span lang="ja">${esc(normalizeJapanese(token.jp))}</span>` : esc(token.text)).join('');
function meaning(token) {
  const pairs = wordNotes(token.jp);
  const wordOnly = pairs.length===1 && token.key===pairs[0].kanji && token.ko===pairs[0].meaning;
  const readings = pairs.length ? `<span class="kanji-notes"><span class="meaning-label">${wordOnly?'읽기와 뜻':'단어 읽기 · 기본 뜻'}</span><span class="kanji-readings">${pairs.map(({kanji,reading,meaning})=>`<span class="kanji-reading-pair"><span class="kanji-head" lang="ja"><b>${esc(kanji)}</b><span class="kanji-colon">: </span><span class="kanji-kana">${esc(reading)}</span></span><span class="kanji-gloss" lang="ko"> · ${esc(meaning)}</span></span>`).join(' ')}</span></span>` : '';
  const translation = wordOnly ? '' : `<span class="meaning-translation"><span class="meaning-label">${/[。！？]/u.test(token.jp)?'문장 뜻':'표현 뜻'}</span><span lang="ko">${esc(token.ko)}</span></span>`;
  return `<span class="meaning-control"><span class="korean-meaning meaning-panel">${translation}${readings}</span></span>`;
}
function rich(text, context, helpId = '', {showReading = false} = {}) {
  return learningSentences(text).map((token, index) => {
    if (!token.jp) return esc(token.text);
    const sentenceClass = /[。！？]/u.test(token.jp) ? ' jp-sentence' : '';
    let reading = '';
    if (showReading) {
      // Some comparison passages use A and B as names or opinion labels.
      const kana = japaneseReading(token.jp).replace(/[AＡ]/gu, 'えー').replace(/[BＢ]/gu, 'びー');
      reading = `<span class="passage-reading" lang="ja-Hira">${esc(kana)}</span>`;
    }
    return `<span class="jp-unit${sentenceClass}"><span class="jp-text" lang="ja">${esc(normalizeJapanese(token.jp))}</span>${reading}${meaning(token, `${context}:${index}`, helpId)}</span>`;
  }).join('');
}
function optionMeaning(text, context, helpId = '') {
  return learningTokens(text).filter(token=>token.jp).map((token,index)=>meaning(token,`${context}:${index}`,helpId)).join('');
}
function questionContent(question, context, helpId = '') {
  return `${question.focus?`<div class="context-target"><span>뜻을 살펴볼 단어</span><div>${rich(question.focus,`${context}-focus`,helpId)}</div></div>`:''}${question.passage?`<div class="reading-passage">${rich(question.passage,`${context}-passage`,helpId,{showReading:true})}</div>`:''}${question.prompt?`<div class="question-prompt ${question.word?'big-word':question.koreanPrompt?'scenario':'sentence'}">${rich(question.prompt,`${context}-prompt`,helpId)}</div>`:''}`;
}
function recordSupport(id, kind) {
  if(!id || state.completedAt || state.support[id]?.[kind]) return;
  state.support[id] = {...state.support[id], [kind]: true};
  save();
}
function supportText(id) { const help=state.support[id]; return help?.translation?'읽는 법·뜻과 함께 풀고 있어요':help?.reading?'히라가나를 확인했어요':''; }
function lessonQuestions(lessonId) { return lessons.find(item=>item.id===lessonId)?.exercises || []; }
function nextLessonId() { return lessons.find(lesson=>!state.course.read[lesson.id]&&!courseProgress(state,lesson.id).completed)?.id ?? 1; }
function openLesson(id,topic='grammar') { if(!lessons.some(lesson=>lesson.id===id))return;activeLesson=id;studyTopic=topic==='words'?'words':'grammar';go('lesson'); }
function save() { state.savedAt=new Date().toISOString();try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { storageAvailable = false; } }
function toast(message) { const node = document.querySelector('#toast'); node.textContent = message; node.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => node.classList.remove('show'), 3500); }
function go(next) { screen = next; render(); window.scrollTo({ top: 0, behavior: 'instant' }); }
const answered = () => Object.keys(state.answers).length;
function button(text, action, className = 'primary', extra = '') { return `<button class="button ${className}" data-action="${action}" ${extra}>${text}</button>`; }
function navItem(view, name, symbol, badge = '') { const active = screen === view || (view === 'home' && screen === 'plan') || (view === 'diagnosis' && ['quiz', 'results'].includes(screen)) || (view === 'catalog' && screen === 'catalog-detail') || (view === 'plan' && ['sequence','library','lesson'].includes(screen)) || (view === 'review' && screen === 'practice' && !practice.lessonId); return `<button class="nav-item ${active ? 'active' : ''}" data-action="nav" data-view="${view}" ${active ? 'aria-current="page"' : ''}>${icon(symbol)}<span>${name}</span>${badge}</button>`; }
function render({ focus = true } = {}) {
  app.classList.toggle('study-mode',['sequence','transfer','catalog-detail'].includes(screen));
  app.classList.toggle('catalog-mode',['catalog','catalog-detail'].includes(screen));
  const summary = summarize(state);
  const remaining = reviewItems(state).filter(q => !state.review[q.id]).length+sequenceReview(state).length;
  app.innerHTML = `<header class="app-header"><div class="app-header-inner"><button class="app-brand" data-action="nav" data-view="home" aria-label="ことば 홈"><span lang="ja">ことば<span class="brand-dot">.</span></span><span class="brand-caption">일본어 학습</span></button><nav aria-label="주 메뉴">${navItem('home','코스','book')}${navItem('catalog','모아보기','book')}${navItem('review','복습','repeat',remaining?`<span class="nav-badge">${remaining}</span>`:'')}${navItem('diagnosis','실력 진단','compass')}</nav></div></header><div class="workspace">
    <main id="main" tabindex="-1">${!storageAvailable ? '<div class="storage-warning" role="status">이 브라우저에서는 저장을 사용할 수 없어요. 창을 닫기 전에 결과를 복사해 주세요.</div>' : ''}${screenContent(summary)}</main>
    <footer class="footer"><span>ことば · 나의 속도로 배우는 일본어</span></footer></div>`;
  if (focus) document.querySelector('h1')?.focus({ preventScroll: true });
}
function screenContent(summary) {
  if (screen === 'quiz') return quiz();
  if (screen === 'results') return state.completedAt ? results(summary) : intro();
  if (screen === 'plan' || screen === 'home') return sequenceHome(state,sequenceHelpers());
  if (screen === 'sequence') return sequenceScreen(state,sequenceHelpers());
  if (screen === 'transfer') return transferScreen(state,sequenceHelpers(),{retry:transferRetry});
  if (screen === 'catalog') return catalogScreen(state,sequenceHelpers());
  if (screen === 'catalog-detail') return catalogDetail(state,sequenceHelpers(),catalogTrail);
  if (screen === 'library') return plan(summary);
  if (screen === 'lesson') return lessonScreen();
  if (screen === 'review') return review(summary);
  if (screen === 'practice') return practiceScreen();
  if (screen === 'diagnosis') return intro();
  return home(summary);
}
function sequenceHelpers(){return {rich,button,icon,ja,optionMeaning,hasJapanese,orderedOptions,storageAvailable,retry:sequenceRetry,set:currentSet(),sequence:currentSequence()};}
function home(summary) {
  if (state.completedAt) return `<section class="page-head"><div class="eyebrow">YOUR NEXT STEP</div><h1 tabindex="-1">오늘도, 조금 더 깊은 일본어.</h1><p>내 속도로, 원하는 만큼 이어가는 일본어.</p></section>
    <div class="completed-hero"><div><span class="pill">${icon('check')} 첫 진단 완료</span><h2>이제 빈틈을<br>하나씩 채워 볼까요?</h2><p>${summary.reviewQuestions.length ? `다시 만나 볼 문항 ${summary.reviewQuestions.length}개를 복습 노트에 모아 두었어요.` : '모든 문항을 자신 있게 풀었어요. 다음 단계에서는 더 넓은 범위를 살펴봐요.'}</p><div class="button-row">${button('복습 시작하기 '+icon('arrow'), 'practice-start')}${button('학습 순서 보기', 'nav', 'secondary', 'data-view="plan"')}</div></div><div class="hero-kanji"><span lang="ja">ぞく</span><b lang="ja">続</b>${meaning(learningTokens('続')[0],'hero-word')}<small>작은 배움을 이어가다</small></div></div>
    <div class="section-title"><h2>나의 학습 지도</h2><button class="text-button" data-action="nav" data-view="results">결과 자세히 ${icon('arrow')}</button></div>
    <div class="mini-scores">${Object.values(summary.scores).map(s=>`<div class="mini-score"><span>${s.name}</span><strong>${s.correct}<small> / ${s.total}</small></strong><div class="meter"><span style="width:${s.percent}%;background:${s.color}"></span></div></div>`).join('')}</div>${privacyNote()}`;
  const started = answered() > 0;
  return `<section class="page-head"><div class="eyebrow">YOUR JAPANESE, ONE STEP FURTHER</div><h1 tabindex="-1">말하던 일본어에,<br>읽는 힘을 더해요<span class="heading-dot">.</span></h1><p>한자부터 문법, 더 섬세한 표현까지.<br class="mobile-break"> 나에게 필요한 공부를 찾아볼까요?</p></section>
    <section class="welcome-card"><div class="welcome-main"><span class="pill">${icon('compass')} 나를 알아가는 첫걸음</span><h2>나의 일본어,<br>어디부터 채워볼까요?</h2><p>편하게 보기를 고르면, 잘 아는 것과<br>새롭게 배울 것을 함께 찾아드려요.</p><div class="welcome-meta"><span>${icon('clock')} 약 10분</span><span><b>24</b>개의 짧은 질문</span><span>모두 선택형</span></div>${button((started ? '이어서 진단하기' : '가볍게 진단 시작하기') + icon('arrow'), 'start')}<div class="button-caption">${started ? `${answered()} / ${questions.length}문항 저장됨 · 마지막 질문부터 이어가요` : '모르는 문제는 편하게 건너뛰어도 괜찮아요.'}</div></div>
    <div class="welcome-art"><div class="art-grid"></div><div class="art-circle"></div><span class="art-label">A LITTLE, EVERY DAY</span><div class="word-card word-back"><span lang="ja">がく</span><b lang="ja">学</b>${meaning(learningTokens('学')[0],'art-gaku')}</div><div class="word-card word-front"><span lang="ja">ことば</span><b lang="ja">言葉</b>${meaning(learningTokens('言葉')[0],'art-kotoba')}</div><span class="art-star">✳</span><div class="art-note">어제의 익숙함에서<br>오늘의 새로운 표현으로.</div></div></section>
    <div class="section-title"><h2>이렇게 함께 공부해요</h2><span>번호를 따라, 나만의 속도로</span></div>
    <div class="steps-grid"><article class="step-card"><div class="step-symbol green">${icon('book')}</div><span class="step-number">01</span><h3>소리와 한자 연결하기</h3><p>대화에서 아는 단어를<br>글자로도 알아볼 수 있게.</p><span class="tag">한자 · 어휘</span></article><article class="step-card"><div class="step-symbol amber">${icon('book')}</div><span class="step-number">02</span><h3>문법으로 생각 다듬기</h3><p>감각으로 알던 문법을 정리하고<br>표현의 미묘한 차이까지.</p><span class="tag">문법 · 독해</span></article><article class="step-card"><div class="step-symbol rose">${icon('repeat')}</div><span class="step-number">03</span><h3>다시 만나, 내 것으로</h3><p>헷갈렸던 표현을 모아서<br>한 번 더 가볍게 확인해요.</p><span class="tag">표현 · 복습</span></article></div>
    <div class="gentle-note">${icon('leaf')} <span>이미 잘하는 회화에 새로운 힘을 더하는 공부. 시작점은 영역마다 달라도 괜찮아요.</span></div>`;
}
function intro() { return `<section class="page-head"><div class="eyebrow">A SMALL CHECK-IN</div><h1 tabindex="-1">나의 일본어를 알아보는 시간</h1><p>편하게 골라 주세요. 모르는 것도 다음 공부의 좋은 단서예요.</p></section><div class="intro-panel"><div class="intro-title"><div class="large-icon">${icon('compass')}</div><div><h2>24문항 · 약 10분</h2><p>한 화면에 한 문제씩, 입력 없이 선택만 해요.</p></div></div><div class="domain-list">${Object.entries(domains).map(([key,d],i)=>`<div><span class="domain-index">0${i+1}</span><span><b>${d.name}</b><small>${d.description}</small></span><span>${questions.filter(q=>q.domain===key).length}문항</span></div>`).join('')}</div><div class="intro-notes"><p>${icon('check')} 확신이 없으면 따로 표시해요. 읽는 법과 뜻을 함께 보며 풀어요.</p><p>${icon('check')} 정답과 설명은 진단을 모두 마친 뒤에 확인해요.</p><p>${icon('check')} 문장 아래에 한자별 읽기·기본 뜻과 한국어 번역이 항상 보여요.</p></div>${button((answered() && !state.completedAt ? '이어서 풀기' : state.completedAt ? '지난 결과 보기' : '진단 시작하기')+icon('arrow'), state.completedAt ? 'show-results':'start')}<p class="fineprint">학습용 자체 진단이에요. JLPT 급수·합격 여부, 실제 말하기와 청해 능력을 판정하지 않아요.</p>${state.completedAt ? button('다시 진단하기','reset','text-button') : ''}</div>`; }
function quiz() {
  const question=questions[state.position], answer=state.answers[question.id];
  recordSupport(question.id,'reading');
  recordSupport(question.id,'translation');
  const category=questions.filter(item=>item.domain===question.domain), categoryIndex=category.findIndex(item=>item.id===question.id)+1;
  return `<div class="quiz-wrap">
    <div class="quiz-top"><button class="text-button" data-action="nav" data-view="home">${icon('back')} 잠시 쉬어가기</button><span>${state.position+1} <span class="muted">/ ${questions.length}</span></span></div>
    <div class="progress-track" role="progressbar" aria-label="진단 진행" aria-valuemin="0" aria-valuemax="24" aria-valuenow="${answered()}"><span style="width:${answered()/questions.length*100}%"></span></div>
    <div class="quiz-sections">${Object.entries(domains).map(([key,d])=>`<span class="${key===question.domain?'current':''}">${d.short}</span>`).join('<i></i>')}</div>
    <section class="question-card"><div class="question-label"><span>${domains[question.domain].name}</span><span>${categoryIndex} / ${category.length}</span></div>
      <h1 tabindex="-1" class="question-title">${question.title}</h1>
      ${questionContent(question,`quiz-${question.id}`,question.id)}
      <p class="support-note" id="support-note" aria-live="polite">${supportText(question.id)}</p>
      <fieldset class="choices"><legend class="sr-only">답을 하나 골라 주세요</legend>
        ${orderedOptions(question).map((option,index)=>`<div class="choice-shell"><label class="choice ${answer?.choice===option.index?'selected':''}"><input type="radio" name="answer" value="${option.index}" ${answer?.choice===option.index?'checked':''}><span class="choice-letter">${String.fromCharCode(65+index)}</span><span class="choice-text">${ja(option.text)}</span><span class="choice-check">${icon('check')}</span></label>${hasJapanese(option.text)?`<div class="choice-meaning">${optionMeaning(option.text,`quiz-${question.id}-option-${option.index}`,question.id)}</div>`:''}</div>`).join('')}
        <label class="choice unknown ${answer?.choice===-1?'selected':''}"><input type="radio" name="answer" value="-1" ${answer?.choice===-1?'checked':''}><span class="choice-letter">?</span><span class="choice-text">아직 모르겠어요</span><span class="choice-check">${icon('check')}</span></label>
      </fieldset>
      <label class="confidence"><input type="checkbox" name="unsure" ${answer?.unsure?'checked':''} ${!answer||answer.choice===-1?'disabled':''}>${icon('flag')} 답을 골랐지만 확신이 없어요</label>
    </section>
    <div class="quiz-bottom">${button(icon('back')+' 이전','previous','secondary',state.position===0?'disabled':'')}<span class="save-caption">${storageAvailable?'선택은 자동으로 저장돼요':'현재 창에서만 기록돼요'}</span>${button((state.position===questions.length-1?'결과 확인하기':'다음 질문')+icon('arrow'),'next','primary',answer?'':'disabled')}</div>
    <div class="keyboard-hint">키보드로도 편하게 · 1–4 보기 선택 · 0 모름 · Enter 다음</div>
  </div>`;
}
function resultInsight(summary) {
  if(summary.assisted) return `<b>도움을 받으며 연결한 표현도 함께 기록했어요.</b><p>${summary.assisted}문항에서 히라가나 또는 한국어 뜻을 참고했어요. 도움을 받은 정답은 독립적으로 이해한 답과 구분하고, 복습에서 다시 만나게 해 두었어요.</p>`;
  if(summary.soundKnown.length) return `<b>말로 아는 단어를 글자와 연결해 봐요.</b><p>${summary.soundKnown.map((word,index)=>rich(word,`insight-${index}`)).join(' · ')}의 뜻은 골랐지만 읽기에서 막혔어요. 소리와 표기를 함께 익혀 봐요.</p>`;
  const weak=Object.values(summary.scores).sort((a,b)=>a.percent-b.percent)[0];
  if(weak.percent>=80)return '<b>이번 범위는 꽤 익숙하네요.</b><p>다음에는 더 긴 글과 비슷한 표현의 차이를 살펴볼 차례예요. 직접 말하기와 듣기는 별도로 확인해요.</p>';
  return `<b>먼저 ${weak.name}부터 차근차근.</b><p>이번 문항에서는 ${weak.name}에 다시 살펴볼 부분이 가장 많았어요. 학습 순서를 따라 익숙해질 때까지 연습해 봐요.</p>`;
}
function results(summary) {
  return `<section class="page-head result-heading"><div><div class="eyebrow">YOUR LEARNING MAP</div><h1 tabindex="-1">출발점을 찾았어요<span class="heading-dot">.</span></h1><p>잘 아는 것은 이어가고, 낯선 것은 하나씩 채워요.</p></div><span class="completion-seal">${icon('check')} 진단 완료</span></section><div class="result-summary"><div><span>이번 진단에서 맞힌 문항</span><strong>${summary.correct}<small> / ${questions.length}</small></strong><span>히라가나·번역 도움 사용을 함께 기록</span></div><div class="result-insight">${icon('spark')}<div>${resultInsight(summary)}</div></div></div><div class="section-title"><h2>영역마다 다른 나의 출발점</h2><span>문항 수가 적어 잠정적인 결과예요</span></div><div class="score-panel">${Object.values(summary.scores).map(score=>`<div class="score-row"><div><b>${score.name}</b><small>${score.description}</small></div><div class="meter"><span style="width:${score.percent}%;background:${score.color}"></span></div><strong>${score.correct}<small> / ${score.total}</small></strong><span class="score-status">${score.assisted ? `도움 사용 ${score.assisted}` : score.unknown ? `모름 ${score.unknown}` : score.unsure ? `확신 없음 ${score.unsure}` : score.percent>=80 ? '이번 범위 익숙' : '다시 살펴보기'}</span></div>`).join('')}</div><div class="result-actions">${button('나의 학습 순서 보기 '+icon('arrow'),'nav','primary','data-view="plan"')}${button(icon('copy')+' 결과 복사','copy','secondary')}</div><div class="gentle-note">${icon('compass')}<span>결과를 채팅에 붙여 넣으면 학습 계획을 더 정교하게 조정할 수 있어요. 말하기·청해와 JLPT 응시 급수는 추가 확인이 필요해요.</span></div><details class="answers-details"><summary>전체 답과 해설 확인하기 <span>${questions.length}문항</span></summary><div>${questions.map((question,index)=>answerDetail(question,index)).join('')}</div></details><div class="bottom-link">${button('진단 새로 시작하기','reset','text-button')}</div>`;
}
function answerDetail(question,index) {
  const answer=state.answers[question.id],correct=answer?.choice===question.answer,help=state.support[question.id];
  return `<article class="answer-detail"><div class="answer-meta"><span>${index+1}. ${domains[question.domain].name}</span><b class="${correct?'correct-text':'review-text'}">${correct?'정답':answer?.choice===-1?'모름':'복습 필요'}${answer?.unsure?' · 확신 없음':''}${help?.reading||help?.translation?' · 도움 사용':''}</b></div>
    <h3>${rich(question.word?question.prompt:question.point||question.title,`detail-${question.id}-title`)}</h3>
    ${!question.word&&question.prompt?`<div class="answer-context">${rich(question.prompt,`detail-${question.id}-prompt`)}</div>`:''}
    ${question.passage?`<div class="answer-context">${rich(question.passage,`detail-${question.id}-passage`)}</div>`:''}
    <div class="chosen-answer">고른 답: ${answer?.choice===-1?'모르겠어요':rich(question.options[answer?.choice]??'미응답',`detail-${question.id}-chosen`)}</div>
    <div class="right-answer">정답: ${rich(question.options[question.answer],`detail-${question.id}-right`)}</div>
    <p class="explanation">${rich(question.explanation,`detail-${question.id}-explanation`)}</p></article>`;
}
function plan(summary) {
  const minutes=allocation(summary.scores),completed=lessons.filter(lesson=>state.course.read[lesson.id]||courseProgress(state,lesson.id).completed).length,next=nextLessonId();
  return `<section class="page-head"><div class="eyebrow">AT YOUR OWN PACE</div><h1 tabindex="-1">한 걸음씩, 원하는 만큼.</h1><p>문법·표현과 한자·단어를 예문으로 익혀요. 읽기만 하거나, 문제로 확인해도 좋아요.</p></section>
    <section class="plan-overview"><div class="plan-time"><span>나의 학습 순서</span><strong>${completed}<small> / ${lessons.length}</small></strong><span>읽었거나 연습 완료 · 횟수 제한 없음</span></div><div class="plan-allocation"><h2 class="next-lesson-heading">${completed===lessons.length?'모든 학습을 한 번씩 살펴봤어요':`${next}. ${lessons[next-1].title}`}</h2><p>문장 아래에 한자별 읽기·기본 뜻과 한국어 번역이 항상 보여요.<br>함께 읽어 보고, 준비되면 다음 학습으로 이어가세요.</p>${button((completed===lessons.length?'처음부터 다시 학습':'이어서 학습하기')+icon('arrow'),'lesson-start','primary',`data-lesson="${next}"`)}</div></section>
    ${state.completedAt?`<details class="time-guide"><summary>25분 정도 공부할 때의 추천 비중</summary><div class="allocation-bar">${Object.entries(minutes).map(([key,min])=>`<span style="flex:${min};background:${domains[key].color}"></span>`).join('')}</div><div class="allocation-labels">${Object.entries(minutes).map(([key,min])=>`<span><i style="background:${domains[key].color}"></i>${domains[key].short} <b>${min}분</b></span>`).join('')}</div><p>시간은 참고용이에요. 원하는 만큼 더 이어가거나 중간에 쉬어도 괜찮아요.</p></details>`:''}
    <div class="section-title"><h2>나의 학습 순서</h2><span>어느 번호든 바로 시작할 수 있어요</span></div>
    <div class="lessons-grid">${lessons.map(lesson=>`<article class="lesson-card ${(state.course.read[lesson.id]||courseProgress(state,lesson.id).completed)?'is-complete':lesson.id===next?'is-next':''}"><div class="lesson-label"><span>${lesson.id}</span>${courseProgress(state,lesson.id).completed?'<em>연습 완료</em>':state.course.read[lesson.id]?'<em>읽기 완료</em>':courseProgress(state,lesson.id).answered?'<em>이어서 학습</em>':'<em>새 수업</em>'}<small>단어 3 · 선택 문제 ${lessonQuestions(lesson.id).length}</small></div><h3>${lesson.title}</h3><p>${rich(lesson.description,`lesson-${lesson.id}`)}</p><div class="lesson-word-preview">${lesson.words.map((word,i)=>rich(word.term,`plan-word-${lesson.id}-${i}`)).join(' · ')}</div><div class="lesson-patterns">${lesson.grammar.map((point,index)=>rich(point.pattern,`plan-${lesson.id}-point-${index}`)).join('<span class="pattern-divider"> / </span>')}</div><button class="text-button" data-action="lesson-start" data-lesson="${lesson.id}">${(state.course.read[lesson.id]||courseProgress(state,lesson.id).completed)?'다시 읽기':courseProgress(state,lesson.id).answered?'이어서 읽기':'읽으며 배우기'} ${icon('arrow')}</button></article>`).join('')}</div>
    <div class="gentle-note">${icon('leaf')}<span>문법 ${lessons.reduce((sum,lesson)=>sum+lesson.grammar.length,0)}개 · 실용 표현 ${lessons.length}개 · 한자 단어 ${lessons.reduce((sum,lesson)=>sum+lesson.words.length,0)}개 · 선택형 문제 ${courseExercises.length}개를 준비했어요. 설명만 읽고 다음 단계로 넘어가도 좋아요. 틀린 문제는 복습 노트에 모여요.</span></div>
    <div class="result-actions">${state.completedAt?button(icon('copy')+' 진단 결과 복사','copy','secondary'):button('진단으로 출발점 확인하기','start','secondary')}<a class="text-button" href="https://www.jlpt.jp/e/samples/forlearners.html" target="_blank" rel="noopener">JLPT 공식 예제 살펴보기 ↗</a></div>`;
}
function review(summary) {
  const seq=sequenceReview(state),list=reviewItems(state),remaining=list.filter(q=>!state.review[q.id]);
  return `<div class="review-page"><header class="course-heading"><h1 tabindex="-1">다시 익히기</h1><p>${seq.length?`다시 살펴볼 ${seq.length}문제를 모았어요. 어휘·문법은 다른 예문으로, 독해·청해는 원래 자료의 근거로 확인해 보세요.`:'남은 오답이 없어요. 각 세트의 복습에서 배운 내용을 다시 확인할 수 있어요.'}</p></header><div class="review-rows">${seq.map(q=>`<button class="course-row" data-action="${transferBank[q.id]?'transfer-open':'sequence-revisit'}" data-id="${q.id}"><span class="set-number">${String(q.setNumber).padStart(2,'0')}</span><span class="set-copy"><span>세트 ${String(q.setNumber).padStart(2,'0')} · ${q.skill} · ${transferBank[q.id]?'다른 예문':'근거 다시 읽기'}</span><strong>${q.title}</strong></span>${icon('arrow')}</button>`).join('')}</div>${button('코스에서 이어서 배우기 '+icon('arrow'),'nav','secondary','data-view="home"')}
  ${list.length?`<details class="legacy-review"><summary>진단·참고 수업 복습 ${list.length}개</summary><div class="button-row">${button(remaining.length?'남은 문제 복습하기':'한 번 더 복습하기','practice-start')}${button('풀어 본 문제 보기','practice-all','secondary')}</div><div class="review-list">${list.map(q=>`<article class="review-item"><div class="review-copy"><small>${q.lessonId?q.lessonId+'번 수업':'진단'} · ${domains[q.domain].name}</small><div class="review-phrase">${rich(q.word?q.prompt:q.point||q.title,'review-'+q.id)}</div></div><button class="text-button review-start" data-action="practice-one" data-id="${q.id}">복습 ${icon('chevron')}</button></article>`).join('')}</div></details>`:''}</div>`;
}
function conceptCard(point,index,context,compact=false) {
  return `<article class="concept-card ${compact?'compact':''}"><div class="concept-heading"><span class="concept-index">문법 ${index+1}</span><h3>${rich(point.pattern,`${context}-pattern`)}</h3></div><div class="formation"><span>연결 형태</span><div>${rich(point.form,`${context}-form`)}</div></div><p class="concept-explanation">${rich(point.explanation,`${context}-explanation`)}</p><div class="usage-note"><b>이 차이를 기억해요</b><p>${rich(point.caution,`${context}-caution`)}</p></div><div class="teaching-examples">${point.examples.map((example,i)=>`<div class="teaching-example"><span>예문 ${i+1}</span><div>${rich(example,`${context}-example-${i}`)}</div></div>`).join('')}</div></article>`;
}
function expressionCard(expression,context) {
  return `<article class="expression-card"><div class="concept-heading"><span class="concept-index">실용 표현</span><h3>${rich(expression.pattern,`${context}-pattern`)}</h3></div><p class="concept-explanation">${rich(expression.usage,`${context}-usage`)}</p><div class="teaching-example"><span>이렇게 말해요</span><div>${rich(expression.example,`${context}-example`)}</div></div></article>`;
}
function wordCard(word,index,context) {
  return `<article class="word-study-card"><div class="concept-heading"><span class="concept-index">한자·단어 ${index+1}</span><h3>${rich(word.term,context+'-term')}</h3></div><p class="concept-explanation">${rich(word.usage,context+'-usage')}</p><div class="kanji-connections"><b>한자로 연결해서 기억해요</b><div>${word.parts.map((part,i)=>rich(part,context+'-part-'+i)).join('<span class="kanji-plus"> + </span>')}</div><small>여기 표시한 읽기는 이 단어 안에서의 읽기예요.</small></div><div class="word-combination"><span>자주 쓰는 조합</span><div>${rich(word.collocation,context+'-combination')}</div></div><div class="teaching-example"><span>예문으로 익히기</span><div>${rich(word.example,context+'-example')}</div></div></article>`;
}
function lessonScreen() {
  const lesson=lessons.find(item=>item.id===activeLesson),progress=courseProgress(state,activeLesson);
  const active=practice.lessonId===activeLesson&&!practice.finished&&practice.list.length&&practice.mode!=='words';
  const actionLabel=active||progress.answered&&!progress.completed?'전체 문제 이어서 풀기':progress.completed?'전체 문제 다시 풀기':'전체 문제 7개 풀기';
  return `<div class="lesson-reader"><div class="quiz-top"><button class="text-button" data-action="nav" data-view="plan">${icon('back')} 학습 순서</button><span>${lesson.id} / ${lessons.length}</span></div><section class="page-head lesson-page-head"><div class="eyebrow">READ, NOTICE, LEARN</div><h1 tabindex="-1"><span class="lesson-heading-number">${lesson.id}.</span> ${lesson.title}</h1><p>${lesson.description}</p></section><div class="lesson-intention"><span>${icon('book')} 문법 2개 · 표현 1개 · 한자 단어 3개</span><p>설명과 예문만 읽어도 공부예요. 문제는 원할 때 풀고, 다음 단계로 자유롭게 넘어가세요.</p></div><div class="study-topics" role="group" aria-label="읽을 내용 선택"><button data-action="study-topic" data-topic="grammar" aria-pressed="${studyTopic==='grammar'}">문법·표현 읽기</button><button data-action="study-topic" data-topic="words" aria-pressed="${studyTopic==='words'}">한자·단어 읽기 <span>3</span></button></div><section class="study-content" aria-label="${studyTopic==='words'?'한자와 단어 학습':'문법과 표현 학습'}">${studyTopic==='grammar'?lesson.grammar.map((point,index)=>conceptCard(point,index,`teach-${lesson.id}-${index}`)).join('')+expressionCard(lesson.expression,`teach-${lesson.id}-expression`):lesson.words.map((word,index)=>wordCard(word,index,`word-${lesson.id}-${index}`)).join('')}</section>${studyTopic==='grammar'?`<button class="button secondary topic-next" data-action="study-topic" data-topic="words">이어서 한자·단어 읽기 ${icon('arrow')}</button>`:''}<div class="reading-checkpoint"><div><h2>읽기만으로도 한 단계 더.</h2><p>${state.course.read[lesson.id]?'이 단계는 읽기 완료로 저장했어요. 언제든 다시 읽을 수 있어요.':'문제 풀이와 별도로 읽기 기록을 남길 수 있어요.'}</p></div><div class="button-row">${button(state.course.read[lesson.id]?icon('check')+' 읽기 완료':'이 단계 읽기 완료','lesson-read','secondary',`data-lesson="${lesson.id}" ${state.course.read[lesson.id]?'disabled':''}`)}${button(lesson.id<lessons.length?'읽고 다음 단계로 '+icon('arrow'):'읽고 학습 목록으로','read-next','primary',`data-lesson="${lesson.id}"`)}</div></div><div class="learning-checkpoint optional-practice"><div><span class="concept-index">선택 연습</span><h2>문장 속 뜻도 확인해 볼까요?</h2><p>한자·단어 문맥 3문제 + 문법·표현 4문제.<br>문제 안에서도 배운 내용을 다시 볼 수 있어요.</p></div><div class="button-row">${button('단어 문제 3개','lesson-exercises','secondary',`data-lesson="${lesson.id}" data-mode="words"`)}${button(actionLabel,'lesson-exercises','secondary',`data-lesson="${lesson.id}"`)}</div></div>${lesson.sources.length?`<div class="lesson-sources"><span>문법 설명 참고 · 예문과 문제는 자체 작성</span>${lesson.sources.map(key=>`<a href="${curriculumSources[key].url}" target="_blank" rel="noopener">${curriculumSources[key].label} ↗</a>`).join('')}</div>`:''}</div>`;
}
function startPractice(all=false,id=null,lessonId=null,restart=false,mode='all') {
  if(lessonId && !restart && practice.lessonId===lessonId && practice.mode===mode && !practice.finished && practice.list.length){go('practice');return;}
  const review=reviewItems(state);
  let list=lessonId?lessonQuestions(lessonId).filter(q=>mode!=='words'||q.wordIndex!==undefined):id?[...questions,...courseExercises].filter(question=>question.id===id):all?[...(state.completedAt?questions:[]),...courseExercises.filter(question=>state.course.answers[question.id])]:review.filter(question=>!state.review[question.id]);
  if(!list.length)list=review.length?review:[];
  if(!list.length){go('plan');return;}
  const resume=lessonId&&!restart&&(mode==='words'?!list.every(q=>state.course.answers[q.id]):!courseProgress(state,lessonId).completed);
  const position=resume?courseResumePosition(state,lessonId,mode):0;
  const saved=resume?state.course.answers[list[position].id]:null;
  if(lessonId){activeLesson=lessonId;state.course.studied[lessonId]=true;save();}
  practice={list,position,choice:saved?.choice??null,finished:false,includeAll:all,lessonId,resume,mode};go('practice');
}
function practiceScreen() {
  if(!practice.list.length)return locked('학습','새 표현을 만나 볼까요?','학습 순서에서 원하는 번호를 선택해 주세요.');
  if(practice.finished) {
    const next=practice.lessonId&&practice.lessonId<lessons.length?practice.lessonId+1:null;
    const progress=practice.lessonId?{correct:practice.list.filter(q=>state.course.answers[q.id]?.choice===q.answer).length,total:practice.list.length}:null;
    const missed=practice.list.filter(q=>q.lessonId&&state.course.answers[q.id]?.choice!==q.answer).length;
    return `<div class="practice-finish"><div class="finish-symbol">${icon('leaf')}</div><div class="eyebrow">LEARNED AND PRACTICED</div><h1 tabindex="-1">${practice.lessonId?`${practice.lessonId}번 ${practice.mode==='words'?'단어 연습을':'연습을'} 마쳤어요.`:'복습을 마쳤어요.'}</h1>${progress?`<div class="lesson-result-score">${progress.correct}<small> / ${progress.total}문항</small></div>`:''}<p>${practice.list.length}개 문항을 확인했어요.${missed?`<br>다시 살펴볼 ${missed}문항은 복습 노트에서 이어갈 수 있어요.`:'<br>설명과 예문은 언제든 다시 볼 수 있어요.'}</p><div class="button-row">${next?button(`${next}번 읽으며 배우기 ${icon('arrow')}`,'lesson-start','primary',`data-lesson="${next}"`):button('다음 학습 고르기','nav','primary','data-view="plan"')}${practice.lessonId?button('이번 설명 다시 보기','lesson-start','secondary',`data-lesson="${practice.lessonId}"`):''}${button('복습 노트','nav','secondary','data-view="review"')}</div></div>`;
  }
  const question=practice.list[practice.position],chosen=practice.choice!==null,correct=practice.choice===question.answer;
  const lesson=question.lessonId?lessons.find(item=>item.id===question.lessonId):null;
  return `<div class="quiz-wrap"><div class="quiz-top"><button class="text-button" data-action="${practice.lessonId?'lesson-start':'nav'}" ${practice.lessonId?`data-lesson="${practice.lessonId}" data-topic="${question.wordIndex!==undefined?'words':'grammar'}"`:'data-view="review"'}>${icon('back')} ${practice.lessonId?'배운 내용 다시 보기':'복습 노트'}</button><span>${practice.lessonId?`${practice.lessonId}번 학습 · `:''}${practice.position+1} / ${practice.list.length}</span></div><section class="question-card"><div class="question-label"><span>${question.kind||domains[question.domain].name} · ${lesson?'배운 내용 적용':'함께 익히기'}</span><span>${chosen?'해설 확인':'읽고 선택해요'}</span></div><h1 tabindex="-1" class="question-title">${question.title}</h1>${questionContent(question,`practice-${question.id}`)}<div class="choices">${orderedOptions(question).map((option,index)=>`<div class="choice-shell"><button class="choice practice-choice ${chosen&&option.index===question.answer?'right':''} ${chosen&&option.index===practice.choice&&!correct?'wrong':''}" data-action="practice-answer" data-choice="${option.index}" ${chosen?'disabled':''}><span class="choice-letter">${String.fromCharCode(65+index)}</span><span class="choice-text">${ja(option.text)}</span>${chosen&&option.index===question.answer?icon('check'):''}</button>${hasJapanese(option.text)?`<div class="choice-meaning">${optionMeaning(option.text,`practice-${question.id}-option-${option.index}`)}</div>`:''}</div>`).join('')}${!chosen?'<button class="choice unknown" data-action="practice-answer" data-choice="-1"><span class="choice-letter">?</span><span>아직 모르겠어요 · 해설 보기</span></button>':''}</div>${chosen?`<div class="practice-feedback ${correct?'success':''}" role="status"><b>${correct?'의미를 잘 연결했어요.':'설명과 함께 다시 살펴봐요.'}</b><p>${rich(question.explanation,`practice-${question.id}-explanation`)}</p></div>`:''}${lesson?`<details class="concept-reminder"><summary>${icon('book')} 이 문제의 학습 내용 다시 보기</summary>${question.wordIndex!==undefined?wordCard(lesson.words[question.wordIndex],question.wordIndex,`reminder-word-${question.id}`):question.concepts.map(index=>index<2?conceptCard(lesson.grammar[index],index,`reminder-${question.id}-${index}`,true):expressionCard(lesson.expression,`reminder-${question.id}-expression`)).join('')}</details>`:''}</section><div class="quiz-bottom"><span class="save-caption">${lesson?'설명을 참고해도 괜찮아요':'원하는 만큼 이어서 공부해요'}</span>${button((practice.position===practice.list.length-1?'학습 결과 보기':'다음 문항')+icon('arrow'),'practice-next','primary',chosen?'':'disabled')}</div></div>`;
}
function locked(label,title,description) { return `<div class="locked-state"><div class="large-icon">${icon('book')}</div><div class="eyebrow">${label}</div><h1 tabindex="-1">${title}</h1><p>${description}</p>${button('진단으로 출발점 찾기 '+icon('arrow'),'start')}</div>`; }
function privacyNote() { return '<div class="gentle-note">'+icon('lock')+'<span>진단과 복습 기록은 지금 사용하는 브라우저에 저장돼요. 다른 기기에서 이어보려면 결과를 복사해 보관해 주세요.</span></div>'; }
function selectAnswer(choice) { const question=questions[state.position], prior=state.answers[question.id]; state.answers[question.id]={choice,unsure:choice===-1?false:prior?.unsure||false}; save(); render({focus:false}); document.querySelector(`input[name="answer"][value="${choice}"]`)?.focus({preventScroll:true}); }
function dialog(content) { const element=document.querySelector('#dialog'); element.innerHTML=content; element.showModal(); }
function copyResult() {
  const text=resultText(state);
  const fallback=()=>{dialog(`<h2>결과를 채팅에 공유하기</h2><p>아래 내용을 복사해서 대화에 붙여 넣어 주세요.</p><textarea readonly aria-label="진단 결과">${esc(text)}</textarea><div class="button-row">${button('텍스트 파일로 저장','download','secondary')}${button('닫기','dialog-close','primary')}</div>`); document.querySelector('#dialog textarea').select();};
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(()=>toast('결과를 복사했어요. 채팅에 붙여 넣어 주세요.')).catch(fallback); else fallback();
}
function updateCatalogResults(){
 state.catalog.page=catalogPage(state.catalog).page;
 save();
 const results=document.querySelector('#catalog-results');
 if(results)results.innerHTML=catalogResults(state,sequenceHelpers());
}
function openCatalogItem(id,{continueTrail=false,resume=false}={}){
 const item=getCatalogEntry(id);if(!item)return;
 if(resume){catalogTrail=resumeCatalogReading(state.catalog,id);}
 else if(!continueTrail){
  let matches=filterCatalog(state.catalog);
  if(!matches.some(x=>x.id===id))matches=filterCatalog({...state.catalog,type:item.type,phase:'all',tag:'all',status:'all',query:''});
  catalogTrail=matches.map(x=>x.id);
 }
 const position=filterCatalog(state.catalog).findIndex(x=>x.id===id);
 if(position>=0)state.catalog.page=Math.floor(position/CATALOG_PAGE_SIZE);
 state.catalog.lastItem=id;save();go('catalog-detail');
}
document.addEventListener('submit',event=>{
 if(!event.target.matches('.catalog-search'))return;
 event.preventDefault();state.catalog.query=document.querySelector('#catalog-query').value.slice(0,120);state.catalog.page=0;updateCatalogResults();
});
document.addEventListener('input',event=>{
 if(event.target.id!=='catalog-query'||event.isComposing)return;
 state.catalog.query=event.target.value.slice(0,120);state.catalog.page=0;updateCatalogResults();
});
document.addEventListener('compositionend',event=>{
 if(event.target.id!=='catalog-query')return;
 state.catalog.query=event.target.value.slice(0,120);state.catalog.page=0;updateCatalogResults();
});
document.addEventListener('change',event=>{
 if(event.target.id==='catalog-phase'){state.catalog.phase=['0','1','2','3'].includes(event.target.value)?event.target.value:'all';state.catalog.page=0;updateCatalogResults();}
 if(event.target.id==='catalog-tag'){state.catalog.tag=catalogTagsFor(state.catalog.type).some(([tag])=>tag===event.target.value)?event.target.value:'all';state.catalog.page=0;updateCatalogResults();}
 if(event.target.id==='catalog-status'){
  state.catalog.status=['new','known'].includes(event.target.value)?event.target.value:'all';state.catalog.page=0;updateCatalogResults();
 }

  if (event.target.name==='answer'&&screen==='quiz') selectAnswer(Number(event.target.value));
  if (event.target.name==='unsure'&&screen==='quiz') { const a=state.answers[questions[state.position].id]; if(a){a.unsure=event.target.checked;save();} }
});
document.addEventListener('click',event=>{
  const target=event.target.closest('[data-action]'); if(!target||target.disabled)return;
  const action=target.dataset.action;
  if(action==='catalog-type'){state.catalog.tag='all';state.catalog.type=['grammar','bookmarks'].includes(target.dataset.type)?target.dataset.type:'words';if(state.catalog.type==='bookmarks'){state.catalog.phase='all';state.catalog.status='all';state.catalog.query='';}state.catalog.page=0;save();render({focus:false});document.querySelector('[data-action="catalog-type"][aria-pressed="true"]')?.focus({preventScroll:true});return;}
  if(action==='catalog-phase'){state.catalog.phase=['0','1','2','3'].includes(target.dataset.phase)?target.dataset.phase:'all';state.catalog.page=0;save();render({focus:false});document.querySelector('[data-action="catalog-phase"][aria-pressed="true"]')?.focus({preventScroll:true});return;}
  if(action==='catalog-clear'){state.catalog.phase='all';state.catalog.tag='all';state.catalog.status='all';state.catalog.query='';state.catalog.page=0;save();render({focus:false});document.querySelector('#catalog-query')?.focus({preventScroll:true});return;}
  if(action==='catalog-page'){const page=Number(target.dataset.page);if(!Number.isInteger(page))return;state.catalog.page=page;updateCatalogResults();const row=document.querySelector('.catalog-row');row?.focus({preventScroll:true});document.querySelector('#catalog-results')?.scrollIntoView({block:'start'});return;}
  if(action==='catalog-resume'){openCatalogItem(target.dataset.id,{resume:true});return;}
  if(action==='catalog-open'){openCatalogItem(target.dataset.id);return;}
  if(action==='catalog-next'){if(catalogTrail.includes(target.dataset.id))openCatalogItem(target.dataset.id,{continueTrail:true});return;}
  if(action==='catalog-bookmark'){
   const id=target.dataset.id;if(!toggleCatalogBookmark(state.catalog,id))return;
   state.catalog.page=catalogPage(state.catalog).page;save();render({focus:false});
   (document.querySelector(`[data-action="catalog-bookmark"][data-id="${id}"]`)||document.querySelector('.catalog-row')||document.querySelector('[data-action="catalog-type"][aria-pressed="true"]'))?.focus({preventScroll:true});
   toast(state.catalog.bookmarks[id]?'책갈피에 저장했어요.':'책갈피를 해제했어요.');return;
  }
  if(action==='catalog-known'){if(toggleCatalogKnown(state.catalog,target.dataset.id)){save();render({focus:false});document.querySelector('[data-action="catalog-known"]')?.focus({preventScroll:true});toast(state.catalog.known[target.dataset.id]?'익힌 항목으로 저장했어요.':'아직 안 익힌 항목으로 바꿨어요.');}return;}
  if(action==='catalog-source'){const item=getCatalogEntry(target.dataset.id);if(!item?.sources.some(x=>x.setId===target.dataset.set))return;state.activeSet=target.dataset.set;currentSequence().step=item.type==='words'?1:2;save();go('sequence');return;}
  if(action==='transfer-open'){if(openTransfer(state,target.dataset.id)){transferRetry=false;save();go('transfer');}return;}
  if(action==='transfer-answer'){const id=target.dataset.id;if(currentTransferAnswer(state,id)&&!transferRetry)return;if(answerTransfer(state,id,Number(target.dataset.choice))){transferRetry=false;save();render({focus:false});document.querySelector('.practice-feedback')?.focus({preventScroll:true});document.querySelector('.practice-feedback')?.scrollIntoView({block:'nearest'});}return;}
  if(action==='transfer-another'){if(openTransfer(state,target.dataset.source,{next:true})){transferRetry=false;save();go('transfer');}return;}
  if(action==='transfer-retry'){transferRetry=true;render({focus:false});return;}
  if(action==='transfer-next'){state.transfer.active=null;const next=sequenceReview(state).find(q=>transferBank[q.id]);if(next){openTransfer(state,next.id);transferRetry=false;save();go('transfer');}else{save();go('review');}return;}
  if(action==='sequence-outline'){dialog(`<h2>한 세트의 학습 흐름</h2><p>읽기와 학습을 먼저 하고, 다른 상황의 글과 소리에서 확인해요.</p><ol class="sequence-outline">${currentSet().steps.map(step=>`<li>${step.name}</li>`).join('')}</ol><p>모든 단계는 자유롭게 이동하고, 학습 위치는 저장됩니다.</p>${button('닫기','dialog-close','primary')}`);return;}
  if(action==='sequence-open'){if(target.dataset.set&&courseSets.some(s=>s.id===target.dataset.set)){state.activeSet=target.dataset.set;currentSequence();save();}go('sequence');return;}
  if(action==='sequence-step'){const n=Number(target.dataset.step);if(Number.isInteger(n)&&n>=0&&n<6){if(n!==currentSequence().step&&currentSequence().step<3)currentSequence().read[currentSequence().step]=true;currentSequence().step=n;save();go('sequence');}return;}
  if(action==='sequence-next'){if(currentSequence().step<3)currentSequence().read[currentSequence().step]=true;currentSequence().step=Math.min(5,currentSequence().step+1);save();go('sequence');return;}
  if(action==='sequence-known'){const n=Number(target.dataset.word);if(Number.isInteger(n)&&n>=0&&n<currentSet().words.length){currentSequence().known[n]=!currentSequence().known[n];save();render({focus:false});}return;}
  if(action==='sequence-answer'){const id=target.dataset.id;if(![...currentSet().apply,...currentSet().listen,...currentSet().recall].some(q=>q.id===id))return;if(currentSequence().answers[id]&&!sequenceRetry.has(id))return;const q=sequenceQuestions.find(item=>item.id===id);if(q&&!q.skill.startsWith('청해'))currentSequence().help[id]=true;if(answerCourseQuestion(state,id,Number(target.dataset.choice))){sequenceRetry.delete(id);save();render({focus:false});const feedback=document.getElementById(id)?.querySelector('.practice-feedback');feedback?.focus({preventScroll:true});feedback?.scrollIntoView({block:'nearest'});}return;}
  if(action==='sequence-retry'){sequenceRetry.add(target.dataset.id);render({focus:false});document.getElementById(target.dataset.id)?.scrollIntoView({block:'center'});return;}
  if(action==='sequence-revisit'){const id=target.dataset.id,set=questionSet(id);if(!set)return;state.transfer.active=null;state.activeSet=set.id;currentSequence().step=set.apply.some(q=>q.id===id)?(set.apply.find(q=>q.id===id).section||3):set.listen.some(q=>q.id===id)?4:5;save();go('sequence');document.getElementById(id)?.scrollIntoView({block:'center'});return;}
  if(action==='nav'){if(target.dataset.view==='catalog')state.catalog.page=catalogPage(state.catalog).page;if(screen==='transfer'){state.transfer.active=null;save();}go(target.dataset.view==='results'?'results':target.dataset.view);}
  if(action==='start'){if(state.completedAt){go('results');return;} go('quiz');}
  if(action==='show-results')go('results');
  if(action==='previous'&&state.position>0){state.position--;save();go('quiz');}
  if(action==='next'&&state.answers[questions[state.position].id]){if(state.position<questions.length-1){state.position++;save();go('quiz');}else if(answered()===questions.length){state.completedAt=new Date().toISOString();save();go('results');}else{state.position=questions.findIndex(q=>!state.answers[q.id]);save();go('quiz');}}
  if(action==='copy')copyResult();
  if(action==='reset')dialog(`<div class="large-icon">${icon('compass')}</div><h2>진단을 새로 시작할까요?</h2><p>현재 진단 결과와 복습 기록이 초기화돼요. 새 수업의 진행과 복습 기록은 유지돼요. 보관하려면 먼저 결과를 복사해 주세요.</p><div class="button-row">${button('취소','dialog-close','secondary')}${button('새로 시작하기','confirm-reset')}</div>`);
  if(action==='dialog-close')document.querySelector('#dialog').close();
  if(action==='confirm-reset'){const completedLessons=state.lessons,course=state.course,sequence=state.sequence,readingSize=state.readingSize,activeSet=state.activeSet,sequences=state.sequences,transfer=state.transfer,catalog=state.catalog,courseReview=Object.fromEntries(Object.entries(state.review).filter(([id])=>courseExercises.some(q=>q.id===id)));state=freshState();state.lessons=completedLessons;state.course=course;state.sequence=sequence;state.readingSize=readingSize;state.activeSet=activeSet;state.sequences=sequences;state.transfer=transfer;state.catalog=catalog;state.review=courseReview;save();document.querySelector('#dialog').close();go('quiz');}
  if(action==='lesson-start')openLesson(Number(target.dataset.lesson),target.dataset.topic);
  if(action==='study-topic'){studyTopic=target.dataset.topic==='words'?'words':'grammar';go('lesson');}
  if(action==='lesson-read'){markLessonRead(state,Number(target.dataset.lesson));save();render({focus:false});toast('읽기 완료를 저장했어요.');}
  if(action==='read-next'){const id=Number(target.dataset.lesson);markLessonRead(state,id);save();if(id<lessons.length)openLesson(id+1);else go('plan');}
  if(action==='lesson-exercises')startPractice(false,null,Number(target.dataset.lesson),false,target.dataset.mode||'all');
  if(action==='practice-start')startPractice();
  if(action==='practice-all')startPractice(true);
  if(action==='practice-one')startPractice(false,target.dataset.id);
  if(action==='practice-answer'&&practice.choice===null){practice.choice=Number(target.dataset.choice);const q=practice.list[practice.position];state.review[q.id]=practice.choice===q.answer;if(q.lessonId)recordCourseAnswer(state,q.id,practice.choice);save();render({focus:false});document.querySelector('[data-action="practice-next"]')?.focus({preventScroll:true});}
  if(action==='practice-next'&&practice.choice!==null){if(practice.position===practice.list.length-1){practice.finished=true;if(practice.lessonId){completeCourseLesson(state,practice.lessonId);save();}}else{practice.position++;practice.choice=practice.resume?(state.course.answers[practice.list[practice.position].id]?.choice??null):null;if(practice.lessonId&&practice.mode!=='words'){state.course.position[practice.lessonId]=practice.position;save();}}go('practice');}
  if(action==='download'){const blob=new Blob([resultText(state)],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='kotoba-result.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
});
document.addEventListener('keydown',event=>{
  if(screen!=='quiz'||document.querySelector('#dialog').open||event.ctrlKey||event.metaKey||event.altKey)return;
  if(/^[0-4]$/.test(event.key)){event.preventDefault();selectAnswer(event.key==='0'?-1:orderedOptions(questions[state.position])[Number(event.key)-1].index);}
  if(event.key==='Enter'&&event.target.tagName!=='BUTTON'){const next=document.querySelector('[data-action="next"]');if(next&&!next.disabled){event.preventDefault();next.click();}}
});
render({focus:false});

document.addEventListener('toggle',event=>{if(event.target.id==='sequence-transcript'&&event.target.open){currentSequence().transcript=true;save();}},true);
document.addEventListener('play',event=>{if(event.target.matches?.('[data-seq-audio]')){currentSequence().heard=true;save();}},true);
document.addEventListener('error',event=>{if(event.target.matches?.('[data-seq-audio]')){const status=document.querySelector('#audio-status');if(status)status.textContent='음성을 불러오지 못했어요. 다시 접속하거나 대본을 펼쳐 학습할 수 있어요.';}},true);
