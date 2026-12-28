// SPDX-License-Identifier: Apache-2.0
export function replay(opening, watermark, events) {
  const fail=(reason,details={})=>({status:'abstain',reason,...details});
  if (!Number.isSafeInteger(opening)||opening<0||!Number.isSafeInteger(watermark)||watermark<0||watermark>10000||!Array.isArray(events)) return fail('invalid_header');
  const ids=new Map(), seqs=new Map();
  for(const event of events) {
    if (!event||typeof event.id!=='string'||!event.id.trim()||!Number.isSafeInteger(event.seq)||event.seq<1||event.seq>watermark||!['RECEIPT','SHIP'].includes(event.op)||!Number.isSafeInteger(event.qty)||event.qty<=0) return fail('invalid_event');
    const {id,seq,op,qty}=event;
    const old=ids.get(id);
    if(old) {
      if(old.seq!==seq||old.op!==op||old.qty!==qty) return fail('conflicting_id',{id});
      continue;
    }
    if(seqs.has(seq)) return fail('competing_sequence',{seq});
    const normalized={id,seq,op,qty};
    ids.set(id,normalized);seqs.set(seq,normalized);
  }
  const missing=[];
  for(let seq=1;seq<=watermark;seq++) if(!seqs.has(seq)) missing.push(seq);
  if(missing.length) return fail('missing_sequence',{missing});
  let balance=opening;
  const history=[];
  for(let seq=1;seq<=watermark;seq++){
    const {op,qty,id}=seqs.get(seq);
    balance+=op==='RECEIPT'?qty:-qty;
    if(!Number.isSafeInteger(balance)) return fail('overflow',{seq});
    if(balance<0) return fail('negative_prefix',{seq});
    history.push({seq,id,balance});
  }
  return {status:'verified_calculation',closing:balance,duplicates:events.length-ids.size,history};
}
