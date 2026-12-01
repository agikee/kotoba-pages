// Editorial learning order, not an official JLPT vocabulary or grammar classification.
// IDs stay unchanged so a bookmark continues to identify the same learning item.
export const catalogStages=['기초 1','기초 2','N3 기본','N3 응용','N2 기본','N2 응용','N1 기본','N1 심화'];
export const catalogTagLabels={
 daily:'일상·생활',travel:'이동·여행',health:'건강·안전',people:'관계·소통',work:'업무·절차',learning:'학습·문화',
 change:'변화·과정',degree:'정도·비교',description:'상태·묘사',emotion:'감정·태도',reasoning:'생각·논리',society:'사회·경제',linking:'글의 연결',
 time:'시간·순서',state:'동작·상태',purpose:'의도·목적',duty:'가능·의무',condition:'조건·가정',
 judgement:'추측·판단',quotation:'인용·전달',honorific:'수수·높임',voice:'수동·사역',cause:'이유·결과',contrast:'대조·양보',scope:'범위·한정'
};

const grammarRules=new Map();
const grammarId=code=>{
 const [kind,number,index]=code.match(/^([lber])(\d+)(?:\.(\d))?$/).slice(1);
 return kind==='l'?`learn-${number.padStart(3,'0')}-grammar-${index}`:kind==='b'?`bridge-${number.padStart(2,'0')}-grammar-0`:`${kind==='e'?'essential':'reading'}-grammar-${number.padStart(3,'0')}`;
};
// Earlier forms support later ones: ability → change, passive + causative → causative-passive,
// basic conditions → concessions, everyday explanations → formal written constructions.
const grammarGroups=[
 [0,'state','l002.0 l004.0 l004.1 l013.0'],
 [0,'time','l008.0 l008.1 e01 l007.0'],
 [0,'purpose','l001.0 l001.1 b03 e12'],
 [0,'quotation','e02 e03'],
 [0,'judgement','e06'],
 [0,'duty','e05 e08 l006.1 e07 l005.1 l006.0 l005.0'],
 [0,'degree','l014.1 l014.0 l015.0 l016.0 l016.1 l015.1'],
 [1,'state','l002.1 l003.0 l003.1 l007.1 b02'],
 [1,'purpose','l013.1 b04'],
 [1,'time','b05 b06'],
 [1,'condition','l009.0 l009.1 l010.0 l010.1'],
 [1,'judgement','l011.0 l011.1 l012.1 l030.0'],
 [1,'quotation','e14 l012.0 e04'],
 [1,'cause','l024.0'],
 [1,'scope','l032.0'],
 [1,'honorific','e18 l017.1 l017.0'],
 [2,'state','e15 e16 l021.0 l021.1'],
 [2,'purpose','l019.0 l019.1 l026.0 e17'],
 [2,'voice','e09 e10 e11 l018.0'],
 [2,'honorific','e23 e24 l018.1'],
 [2,'quotation','e13 l025.0 l025.1'],
 [2,'judgement','l020.0 l020.1 l030.1'],
 [2,'cause','l023.0 l023.1'],
 [2,'contrast','l022.0 l022.1'],
 [2,'scope','l028.0 l028.1 l027.0 l027.1'],
 [2,'state','l026.1 r21'],
 [3,'degree','r35'],
 [3,'condition','r34 l032.1'],
 [3,'degree','l029.0 l039.1 l035.1 l036.0 l029.1 r36'],
 [3,'contrast','l039.0 l034.0 l034.1 l035.0 l024.1'],
 [3,'time','l031.0 l031.1 l036.1 l037.0'],
 [3,'judgement','l037.1 b01'],
 [3,'duty','l038.0 l038.1'],
 [3,'scope','l033.0 l033.1 l041.1'],
 [3,'purpose','l040.1 l041.0'],
 [3,'cause','l040.0'],
 [3,'condition','l042.0'],
 [3,'change','l042.1'],
 [3,'degree','l044.0'],
 [4,'judgement','r01 b09 r02 r04'],
 [4,'duty','e19 l066.0 r03 r05'],
 [4,'description','e20 e21 e22 r28'],
 [4,'state','r27 r26 r25'],
 [4,'time','r14 r09 r10 r11 r12 r13'],
 [4,'emotion','r07 r08 r06'],
 [4,'scope','l043.0 l043.1 l044.1 l052.0 l052.1 l053.0 l053.1 l056.1'],
 [4,'degree','l045.0 l045.1 b12'],
 [4,'change','l046.0 l046.1 l047.0 l047.1 b08'],
 [4,'purpose','r22 r23 r24 b13 l048.0 l048.1 l049.0 l049.1'],
 [4,'condition','b07 l051.0 l051.1'],
 [4,'contrast','b10 l062.0 l062.1 r29'],
 [5,'cause','l050.0 b11 l050.1 r19 l063.0 l063.1 l065.1 r31'],
 [5,'time','l054.0 l054.1 l056.0 l055.0 l059.1 l066.1'],
 [5,'condition','l055.1 l057.0 l057.1 l064.1 r33'],
 [5,'duty','l058.0 l058.1 b17 l059.0 b18 l065.0 l095.1'],
 [5,'scope','r15 b14 r16'],
 [5,'contrast','b16 r32 l060.1'],
 [5,'degree','l060.0 r20'],
 [5,'state','l061.0 l061.1'],
 [5,'judgement','r30 l064.0 b15'],
 [5,'emotion','r17 r18'],
 [6,'time','l067.1 l067.0'],
 [6,'time','r43 l071.0 l070.1 l070.0 l088.0 l088.1 l089.0 l089.1'],
 [6,'scope','l068.0 l069.1 l068.1 l069.0'],
 [6,'condition','l077.1 l079.1 r37 b19'],
 [6,'cause','l077.0 r45'],
 [6,'state','l080.0 l080.1 l086.0 l086.1 l087.0 l087.1'],
 [6,'description','l090.1 l090.0'],
 [6,'degree','r41 r46 l079.0 r47'],
 [6,'duty','l074.0 l074.1 l073.0 l073.1 l072.1'],
 [6,'contrast','l084.1 l084.0 r48'],
 [6,'emotion','r38 r39 r40 l081.0 r42'],
 [7,'purpose','l075.0'],
 [7,'duty','l075.1 l076.1 l078.0 l078.1 l093.0'],
 [7,'cause','l076.0 l081.1 b20'],
 [7,'condition','l071.1 l082.0 l082.1 l096.0 b24'],
 [7,'judgement','l094.1 l095.0'],
 [7,'contrast','b22 l096.1'],
 [7,'scope','r44 l085.1'],
 [7,'degree','l085.0 l091.0 l091.1 l092.0'],
 [7,'description','l083.0 l083.1'],
 [7,'emotion','l072.0 l092.1 l093.1 l094.0'],
 [7,'voice','b21 b23']
];
grammarGroups.forEach(([stage,tag,codes],group)=>codes.split(' ').forEach((code,index)=>{
 const id=grammarId(code);if(grammarRules.has(id))throw new Error('Duplicate grammar order: '+id);
 grammarRules.set(id,{stage,tags:[tag],order:group*100+index});
}));

const wordRules=new Map();
const wordGroups=[
 [0,'daily','002 007 008'],[0,'travel','001 003'],[0,'learning','004'],[0,'health','005 009'],
 [0,'description','011 014'],[0,'degree','015 016'],[0,'people','017'],
 [1,'daily','006 010'],[1,'work','018 b01 b05'],[1,'learning','012 013 b04'],
 [1,'travel','b03'],[1,'health','b02'],[1,'people','b06'],
 [2,'work','019 021 031 032 036 039'],[2,'travel','020 038'],[2,'people','024 027 028'],
 [2,'health','026'],[2,'emotion','022'],[2,'change','023'],[2,'description','034 035 037'],
 [3,'reasoning','025 030 033'],[3,'degree','029'],[3,'learning','040 041'],[3,'work','042'],
 [4,'description','045 056'],[4,'change','046 047 049'],[4,'work','048 050 052 054 055 061'],
 [4,'society','b07 b08 b11'],[4,'reasoning','044 b09 b12'],
 [5,'reasoning','043 053 057 062 064 b13 b15 b18'],[5,'work','051 058 065 066'],
 [5,'change','059 060'],[5,'emotion','063'],[5,'society','b10 b14 b16 b17'],
 [6,'change','067 068 096'],[6,'work','070 075 080 087 088'],[6,'people','077 081'],
 [6,'description','083 086 090'],[6,'degree','085'],[6,'emotion','082'],[6,'reasoning','074 b19'],
 [7,'society','069 071 078 079 084 b21'],[7,'reasoning','073 076 089 095 b20 b22 b24'],
 [7,'emotion','072 091 092 093 094 b23']
];
wordGroups.forEach(([stage,tag,codes],group)=>codes.split(' ').forEach((code,sourceIndex)=>{
 const id=code.startsWith('b')?`bridge-${code.slice(1)}`:`learn-${code}`;
 if(wordRules.has(id))throw new Error('Duplicate word order: '+id);
 wordRules.set(id,{stage,tags:[tag],order:group*100+sourceIndex*10});
}));

// Supplement topics join the matching topic cluster instead of preceding the entire band.
const supplementTopics={
 '결정과 변화':'change','시작과 지속':'change','마무리와 수량':'degree','남김과 복귀':'change','전달과 수리':'daily','선택과 확인':'reasoning','기억과 실수':'reasoning',
 '시간과 수량':'degree','정확한 묘사':'description','중요성과 충분함':'degree','논리의 연결':'linking','업무의 움직임':'work','의견과 논리':'reasoning','문제와 근거':'reasoning',
 '정도와 관점':'degree','명확한 설명':'description','동음어 구별':'work','정도와 빈도':'degree','행동과 판단':'reasoning','예상과 결정':'reasoning','판단과 관찰':'reasoning',
 '부족과 영향':'change','역할과 범위':'society','준비와 발생':'change','이해와 수용':'reasoning','유지와 변화':'change','정도와 평가':'degree',
 '예상과 실제':'reasoning','시간과 변화':'change','범위와 태도':'degree','성질과 가치':'description','확실성과 태도':'reasoning','정서와 관계':'emotion','상태와 지속':'description',
 '사회와 제도':'society','고용과 경제':'society','생산과 자원':'society','인구와 생활':'society','논증과 연구':'reasoning','사고와 인식':'reasoning',
 '사회와 통제':'society','대응과 방해':'work','판단과 변화':'reasoning','압력과 제약':'society','구조와 가능성':'reasoning'
};
const laterTopics=[
 new Set(['논리의 연결','선택과 확인','기억과 실수']),
 new Set(['의견과 논리','문제와 근거','정도와 관점','논리의 연결','동음어 구별']),
 new Set(['논증과 연구','사고와 인식','사회와 제도','고용과 경제','생산과 자원','인구와 생활','논리의 연결','역할과 범위','부족과 영향','정서와 관계']),
 new Set(['논증과 연구','사고와 인식','사회와 통제','압력과 제약','구조와 가능성','논리의 연결','판단과 변화','성질과 가치','확실성과 태도'])
];
// Familiar words sometimes occur in advanced readings. Place them with their prerequisites.
const earlierWords={
 '返事':1,'新人':2,'手本':3,'当日':2,'一般':2,'期間':2,'正確さ':3,'共通':3,'満足':3,'回答':3,'全体':3,
 '管理':3,'責任':3,'比較':3,'機会':3,'判断':3,'誤解':3,'返却':3,'下書き':3,'現実':3,'想像':3,'喜び':2,
 '初歩':2,'遠慮':3,'帰省':4,'残高':4,'持参':4,'閲覧':4,'基準':4,'調整':4,'柔軟':4,'本業':4,'副業':4,'近況':4,'散策':4,
 '構造':5,'監視':5,'自覚':5,'油断':5,'不慣れ':4,'身振り':4,'口調':4,'沈黙':5,'上限':5,'下限':5,'対照':5,'認識':5
};

const wordTags={
 '約束':'people','予定':'daily','都合':'daily','変更':'change','連絡':'people','確認':'reasoning','延期':'change',
 '勇気':'emotion','好み':'emotion','色':'description','形':'description','目標':'purpose','予想':'reasoning',
 '結果':'reasoning','希望':'emotion','再開':'change','必要':'degree','限界':'degree','納得':'reasoning',
 '初歩':'learning','帰省':'travel','持参':'daily','散策':'travel','自覚':'reasoning','認識':'reasoning',
 '柔軟':'description','喜び':'emotion','満足':'emotion','手本':'learning','現実':'reasoning','想像':'reasoning'
};

export function catalogLearningMetadata(item){
 if(item.type==='grammar'){
  const rule=grammarRules.get(item.id);if(!rule)throw new Error('Missing grammar order: '+item.id);
  return {...rule,tags:[...rule.tags]};
 }
 let rule;
 if(item.supplement){
  const tag=supplementTopics[item.topic];if(!tag)throw new Error('Missing word topic: '+item.topic);
  const stage=item.phase*2+Number(laterTopics[item.phase].has(item.topic));
  rule={stage,tags:[tag],order:Number(item.id.match(/\d+$/)[0])+200};
 }else{
  rule=wordRules.get(item.sources[0].setId);if(!rule)throw new Error('Missing word order: '+item.id);
  rule={...rule,tags:[...rule.tags],order:rule.order+item.sources[0].index};
 }
 return {...rule,stage:earlierWords[item.title]??rule.stage,tags:wordTags[item.title]?[wordTags[item.title]]:rule.tags};
}

export function compareCatalogLearning(a,b){
 return a.stage-b.stage || (a.type===b.type?0:a.type==='words'?-1:1) ||
  (a.type==='words'?Object.keys(catalogTagLabels).indexOf(a.tags[0])-Object.keys(catalogTagLabels).indexOf(b.tags[0]):0) ||
  a.order-b.order || a.id.localeCompare(b.id);
}
