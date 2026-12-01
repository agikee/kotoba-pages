import { curriculumPhrases } from './curriculum.mjs';
import {sequencePhrases,courseGlosses} from './sequence.mjs?v=reading-kana-1';
import {kanjiGlosses} from './kanji-glosses.mjs';
import {wordNoteEntries,wordNoteIndex} from './word-notes.mjs?v=reading-kana-1';
import {essentialPhrases,essentialGlosses} from './catalog-additions.mjs?v=reading-kana-1';
import {wordNoteEntries as extraWordNotes,wordNoteIndex as extraWordIndex} from './catalog-word-notes.mjs?v=reading-kana-1';
// Every learning expression has a reviewed Korean gloss and an explicit reading.
export const normalizeJapanese = text => String(text)
  .replace(/([\p{Script=Han}々ヶ]+)（[ぁ-ゖー]+）/gu, '$1')
  .replace(/[ぁ-ゖー]+（([\p{Script=Han}々ヶ]+)）/gu, '$1');
export const japaneseReading = text => String(text)
  .replace(/[\p{Script=Han}々ヶ]+（([ぁ-ゖー]+)）/gu, '$1')
  .replace(/([ぁ-ゖー]+)（[\p{Script=Han}々ヶ]+）/gu, '$1')
  .replace(/[ァ-ヶ]/gu, char => String.fromCodePoint(char.codePointAt(0) - 0x60));

export function kanjiReadings(text) {
  const seen = new Set();
  const pairs = [];
  for (const match of String(text).matchAll(/([\p{Script=Han}々ヶ]+)（([ぁ-ゖー]+)）|([ぁ-ゖー]+)（([\p{Script=Han}々ヶ]+)）/gu)) {
    const kanji = match[1] || match[4], reading = match[2] || match[3];
    const key = `${kanji}:${reading}`;
    if (!seen.has(key)) { pairs.push({kanji, reading}); seen.add(key); }
  }
  return pairs;
}

export function kanjiNotes(text) {
  return kanjiReadings(text).map(pair => ({...pair, meaning:
    kanjiGlosses[`${pair.kanji}:${pair.reading}`] || courseGlosses[`${pair.kanji}:${pair.reading}`] || kanjiGlosses[pair.kanji] ||
    essentialGlosses[`${pair.kanji}:${pair.reading}`] || exactPhrases.get(`${pair.kanji}（${pair.reading}）`)?.ko || ''
  }));
}

export function wordNotes(text) {
  const original=wordNoteIndex[String(text)],ids=original||extraWordIndex[String(text)],entries=original?wordNoteEntries:extraWordNotes;
  return ids ? ids.map(id=>{const [kanji,reading,meaning]=entries[id];return {kanji,reading,meaning};}) : kanjiNotes(text);
}

// Split only aligned translations, so each sentence keeps its own reviewed meaning.
export function learningSentences(text) {
  return learningTokens(text).flatMap(token => {
    if (!token.jp) return [token];
    const jp = token.jp.match(/[^。！？]+[。！？]*[」』”]?/gu) || [token.jp];
    const ko = token.ko.split(/(?<=[.!?])\s+/u);
    if (jp.length < 2 || jp.length !== ko.length) return [token];
    return jp.map((sentence, i) => ({jp: sentence.trim(), ko: ko[i], key: normalizeJapanese(sentence.trim())}));
  });
}
export const lexicon = [
  ['予定（よてい）', '예정 · 계획'], ['連絡（れんらく）', '연락'], ['経験（けいけん）', '경험'],
  ['責任（せきにん）', '책임'], ['傾向（けいこう）', '경향'], ['貢献（こうけん）', '기여 · 공헌'],
  ['よてい', '예정 · 계획'], ['れんらく', '연락'], ['けいけん', '경험'], ['せきにん', '책임'], ['けいこう', '경향'], ['こうけん', '기여 · 공헌'],
  ['よて', '이 문항의 읽기 후보: 요테. 표제어의 올바른 읽기는 아니에요.'],
  ['よやく', '예약'], ['よってい', '이 문항의 읽기 후보: 욧테이. 표제어의 올바른 읽기는 아니에요.'],
  ['れんかく', '이 문항의 읽기 후보: 렌카쿠. 표제어의 올바른 읽기는 아니에요.'],
  ['れいらく', '이 문항의 읽기 후보: 레이라쿠. 표제어의 올바른 읽기는 아니에요.'],
  ['れんろく', '이 문항의 읽기 후보: 렌로쿠. 표제어의 올바른 읽기는 아니에요.'],
  ['けいげん', '경감 · 줄임. 이 문항의 단어와는 다른 단어예요.'], ['きけん', '위험. 이 문항의 단어와는 다른 단어예요.'],
  ['けけん', '이 문항의 읽기 후보: 케켄. 표제어의 올바른 읽기는 아니에요.'],
  ['せきじん', '이 문항의 읽기 후보: 세키진. 표제어의 올바른 읽기는 아니에요.'],
  ['せつにん', '이 문항의 읽기 후보: 세츠닌. 표제어의 올바른 읽기는 아니에요.'],
  ['せいにん', '이 문항의 읽기 후보: 세이닌. 표제어의 올바른 읽기는 아니에요.'],
  ['けんこう', '건강. 이 문항의 단어와는 다른 단어예요.'],
  ['けいごう', '이 문항의 읽기 후보: 케이고오. 표제어의 올바른 읽기는 아니에요.'], ['きこう', '기후 등으로 쓰이는 소리예요. 이 문항의 단어와는 달라요.'],
  ['こうげん', '고원 등으로 쓰이는 소리예요. 이 문항의 단어와는 달라요.'],
  ['こけん', '체면 · 위신. 이 문항의 단어와는 다른 단어예요.'], ['きょうけん', '강권 등으로 쓰이는 소리예요. 이 문항의 단어와는 달라요.'],
  ['予約（よやく）', '예약'], ['責任者（せきにんしゃ）', '책임자'], ['明日（あした）の予定（よてい）', '내일의 일정'],
  ['また連絡（れんらく）するね', '또 연락할게'], ['経験（けいけん）がある', '경험이 있다'], ['責任（せきにん）を持（も）つ', '책임을 지다'],
  ['増（ふ）える傾向（けいこう）がある', '늘어나는 경향이 있다'], ['チームに貢献（こうけん）する', '팀에 기여하다'],
  ['連絡（れんらく）が取（と）れる', '연락이 닿다'], ['経験（けいけん）を積（つ）む', '경험을 쌓다'], ['社会（しゃかい）に貢献（こうけん）する', '사회에 기여하다'],
  ['今後（こんご）は、毎週（まいしゅう）月曜日（げつようび）に集（あつ）まることになりました。', '앞으로 매주 월요일에 모이기로 정해졌습니다.'],
  ['明日（あした）は私（わたし）が発表（はっぴょう）する番（ばん）なので、休（やす）む＿＿＿。', '내일은 제가 발표할 차례이기 때문에, 쉬는 것은 ___.'],
  ['行（い）きたくないわけではないんですが、今週（こんしゅう）はちょっと…。', '가기 싫은 것은 아닌데, 이번 주는 좀….'],
  ['慎重（しんちょう）に進（すす）めるに越（こ）したことはないが、時間（じかん）をかければいいというものでもない。', '신중하게 진행하는 것이 좋지만, 시간을 많이 들인다고 무조건 좋은 것은 아니다.'],
  ['詳（くわ）しく調（しら）べた＿＿＿、今回（こんかい）は見送（みおく）ることにしました。', '자세히 조사한 ___, 이번에는 보류하기로 했습니다.'],
  ['わけにはいかない', '사정이나 책임 때문에 ~할 수 없다'], ['に違（ちが）いない', '~임에 틀림없다'], ['ようになっている', '~하도록 되어 있다'], ['ところだった', '막 ~하려던 참이었다 / 하마터면 ~할 뻔했다'],
  ['うえで', '~한 뒤에, 그것을 바탕으로'], ['うちに', '~하는 동안에 / ~하기 전에'], ['かわりに', '~하는 대신에'], ['とたんに', '~하자마자'],
  ['〜ことになる', '~하기로 정해지다'], ['〜ことにする', '~하기로 결정하다'], ['〜ようになる', '~하게 되다'],
  ['〜わけにはいかない', '사정이나 책임 때문에 ~할 수 없다'], ['〜わけではない', '반드시 ~인 것은 아니다 / ~라는 뜻은 아니다'],
  ['〜に越（こ）したことはない', '~하는 것이 가장 좋다'], ['〜ばいいというものではない', '~하면 무조건 좋은 것은 아니다'],
  ['〜たうえで', '~한 뒤에, 그 결과를 바탕으로'], ['ため', '~하기 위해 / ~때문에'], ['ただし', '다만 · 단'],
  ['説明（せつめい）を短（みじか）くし、意見（いけん）を出（だ）し合（あ）う時間（じかん）を増（ふ）やすため', '설명을 줄이고 서로 의견을 나눌 시간을 늘리기 위해'],
  ['来月（らいげつ）から', '다음 달부터'], ['〜ことになった', '~하기로 정해졌다'],
  ['時間（じかん）を減（へ）らすことには賛成（さんせい）です。まずは会議（かいぎ）を短（みじか）くしてみませんか。', '시간을 줄이는 것에는 찬성합니다. 우선 회의를 짧게 해 보면 어떨까요?'],
  ['では、すべての会議（かいぎ）をなくしましょう。', '그럼 모든 회의를 없앱시다.'],
  ['会議（かいぎ）は多（おお）いほどいいと思（おも）います。', '회의는 많을수록 좋다고 생각합니다.'],
  ['会議（かいぎ）の話（はなし）はもうしないでください。', '회의 이야기는 이제 하지 말아 주세요.'],
  ['金曜日（きんようび）までに終（お）わる見込（みこ）みですが、確認（かくにん）の結果（けっか）によっては変更（へんこう）になる可能性（かのうせい）があります。', '금요일까지 끝날 전망이지만, 확인 결과에 따라 변경될 가능성이 있습니다.'],
  ['金曜日（きんようび）までに必（かなら）ず終（お）わります。', '금요일까지 반드시 끝납니다.'],
  ['金曜日（きんようび）までには絶対（ぜったい）に終（お）わりません。', '금요일까지는 절대로 끝나지 않습니다.'],
  ['もう終（お）わったので、確認（かくにん）は不要（ふよう）です。', '이미 끝났으므로 확인은 필요 없습니다.'],
  ['言（い）いたいことはわかるけど、長（なが）い目（め）で見（み）るとどうなんだろうね。', '무슨 말을 하려는지는 알겠지만, 길게 보면 어떨지 모르겠네.'],
  ['それ以外（いがい）の考（かんが）えは全部（ぜんぶ）おかしいよ。', '그 외의 생각은 전부 이상해.'],
  ['先（さき）のことは考（かんが）えなくていいよね。', '앞으로의 일은 생각하지 않아도 되겠지.'],
  ['何（なに）もわからないから、この話（はなし）はやめよう。', '아무것도 모르겠으니 이 이야기는 그만하자.'],
  ['ほかの業務（ぎょうむ）への影響（えいきょう）を確認（かくにん）したうえで、お返事（へんじ）してもよろしいでしょうか。', '다른 업무에 미치는 영향을 확인한 뒤 답변드려도 괜찮을까요?'],
  ['確認（かくにん）しましたので、すぐに対応（たいおう）できます。', '확인했으므로 바로 대응할 수 있습니다.'],
  ['確認（かくにん）する必要（ひつよう）はありません。', '확인할 필요는 없습니다.'],
  ['どんな状況（じょうきょう）でも、必（かなら）ず引（ひ）き受（う）けます。', '어떤 상황에서든 반드시 맡겠습니다.'],
  ['まずは〜してみませんか', '우선 ~해 보면 어떨까요?'], ['〜見込（みこ）み', '~할 전망 · 예상'], ['見込（みこ）み', '전망 · 예상'], ['〜によっては', '~에 따라서는'],
  ['言（い）いたいことはわかるけど', '무슨 말을 하려는지는 알겠지만'], ['長（なが）い目（め）で見（み）ると', '장기적으로 보면'], ['どうなんだろうね', '어떨지 모르겠네 / 어떨까'], ['〜んだろうね', '~일까 / ~일 것 같네'],
  ['確認（かくにん）したうえで', '확인한 뒤에, 그 결과를 바탕으로'], ['〜してもよろしいでしょうか', '~해도 괜찮을까요?'], ['〜てもよろしいでしょうか', '~해도 괜찮을까요?'],
  ['学（がく）', '배움 · 학문'], ['言葉（ことば）', '말 · 언어'], ['続（ぞく）', '이어짐 · 계속'], ['字（じ）', '글자'],
].map(([jp,ko]) => ({ jp, ko, key: normalizeJapanese(jp) }));

const passage = '来月（らいげつ）から、会議（かいぎ）の前（まえ）に資料（しりょう）を共有（きょうゆう）することになった。会議中（かいぎちゅう）は説明（せつめい）を短（みじか）くし、意見（いけん）を出（だ）し合（あ）う時間（じかん）を増（ふ）やすためだ。ただし、急（いそ）ぎの相談（そうだん）については、資料（しりょう）がそろうのを待（ま）つ必要（ひつよう）はない。';
lexicon.push({ jp: passage, key: normalizeJapanese(passage), ko: '다음 달부터 회의 전에 자료를 공유하기로 했다. 회의 중 설명을 짧게 하고 의견을 나눌 시간을 늘리기 위해서다. 다만 급한 상담은 자료가 모두 준비될 때까지 기다릴 필요가 없다.' });
for (const [jp,ko] of curriculumPhrases) lexicon.push({jp,ko,key:normalizeJapanese(jp)});
for (const [jp,ko] of sequencePhrases) lexicon.push({jp,ko,key:normalizeJapanese(jp)});
for (const [jp,ko] of essentialPhrases) lexicon.push({jp,ko,key:normalizeJapanese(jp)});
const keys = [...lexicon].sort((a,b) => b.key.length-a.key.length);
const exactPhrases=new Map(),keysByFirst=new Map();
for(const entry of lexicon)if(!exactPhrases.has(entry.jp))exactPhrases.set(entry.jp,entry);
for(const entry of keys){if(!entry.key)continue;const first=entry.key[0];if(!keysByFirst.has(first))keysByFirst.set(first,[]);keysByFirst.get(first).push(entry);}
export function learningTokens(text) {
  // One character can have different readings in different words (見: み / けん).
  const exact=exactPhrases.get(text);
  if(exact)return [exact];
  const value = normalizeJapanese(text);
  const tokens = [];
  let i=0, plain='';
  while(i<value.length) {
    const match=keysByFirst.get(value[i])?.find(entry=>value.startsWith(entry.key,i));
    if(match) { if(plain){tokens.push({text:plain});plain='';} tokens.push(match);i+=match.key.length; }
    else plain+=value[i++];
  }
  if(plain)tokens.push({text:plain});
  return tokens;
}
export const hasJapanese = text => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text);
