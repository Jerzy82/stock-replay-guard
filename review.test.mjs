// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';import assert from 'node:assert/strict';
import {review,hasExpectedRule} from './review.mjs';import {cases,expected} from './fixtures.mjs';
import path from 'node:path';import fs from 'node:fs';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
test('genuine citations support replay only after independently checking arithmetic',()=>{
 const accepted=review(cases.replay,expected.replay); assert.equal(accepted.status,'accepted_claim');assert.equal(Object.keys(accepted.citations).length,3);
 const rejected=review(cases.replay,{status:'verified_calculation',closing:15});assert.equal(rejected.status,'rejected_claim');assert.deepEqual(rejected.citations,accepted.citations);
});
test('valid receipt about another rule is insufficient',()=>{
 const rejected=review(cases.replay,expected.replay,undefined,{identity:path.join(here,'evidence','sequence.receipt.json')});
 assert.deepEqual(rejected,{status:'evidence_rejected',rule:'identity',reason:'wrong_rule'});
});
test('missing messages require abstention even with valid cited rules',()=>{
 assert.equal(review(cases.gap,expected.gap).status,'accepted_claim');
 assert.equal(review(cases.gap,{status:'verified_calculation',closing:12}).status,'rejected_claim');
});

test('authorization validation fails closed for missing, malformed, one or substituted hits',()=>{
 const original=JSON.parse(fs.readFileSync(path.join(here,'evidence','identity.receipt.json'),'utf8'));
 assert.equal(hasExpectedRule(original,'identity'),true);
 const variants=[
   b=>delete b.receipt.authorization,
   b=>delete b.receipt.authorization.allowedHits,
   b=>b.receipt.authorization.allowedHits={length:2},
   b=>b.receipt.authorization.allowedHits=b.receipt.authorization.allowedHits.slice(0,1),
   b=>b.receipt.authorization.allowedHits=[...b.receipt.authorization.allowedHits.slice(0,1),{kind:'chunk',objectId:'sha256:fake'}],
   b=>b.receipt.authorization.allowedHits=[b.receipt.authorization.allowedHits[0],b.receipt.authorization.allowedHits[0]],
   b=>b.receipt.queryResult.plan.textQuery.terms=null
 ];
 for(const mutate of variants){const b=structuredClone(original);mutate(b);assert.equal(hasExpectedRule(b,'identity'),false);}
});
test('library import is safe even without argv[1]',()=>{
 const res=spawnSync(process.execPath,['--input-type=module','-e','await import("./review.mjs")'],{cwd:here,encoding:'utf8'});
 assert.equal(res.status,0,res.stderr);
});
