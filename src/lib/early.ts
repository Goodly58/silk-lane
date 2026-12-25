/**
 * On a slow phone the page can be seen seconds before its code has arrived. What a visitor chooses or types in between would be thrown away.
 * This small script runs in the head. It remembers those choices, and makes them again as soon as the part they belong to has started.
 */
export const EARLY_SCRIPT = `(()=>{
const kept=new Map(),own=(t)=>t.type==='checkbox'||t.type==='radio';
const keep=(e)=>{const t=e.target;if(t instanceof Element&&t.matches('input,select,textarea')&&t.closest('astro-island[ssr]'))kept.set(t,own(t)?t.checked:t.value)};
addEventListener('input',keep,true);addEventListener('change',keep,true);
addEventListener('astro:hydrate',(e)=>{const part=e.target;setTimeout(()=>{for(const [t,v] of kept){
if(!part.contains(t))continue;
kept.delete(t);
if(own(t)){if(t.checked!==v)t.click();continue}
Object.getOwnPropertyDescriptor(Object.getPrototypeOf(t),'value').set.call(t,v);
for(const k of ['input','change'])t.dispatchEvent(new Event(k,{bubbles:true}))
}},60)},true)
})()`;
