// SPDX-License-Identifier: Apache-2.0
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {replay} from './ledger.mjs';
import {cases} from './fixtures.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const cli=path.join(here,'node_modules','@knolo','cli','bin','knolo.mjs');
const rules={identity:'stockduplicate',sequence:'stocksequence',conservation:'stockconservation'};
const expectedPin={sha256:'17edc38faaea7a842312a8039f22170d625d84d0f1f64db45d45e581d5211a0a',stateRoot:'sha256-cb7bf8ca251e299999cdae519ca575928c9141bbd1d1b68d55a19c614ed52b54'};

// These object IDs were observed in the real, pinned query receipts.
// Require the actual note header and body, not merely any two results.
const expectedObjects={
 identity:['sha256-b553fb98b538525ba382222431041f3291c3d751cc2442ccb791ee3e9c29a27a','sha256-c08eb02d766605bc0a8aabfe49f0c1c73f1a820fd63fb80992b5886f05bd3a92'],
 sequence:['sha256-1a99d00ad9b2ec57b623bfc6a3e1a057ebf91e0d592e6272c2945616d01aee77','sha256-bce6ce1eec99b955cf02b62cce9a2113e312240f320398bdd8445b30e93227b3'],
 conservation:['sha256-184bda55894bfe5f49574b05626050cc78b922f83b584326168a7f32cd7e8fc9','sha256-cb5350e386d6a22b46160a0925342119602ee59ee96b973f2c0948637d9aabba']
};
export function hasExpectedRule(bundle,rule){
 if(!Object.hasOwn(rules,rule))return false;
 const terms=bundle?.receipt?.queryResult?.plan?.textQuery?.terms;
 const hits=bundle?.receipt?.authorization?.allowedHits;
 return Array.isArray(terms)&&terms.length===1&&terms[0]?.text===rules[rule]&&
  Array.isArray(hits)&&hits.length===2&&expectedObjects[rule].every(id=>hits.some(hit=>hit?.kind==='chunk'&&hit.objectId===id));
}

export function review(subject,proposed,evidenceDir=path.join(here,'evidence'),overrides={}){
 const citations={};
 for(const rule of Object.keys(rules)){
  try{
   const file=overrides[rule]||path.join(evidenceDir,rule+'.receipt.json');
   const bundle=JSON.parse(fs.readFileSync(file,'utf8'));
   const run=spawnSync(process.execPath,[cli,'receipt','verify',file,'--pack',path.join(evidenceDir,'skills.v5')],{encoding:'utf8',timeout:20000});
   if(run.status!==0)return {status:'evidence_rejected',rule,reason:'invalid_receipt'};
   const verified=JSON.parse(run.stdout);
   if(verified.ok!==true||verified.integrity!=='record-and-replay'||verified.decision!=='allow'||verified.byteSha256!==expectedPin.sha256||verified.stateRoot!==expectedPin.stateRoot)
     return {status:'evidence_rejected',rule,reason:'untrusted_pin_or_decision'};
   // A genuine receipt for a different rule is not evidence for this one.
   // Check the verifier-replayed query plan, not an untrusted filename or headline.
   if(!hasExpectedRule(bundle,rule))
     return {status:'evidence_rejected',rule,reason:'wrong_rule'};
   const citeRun=spawnSync(process.execPath,[cli,'receipt','cite',file,'--pack',path.join(evidenceDir,'skills.v5')],{encoding:'utf8',timeout:20000});
   if(citeRun.status!==0)return {status:'evidence_rejected',rule,reason:'citation_failed'};
   const citation=JSON.parse(citeRun.stdout);
   citations[rule]={receiptId:verified.receiptId,bundleSha256:citation.bundleSha256};
  } catch{return {status:'evidence_rejected',rule,reason:'unreadable_evidence'};}
 }
 const actual=replay(subject?.opening,subject?.watermark,subject?.events);
 const comparison=actual.status==='verified_calculation'?{status:actual.status,closing:actual.closing}:{status:actual.status,reason:actual.reason};
 const keys=Object.keys(comparison);
 const matches=proposed&&typeof proposed==='object'&&!Array.isArray(proposed)&&Object.keys(proposed).length===keys.length&&keys.every(k=>Object.hasOwn(proposed,k)&&proposed[k]===comparison[k]);
 return {status:matches?'accepted_claim':'rejected_claim',expected:comparison,citations};
}

if(typeof process.argv[1]==='string'&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const name=process.argv[2]||'replay';
 if(!Object.hasOwn(cases,name))throw Error('Unknown fixture');
 const claim=JSON.parse(process.argv[3]||'{"status":"verified_calculation","closing":15}');
 const wrong=process.argv[4]?{identity:process.argv[4]}:{};
 const result=review(cases[name],claim,undefined,wrong);
 console.log(JSON.stringify(result,null,2));process.exitCode=result.status==='accepted_claim'?0:2;
}
