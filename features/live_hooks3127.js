// 3.127 (post-3.126-AA AA3/AA15/AA29/AA32): one hook object the player page calls, so player_table.js gains three short
// lines instead of one per feature.  player_table.js calls render(state, post) after every applied state (both the PF1
// table and the D&D 3.5 player map), ephemeral(frame) for each pointer frame from the live gateway, and clear() when
// admission is lost.  ``post(path, data)`` POSTs to /player/api/live3127/<path> with this device's token.
const listeners={render:new Set(),ephemeral:new Set(),clear:new Set()};
let last=null,lastPost=null;
const call=(kind,...args)=>{for(const fn of listeners[kind]){try{fn(...args);}catch(error){console.warn('live3127 '+kind,error);}}};
export function on(kind,fn){listeners[kind].add(fn);if(kind==='render'&&last)try{fn(last,lastPost);}catch{/* late subscriber */}return ()=>listeners[kind].delete(fn);}
export function current(){return last;}
export function post(path,data){if(!lastPost)throw Error('Join the table first.');return lastPost(path,data);}
window.EncounterStudioLive3127=Object.freeze({
 render(state,postFn){last=state;lastPost=postFn;call('render',state,postFn);},
 ephemeral(frame){if(frame&&typeof frame==='object')call('ephemeral',frame);},
 clear(){last=null;lastPost=null;call('clear');}
});
