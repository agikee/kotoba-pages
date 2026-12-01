import {catalogStages,catalogTagLabels,catalogLearningMetadata,compareCatalogLearning} from './catalog-order.mjs?v=reading-kana-1';
export {catalogStages,catalogTagLabels} from './catalog-order.mjs?v=reading-kana-1';
import {courseSets} from './sequence.mjs?v=reading-kana-1';
import {normalizeJapanese,japaneseReading,learningTokens} from './language.mjs?v=reading-kana-1';
import {essentialWords,essentialGrammar} from './catalog-additions.mjs?v=reading-kana-1';

export const CATALOG_PAGE_SIZE=24;
export const catalogLevels=['읽기 기반','N3 연결','N2 확장','N1 심화'];
const normalizeSearch=text=>normalizeJapanese(String(text)).normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/gu,c=>String.fromCharCode(c.charCodeAt(0)-0x60)).replace(/[\s〜～~·・]/gu,'');
const unique=new Map();
for(const set of courseSets.filter(s=>s.kind==='learn')){
 for(const type of ['words','grammar']){
  const items=type==='words'?set.words:set.grammarPoints||[set.grammar];
  items.forEach((content,index)=>{
   const term=content.term||content.pattern,title=normalizeJapanese(term),reading=japaneseReading(term);
   const key=type+':'+title+':'+reading;
   const source={setId:set.id,number:set.number,title:set.title,index};
   if(unique.has(key)){unique.get(key).sources.push(source);return;}
   const meaning=content.meaning||learningTokens(term).filter(t=>t.jp).map(t=>t.ko).join(' · ');
   unique.set(key,{id:`${set.id}-${type}-${index}`,type,title,reading,meaning,term,content,phase:set.phase,level:set.level,sources:[source],search:normalizeSearch(title+' '+reading+' '+meaning)});
  });
 }
}
const additions=[...essentialWords.map(x=>({...x,type:'words'})),...essentialGrammar.map(x=>({...x,type:'grammar'}))].map(({id,phase,topic,type,...content})=>{
 const term=content.term||content.pattern,title=normalizeJapanese(term),reading=japaneseReading(term);
 return {id,type,title,reading,meaning:content.meaning,term,content,phase,level:catalogLevels[phase],topic,supplement:true,sources:[],search:normalizeSearch(title+' '+reading+' '+content.meaning)};
});
// Sort content independently of its source lesson, while preserving saved item IDs.
export const catalogEntries=[...unique.values(),...additions].map(item=>{
 const meta=catalogLearningMetadata(item),phase=Math.floor(meta.stage/2);
 return {...item,...meta,phase,level:catalogLevels[phase],difficulty:catalogStages[meta.stage],search:normalizeSearch(item.title+' '+item.reading+' '+item.meaning+' '+meta.tags.map(tag=>catalogTagLabels[tag]).join(' '))};
}).sort(compareCatalogLearning);
export const catalogTagsFor=type=>Object.entries(catalogTagLabels).filter(([tag])=>catalogEntries.some(item=>(type==='bookmarks'||item.type===type)&&item.tags.includes(tag)));
const entriesById=new Map(catalogEntries.map(item=>[item.id,item]));
export const getCatalogEntry=id=>entriesById.get(id);
export const catalogCounts=Object.fromEntries(['words','grammar'].map(type=>[type,catalogEntries.filter(x=>x.type===type).length]));
export function freshCatalog(){return {known:{},bookmarks:{},type:'words',phase:'all',tag:'all',status:'all',query:'',page:0,lastItem:null};}
export function sanitizeCatalog(raw){
 const result=freshCatalog();
 if(!raw||typeof raw!=='object')return result;
 result.type=['grammar','bookmarks'].includes(raw.type)?raw.type:'words';
 if(['0','1','2','3'].includes(raw.phase))result.phase=raw.phase;
 if(catalogTagsFor(result.type).some(([tag])=>tag===raw.tag))result.tag=raw.tag;
 if(['new','known'].includes(raw.status))result.status=raw.status;
 if(typeof raw.query==='string')result.query=raw.query.slice(0,120);
 if(Number.isInteger(raw.page)&&raw.page>=0)result.page=raw.page;
 if(entriesById.has(raw.lastItem))result.lastItem=raw.lastItem;
 for(const item of catalogEntries){
  if(raw.known?.[item.id]===true)result.known[item.id]=true;
  if(raw.bookmarks?.[item.id]===true)result.bookmarks[item.id]=true;
 }
 result.page=catalogPage(result).page;
 return result;
}
export function filterCatalog(catalog,{ignoreStatus=false}={}){
 const terms=String(catalog.query||'').trim().split(/\s+/u).map(normalizeSearch).filter(Boolean);
 return catalogEntries.filter(item=>(catalog.type==='bookmarks'?!!catalog.bookmarks?.[item.id]:item.type===catalog.type)&&(catalog.phase==='all'||String(item.phase)===catalog.phase)&&(!catalog.tag||catalog.tag==='all'||item.tags.includes(catalog.tag))&&(ignoreStatus||catalog.status==='all'||(catalog.status==='known'?!!catalog.known[item.id]:!catalog.known[item.id]))&&terms.every(term=>item.search.includes(term)));
}
export function catalogPage(catalog){
 const matches=filterCatalog(catalog),pages=Math.max(1,Math.ceil(matches.length/CATALOG_PAGE_SIZE));
 const page=Math.max(0,Math.min(pages-1,Number.isInteger(catalog.page)?catalog.page:0));
 return {matches,total:matches.length,pages,page,items:matches.slice(page*CATALOG_PAGE_SIZE,(page+1)*CATALOG_PAGE_SIZE)};
}
export function toggleCatalogKnown(catalog,id){
 if(!entriesById.has(id))return false;
 if(catalog.known[id])delete catalog.known[id];else catalog.known[id]=true;
 return true;
}
export function toggleCatalogBookmark(catalog,id){
 if(!entriesById.has(id))return false;
 catalog.bookmarks ||= {};
 if(catalog.bookmarks[id])delete catalog.bookmarks[id];else catalog.bookmarks[id]=true;
 return true;
}
export function resumeCatalogReading(catalog,id){
 const item=getCatalogEntry(id);if(!item)return [];
 catalog.type=item.type;catalog.phase='all';catalog.tag='all';catalog.status='all';catalog.query='';
 const trail=filterCatalog(catalog).map(x=>x.id);
 catalog.page=Math.floor(trail.indexOf(id)/CATALOG_PAGE_SIZE);catalog.lastItem=id;
 return trail;
}
