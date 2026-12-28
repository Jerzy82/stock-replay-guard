// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';import assert from 'node:assert/strict';
import {replay} from './ledger.mjs';import {cases,expected} from './fixtures.mjs';
for(const [name,c] of Object.entries(cases))test(name,()=>{
  const actual=replay(c.opening,c.watermark,c.events);
  for(const [k,v] of Object.entries(expected[name]))assert.deepEqual(actual[k],v);
});
function* permutations(a){if(!a.length){yield [];return;}for(let i=0;i<a.length;i++)for(const tail of permutations(a.filter((_,j)=>j!==i)))yield [a[i],...tail];}
test('arbitrary arrival order and retransmission preserve every causal balance',()=>{
  let n=0;for(const arr of permutations(cases.replay.events)){
    const r=replay(0,3,arr);assert.equal(r.closing,5);assert.equal(r.duplicates,1);assert.deepEqual(r.history.map(x=>x.balance),[10,3,5]);n++;
  }assert.equal(n,24);
});
test('exhaustive independent prefix oracle, 2,592 ledgers',()=>{
 let count=0;
 for(let opening=0;opening<6;opening++)for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++)for(let c=-3;c<=3;c++){
  if(!a||!b||!c)continue;
  const deltas=[a,b,c];
  const events=deltas.map((d,i)=>({id:String(i),seq:i+1,op:d>0?'RECEIPT':'SHIP',qty:Math.abs(d)}));
  const prefix=deltas.map((_,i)=>opening+deltas.slice(0,i+1).reduce((s,v)=>s+v,0));
  for(const order of [events,[events[2],events[0],events[1]]]){
   const ret=replay(opening,3,order), negative=prefix.findIndex(v=>v<0);
   if(negative>=0){assert.equal(ret.reason,'negative_prefix');assert.equal(ret.seq,negative+1);}
   else {assert.equal(ret.closing,prefix[2]);assert.deepEqual(ret.history.map(x=>x.balance),prefix);}
   count++;
  }
 }assert.equal(count,2592);
});
test('no evidence of completeness beyond watermark',()=>{assert.equal(replay(0,1,cases.replay.events).reason,'invalid_event')});
test('fractional/unsafe quantities and overflow rejected',()=>{let e={id:'a',seq:1,op:'RECEIPT',qty:1};assert.equal(replay(1,1,[{...e,qty:1.5}]).reason,'invalid_event');assert.equal(replay(Number.MAX_SAFE_INTEGER,1,[e]).reason,'overflow')});
test('empty ledger is valid at watermark zero',()=>assert.equal(replay(4,0,[]).closing,4));
