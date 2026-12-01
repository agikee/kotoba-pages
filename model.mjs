import { questions, domains, BANK_VERSION, lessons, courseExercises, CURRICULUM_VERSION } from './data.mjs';
import {freshSequence,sanitizeSequence} from './sequence-model.mjs?v=reading-kana-1';
import {courseSets,setOne} from './sequence.mjs?v=reading-kana-1';
import {freshTransfer,sanitizeTransfer,validateTransferState} from './transfer-model.mjs?v=reading-kana-1';
import {freshCatalog,sanitizeCatalog} from './catalog-model.mjs?v=reading-kana-1';
export const STORAGE_KEY = 'kotoba.learning.v1';
export function freshCourse() { return { version: CURRICULUM_VERSION, answers: {}, completed: {}, position: {}, studied: {}, read: {} }; }
export function freshState() { return { version: BANK_VERSION, answers: {}, position: 0, completedAt: null, review: {}, support: {}, lessons: {}, course: freshCourse(), sequence:freshSequence(), savedAt:null, readingSize:'standard', activeSet:courseSets[0].id, sequences:{}, transfer:freshTransfer(), catalog:freshCatalog() }; }
export function sanitize(raw) {
  const state = freshState();
  if (!raw || raw.version !== BANK_VERSION) return state;
  state.transfer=sanitizeTransfer(raw.transfer);
  state.catalog=sanitizeCatalog(raw.catalog);
  if(raw.readingSize==='large')state.readingSize='large';
  state.sequence=sanitizeSequence(raw.sequence);
  if(!raw.activeSet&&raw.sequence)state.activeSet=setOne.id;
  if(courseSets.some(s=>s.id===raw.activeSet))state.activeSet=raw.activeSet;
  for(const set of courseSets.filter(s=>s.id!==setOne.id))if(raw.sequences?.[set.id])state.sequences[set.id]=sanitizeSequence(raw.sequences[set.id],set);
  if(typeof raw.savedAt==='string'&&!Number.isNaN(Date.parse(raw.savedAt)))state.savedAt=raw.savedAt;
  for (const question of questions) {
    const answer = raw.answers?.[question.id];
    if (answer && Number.isInteger(answer.choice) && answer.choice >= -1 && answer.choice < question.options.length) {
      state.answers[question.id] = { choice: answer.choice, unsure: !!answer.unsure };
    }
    if (raw.review?.[question.id] === true) state.review[question.id] = true;
    const support = raw.support?.[question.id];
    if (support?.reading || support?.translation) state.support[question.id] = { reading: !!support.reading, translation: !!support.translation };
  }
  for (const lesson of lessons) if (raw.lessons?.[lesson.id] === true) state.lessons[lesson.id] = true;
  for (const question of courseExercises) if (raw.review?.[question.id] === true) state.review[question.id] = true;
  if (raw.course?.version === CURRICULUM_VERSION) {
    for(const question of courseExercises) {
      const answer=raw.course.answers?.[question.id];
      if(answer && Number.isInteger(answer.choice) && answer.choice>=-1 && answer.choice<question.options.length) state.course.answers[question.id]={choice:answer.choice,needsReview:!!answer.needsReview||answer.choice!==question.answer,attempts:Math.max(1,Math.min(10000,Number.isInteger(answer.attempts)?answer.attempts:1))};
    }
    for(const lesson of lessons) {
      if(raw.course.studied?.[lesson.id]===true)state.course.studied[lesson.id]=true;
      if(raw.course.read?.[lesson.id]===true)state.course.read[lesson.id]=true;
      // Keep the previous four-question completion record; new total completion is derived below.
      if(raw.course.completed?.[lesson.id]===true && lesson.exercises.filter(q=>q.wordIndex===undefined).every(q=>state.course.answers[q.id]))state.course.completed[lesson.id]=true;
      const position=raw.course.position?.[lesson.id];
      if(Number.isInteger(position))state.course.position[lesson.id]=Math.max(0,Math.min(lesson.exercises.length-1,position));
    }
  }
  state.position = Math.max(0, Math.min(questions.length - 1, Number.isInteger(raw.position) ? raw.position : 0));
  if (Object.keys(state.answers).length === questions.length && typeof raw.completedAt === 'string' && !Number.isNaN(Date.parse(raw.completedAt))) state.completedAt = raw.completedAt;
  validateTransferState(state);
  return state;
}
export function recordCourseAnswer(state,id,choice) {
  const question=courseExercises.find(q=>q.id===id);
  if(!question||!Number.isInteger(choice)||choice < -1||choice>=question.options.length)return false;
  const prior=state.course.answers[id];
  state.course.answers[id]={choice,needsReview:!!prior?.needsReview||choice!==question.answer,attempts:Math.min(10000,(prior?.attempts||0)+1)};
  return true;
}
export function completeCourseLesson(state,id) {
  const lesson=lessons.find(item=>item.id===id);
  if(!lesson||!lesson.exercises.every(q=>state.course.answers[q.id]))return false;
  state.course.completed[id]=true;state.course.position[id]=0;return true;
}
export function courseProgress(state,id) {
  const lesson=lessons.find(item=>item.id===id);
  if(!lesson)return {answered:0,correct:0,total:0,completed:false};
  return {answered:lesson.exercises.filter(q=>state.course.answers[q.id]).length,correct:lesson.exercises.filter(q=>state.course.answers[q.id]?.choice===q.answer).length,total:lesson.exercises.length,completed:!!state.course.completed[id]&&lesson.exercises.every(q=>state.course.answers[q.id])};
}
export function markLessonRead(state,id) { if(!lessons.some(lesson=>lesson.id===id))return false;state.course.read[id]=true;return true; }
export function courseResumePosition(state,id,mode='all') {
  const lesson=lessons.find(item=>item.id===id);if(!lesson)return 0;
  const list=mode==='words'?lesson.exercises.filter(q=>q.wordIndex!==undefined):lesson.exercises;
  if(mode==='words' || state.course.completed[id]&&!courseProgress(state,id).completed) { const next=list.findIndex(q=>!state.course.answers[q.id]);return next<0?0:next; }
  return Math.max(0,Math.min(list.length-1,state.course.position[id]||0));
}
export function reviewItems(state) {
  return [...summarize(state).reviewQuestions,...courseExercises.filter(q=>state.course.answers[q.id]?.needsReview)];
}
export function summarize(state) {
  const scores = Object.fromEntries(Object.entries(domains).map(([key, domain]) => [key, { ...domain, key, total: 0, correct: 0, unknown: 0, unsure: 0, answered: 0, assisted: 0, independentCorrect: 0 }]));
  for (const question of questions) {
    const score = scores[question.domain], answer = state.answers[question.id];
    score.total++;
    if (!answer) continue;
    score.answered++;
    const helped = !!(state.support?.[question.id]?.reading || state.support?.[question.id]?.translation);
    if (helped) score.assisted++;
    if (!helped && answer.choice === question.answer) score.independentCorrect++;
    if (answer.choice === question.answer) score.correct++;
    if (answer.choice === -1) score.unknown++;
    if (answer.unsure && answer.choice !== -1) score.unsure++;
  }
  for (const score of Object.values(scores)) {
    score.percent = Math.round(score.correct / score.total * 100);
    score.independentTotal = score.answered - score.assisted;
    score.independentPercent = score.independentTotal ? Math.round(score.independentCorrect / score.independentTotal * 100) : null;
  }
  const soundKnown = questions.filter(question => question.pair && state.answers[question.id] && state.answers[question.id].choice !== question.answer && !state.support?.[question.pair]?.translation && !state.answers[question.pair]?.unsure && state.answers[question.pair]?.choice === questions.find(other => other.id === question.pair).answer).map(question => question.prompt);
  const reviewQuestions = questions.filter(question => { const a = state.answers[question.id], h = state.support?.[question.id]; return a && (a.choice !== question.answer || a.unsure || h?.reading || h?.translation); });
  return { scores, correct: Object.values(scores).reduce((sum, score) => sum + score.correct, 0), assisted: Object.values(scores).reduce((sum, score) => sum + score.assisted, 0), answered: Object.keys(state.answers).length, soundKnown, reviewQuestions };
}
export function allocation(scores) {
  const minutes = { kanji: 5, vocabulary: 4, grammar: 6, reading: 5, expression: 5 };
  const estimate = key => scores[key].assisted ? (scores[key].independentPercent ?? 70) : scores[key].percent;
  if (estimate('kanji') < 60) { minutes.kanji += 3; minutes.reading -= 2; minutes.expression--; }
  if (estimate('grammar') < 60) { minutes.grammar += 2; minutes.vocabulary--; minutes.expression--; }
  if (estimate('vocabulary') < 50) { minutes.vocabulary += 2; minutes.kanji--; minutes.reading--; }
  return minutes;
}
export function orderedOptions(question) {
  let seed = [...question.id].reduce((value, char) => value * 31 + char.charCodeAt(0), 17) >>> 0;
  // Mix nearby question IDs so consecutive words do not get the same option order.
  seed = Math.imul(seed ^ (seed >>> 16), 0x85ebca6b) >>> 0;
  seed = Math.imul(seed ^ (seed >>> 13), 0xc2b2ae35) >>> 0;
  seed = (seed ^ (seed >>> 16)) >>> 0;
  const options = question.options.map((text, index) => ({ text, index }));
  for (let i = options.length - 1; i > 0; i--) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; const j = Math.floor(seed / 4294967296 * (i + 1)); [options[i], options[j]] = [options[j], options[i]]; }
  return options;
}
export function resultText(state) {
  const summary = summarize(state);
  return ['ことば · 일본어 학습 진단', `진단일: ${new Date(state.completedAt).toLocaleDateString('ko-KR')}`, '학습 방식: 번호 순서로 자유롭게, 횟수 제한 없이', '객관식 자체 진단: 정식 JLPT 점수·급수 또는 말하기·청해 평가가 아님', '읽는 법과 한국어 뜻이 항상 표시되며, 해당 진단 응답은 도움을 포함한 학습 기록으로 구분함 (이전 기록도 유지)', '', ...Object.values(summary.scores).map(score => `${score.name}: ${score.correct}/${score.total} (도움 사용 ${score.assisted}, 모름 ${score.unknown}, 확신 없음 ${score.unsure}; 도움 없이 ${score.independentCorrect}/${score.independentTotal})`), '', `소리의 뜻은 고르지만 읽기가 막힌 단어: ${summary.soundKnown.join(', ') || '이번 문항에서 확인되지 않음'}`, '', '복습할 항목:', ...summary.reviewQuestions.map(question => `- ${domains[question.domain].name}: ${question.word ? question.prompt : question.point || question.title} (${state.support?.[question.id]?.translation || state.support?.[question.id]?.reading ? '도움 사용' : state.answers[question.id].choice === -1 ? '모름' : state.answers[question.id].unsure ? '재확인 필요' : '오답'})`), '', '이 결과에 맞춰 원하는 만큼 이어갈 수 있는 학습 내용을 함께 조정하고 싶어요.'].join('\n');
}
