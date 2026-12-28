// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync,mkdirSync,readFileSync,writeFileSync,copyFileSync,existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
const area=mkdtempSync(path.join(tmpdir(),'stock-guard-'));
const output=path.resolve(process.argv[2]||path.join(area,'proof'));
mkdirSync(output,{recursive:true});
const bin=(pkg,name)=>path.join(here,'node_modules','@knolo',pkg,'bin',name+'.mjs');
const box=bin('box','knolo-box'), cli=bin('cli','knolo'), mcp=bin('mcp','knolo-mcp');
function exec(command,args,env=process.env,shouldFail=false){
 const res=spawnSync(process.execPath,[command,...args],{cwd:here,env,encoding:'utf8',timeout:60000});
 if(shouldFail){assert.notEqual(res.status,0);assert.equal(res.signal,null);return res.stderr+res.stdout;}
 assert.equal(res.status,0,res.stderr||res.stdout||String(res.error));return res.stdout;
}
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
function build(label){
 const home=path.join(area,label),managed=path.join(home,'managed'),out=path.join(home,'export');
 mkdirSync(managed,{recursive:true});mkdirSync(out);
 const env={...process.env,HOME:home,USERPROFILE:home};
 const config=path.join(home,'box.json');
 exec(box,['init','--config',config,'--skills',path.join(here,'skills'),'--managed-skills',managed,'--agent','publisher','--force'],env);
 exec(box,['build','--config',config],env);
 const exported=JSON.parse(exec(box,['export','--config',config,'--out',out,'--license','Apache-2.0'],env));
 assert.equal(exported.ok,true);assert.equal(exported.images.length,1);assert.equal(exported.images[0].scope,'skills');
 const pin=exported.images[0], image=path.join(out,'skills.v5');
 assert.equal(hash(image),pin.sha256);
 return {pin,image,policy:path.join(home,'.knolo','box','policy.json')};
}
const a=build('a'), b=build('b');
assert.equal(a.pin.sha256,b.pin.sha256);assert.equal(a.pin.stateRoot,b.pin.stateRoot);
for(const [src,name] of [[a.image,'skills.v5'],[a.policy,'policy.json']])copyFileSync(src,path.join(output,name));
const {sha256,stateRoot,bytes,chunks}=a.pin;
writeFileSync(path.join(output,'pin.json'),JSON.stringify({sha256,stateRoot,bytes,chunks,license:'Apache-2.0'},null,2)+'\n');
const config=path.join(area,'mount.json'), audit=path.join(area,'audit');
mkdirSync(audit);
writeFileSync(config,JSON.stringify({agentId:'stock-guard-reader',auditDir:audit,mounts:[{id:'skills',path:path.join(output,'skills.v5'),sha256,stateRoot,policyPath:path.join(output,'policy.json'),agents:['stock-guard-reader'],principal:'box:reader'}]}));
const child=spawn(process.execPath,[mcp,'--config',config],{stdio:['pipe','pipe','pipe']});
const rl=createInterface({input:child.stdout});const pending=new Map();let serial=0,stderr='';
child.stderr.on('data',chunk=>stderr+=chunk);
child.on('exit',()=>{for(const p of pending.values())p.reject(new Error('MCP stopped: '+stderr));});
rl.on('line',line=>{let o;try{o=JSON.parse(line);}catch{return;}const p=pending.get(o.id);if(p){pending.delete(o.id);clearTimeout(p.timer);o.error?p.reject(new Error(JSON.stringify(o.error))):p.resolve(o.result);}});
function request(method,params={}){
 return new Promise((resolve,reject)=>{const id=++serial,timer=setTimeout(()=>{pending.delete(id);reject(new Error('Timeout '+method+' '+stderr));},15000);pending.set(id,{resolve,reject,timer});child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');});
}
const summarize=[];
try{
 await request('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'stock-guard-proof',version:'1.0'}});
 child.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n');
 for(const [label,query] of [['identity','stockduplicate'],['sequence','stocksequence'],['conservation','stockconservation']]){
   const reply=await request('tools/call',{name:'knolo_search',arguments:{query,limit:3}});
   assert.equal(reply.isError??false,false);
   const payload=reply.structuredContent||JSON.parse(reply.content.find(x=>x.type==='text').text);
   assert.ok(payload.hits?.length>0,JSON.stringify(payload));
   const id=payload.receipts?.[0]?.receiptId||payload.hits[0]?.receiptId;
   assert.match(id,/^qr_/);
   // All retrieved results remain visible for manual inspection.
   writeFileSync(path.join(output,label+'.search.json'),JSON.stringify(payload,null,2)+'\n');
   const receipt=path.join(output,label+'.receipt.json'), citation=path.join(output,label+'.cite.json');
   exec(cli,['receipt','export',id,'--config',config,'--redact','--out',receipt]);
   const verified=JSON.parse(exec(cli,['receipt','verify',receipt,'--pack',path.join(output,'skills.v5')]));
   assert.equal(verified.ok,true);assert.equal(verified.redactedCaller,true);assert.equal(verified.byteSha256,sha256);
   assert.equal(verified.integrity,'record-and-replay');
   writeFileSync(path.join(output,label+'.verify.json'),JSON.stringify(verified,null,2)+'\n');
   exec(cli,['receipt','cite',receipt,'--pack',path.join(output,'skills.v5'),'--out',citation]);
   const cited=JSON.parse(readFileSync(citation));assert.equal(cited.version,'knolo-verified-answer-v1');
   summarize.push({label,receiptId:id,integrity:verified.integrity,bundleSha256:cited.bundleSha256});
 }
 const changed=Buffer.from(readFileSync(path.join(output,'skills.v5')));changed[changed.length-1]^=1;
 const bad=path.join(area,'changed.v5');writeFileSync(bad,changed);
 const reject=exec(cli,['receipt','verify',path.join(output,'identity.receipt.json'),'--pack',bad],process.env,true);
 assert.match(reject,/digest mismatch/i);
 writeFileSync(path.join(output,'tamper-rejection.txt'),reject);
 writeFileSync(path.join(output,'summary.json'),JSON.stringify({rebuildIdentical:true,sha256,stateRoot,queries:summarize,tamperRejected:true},null,2)+'\n');
 console.log(JSON.stringify({output,sha256,stateRoot,queries:summarize,tamperRejected:true},null,2));
} finally {rl.close();child.kill();}
