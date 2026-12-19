import {test} from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {connect} from '../src/db.js';import {MockProvider} from '../src/provider.js';import {Repository,Conflict} from '../src/repository.js';
test('transactional split, replay, state transitions, refunds, reconciliation and seller isolation',async()=>{
 const pool=connect(),repo=new Repository(pool,new MockProvider('test'.repeat(8))),key=randomUUID();
 try{
 const items=[{id:'p1',qty:2},{id:'p2',qty:1}];
 const choices=await Promise.all([repo.checkout(items,key),repo.checkout(items,key)]);assert.equal(choices[0].id,choices[1].id);assert.equal(choices.filter(c=>c.replay).length,1);
 await assert.rejects(repo.checkout([{id:'p1',qty:1}],key),Conflict);
 const o=await repo.order(choices[0].id);assert.equal(o.gross,17170);assert.equal(o.lines.length,2);
 const e={id:randomUUID(),reference:o.provider_reference,kind:'approved'};
 const results=await Promise.all([repo.event(e),repo.event(e)]);assert.deepEqual(results.map(r=>r.status).sort(),['applied','replay']);
 await assert.rejects(repo.event({...e,kind:'failed'}),Conflict);
 assert.equal((await repo.event({...e,id:randomUUID(),kind:'pending'})).status,'ignored');
 const refKey=randomUUID();const concurrent=await Promise.all([repo.refund(o.id,113,refKey),repo.refund(o.id,113,refKey)]);assert.equal(concurrent[0].id,concurrent[1].id);assert.equal(concurrent.filter(r=>r.replay).length,1);await assert.rejects(repo.refund(o.id,114,refKey),Conflict);
 const partial=await repo.order(o.id);assert.equal(partial.refunded,113);assert.equal(partial.state,'partially_refunded');
 await assert.rejects(repo.refund(o.id,o.gross,randomUUID()),Conflict);
 assert.ok((await repo.dashboard()).reconciliation.ok);assert.ok((await repo.report('seller-a')).every(r=>r.seller_id==='seller-a'));
 await repo.refund(o.id,o.gross-113,randomUUID());const end=await repo.order(o.id);assert.equal(end.state,'refunded');for(const line of end.lines){assert.equal(line.refunded_commission,line.commission);assert.equal(line.refunded_net,line.seller_net);}
 const pending=await repo.checkout([{id:'p2',qty:1}],randomUUID());await repo.cancel(pending.id);assert.equal((await repo.order(pending.id)).state,'cancelled');assert.ok((await repo.dashboard()).reconciliation.ok);
 }finally{await pool.end();}
});
