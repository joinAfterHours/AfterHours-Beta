import {styleSnapshot} from './profile-studio-storage.js';

export function createStudioState(initial, storage, onChange = () => {}, onError = () => {}) {
 let current = styleSnapshot(initial), past = [], future = [], timer, pending = Promise.resolve(), closed = false, lastGroup = '', lastChange = 0;
 const copy = v => JSON.parse(JSON.stringify(v));
 const notify = () => onChange(copy(current), {canUndo:past.length>0,canRedo:future.length>0});
 const enqueue = task => {
   const next = pending.catch(()=>{}).then(task);
   pending = next;
   next.catch(onError);
   return next;
 };
 function schedule() {
   clearTimeout(timer);
   timer = setTimeout(() => { const snapshot = copy(current); enqueue(()=>storage.saveDraft(snapshot)); }, 650);
 }
 function changed() { schedule(); notify(); }
 function assertOpen() { if(closed) throw new Error('Studio session is closed'); }
 return {
   get settings() { return copy(current); },
   replace(next, group = '') {
     assertOpen();
     next = styleSnapshot(next);
     if(JSON.stringify(next)===JSON.stringify(current)) return;
     const now=Date.now();if(!group||group!==lastGroup||now-lastChange>800){past.push(current);if(past.length>80)past.shift()}lastGroup=group;lastChange=now;
     current=next; future=[]; changed();
   },
   get canUndo(){return past.length>0}, get canRedo(){return future.length>0},
   undo() { assertOpen();lastGroup=''; if(past.length){future.push(current);current=past.pop();changed();} },
   redo() { assertOpen();lastGroup=''; if(future.length){past.push(current);current=future.pop();changed();} },
   async flush() { assertOpen();clearTimeout(timer);const snapshot=copy(current);return enqueue(()=>storage.saveDraft(snapshot)); },
   async close({discard=false}={}) {
     assertOpen();closed=true;clearTimeout(timer);
     const snapshot=copy(current);
     try { await enqueue(()=>discard?storage.discardDraft():storage.saveDraft(snapshot)); }
     catch(e){closed=false;throw e;}
   }
 };
}
