import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {setTimeout as sleep} from 'node:timers/promises';import {spawnSync} from 'node:child_process';
const base='http://127.0.0.1:'+(process.env.HOST_PORT||3006);const auth='Bearer '+process.env.ADMIN_TOKEN;
async function api(path,method='GET',body,key,token=auth){const r=await fetch(base+'/api'+path,{method,headers:{authorization:token,'content-type':'application/json',...(key?{'idempotency-key':key}:{})},...(body?{body:JSON.stringify(body)}:{})});const data=await r.json();assert.ok(r.ok,JSON.stringify(data));return data;}
for(let i=0;i<60;i++){try{if((await fetch(base+'/health')).ok)break;}catch{}await sleep(1000);}
const order=await api('/orders','POST',{items:[{id:'p1',qty:2},{id:'p2',qty:1}]},randomUUID());await api('/orders/'+order.id+'/simulate','POST',{kind:'approved'});await api('/orders/'+order.id+'/refunds','POST',{amountCents:319},randomUUID());
const observed=await api('/orders/'+order.id);assert.equal(observed.state,'partially_refunded');assert.equal(observed.refunded,319);assert.ok((await api('/reconciliation')).ok);
const report=await api('/seller/report','GET',undefined,undefined,'Bearer '+process.env.SELLER_B_TOKEN);assert.ok(report.reports.every(r=>r.seller_id==='seller-b'));
const restart=spawnSync('docker',['compose','restart','api','db'],{stdio:'inherit'});assert.equal(restart.status,0);
let persisted;for(let i=0;i<60;i++){try{persisted=await api('/orders/'+order.id);break;}catch{await sleep(1000);}}
assert.equal(persisted?.refunded,319);console.log('Live HTTP split, partial refund, seller projection and restart persistence passed');
