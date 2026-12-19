import {randomUUID,createHash} from 'node:crypto';
import {split,allocateRefund,int} from './money.ts';
export class Conflict extends Error{}
export class Missing extends Error{}
export const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export class Repository{
 constructor(pool,provider){this.pool=pool;this.provider=provider;}
 async tx(fn){const c=await this.pool.getConnection();try{await c.beginTransaction();const v=await fn(c);await c.commit();return v;}catch(e){await c.rollback();throw e;}finally{c.release();}}
 async audit(c,action,reference){await c.execute('INSERT INTO audit(action,reference,created_at) VALUES(?,?,UTC_TIMESTAMP(3))',[action,reference]);}
 async catalog(){const [sellers]=await this.pool.query('SELECT * FROM sellers ORDER BY id');const [products]=await this.pool.query('SELECT * FROM products ORDER BY id');return {sellers,products};}
 async seller(s){return this.tx(async c=>{await c.execute('INSERT INTO sellers VALUES(?,?,?)',[s.id,s.name,s.bps]);await this.audit(c,'seller_created',s.id);return s;});}
 async product(p){return this.tx(async c=>{const [[s]]=await c.execute('SELECT id FROM sellers WHERE id=?',[p.seller_id]);if(!s)throw new Missing();await c.execute('INSERT INTO products VALUES(?,?,?,?)',[p.id,p.seller_id,p.name,p.price]);await this.audit(c,'product_created',p.id);return p;});}
 async checkout(items,idem){
  const ordered=[...items].sort((a,b)=>a.id.localeCompare(b.id));const digest=hash(ordered);
  return this.tx(async c=>{
   const id=randomUUID();
   // Lock idempotency key before reading any catalog records.
   const [insert]=await c.execute("INSERT IGNORE INTO orders(id,idem,hash,state,gross,created_at) VALUES(?,?,?,'pending',0,UTC_TIMESTAMP(3))",[id,idem,digest]);
   if(!insert.affectedRows){const [[o]]=await c.execute('SELECT * FROM orders WHERE idem=? FOR UPDATE',[idem]);if(o.hash!==digest)throw new Conflict('idempotency conflict');return {id:o.id,replay:true};}
   let total=0;
   for(const item of ordered){
    const [[p]]=await c.execute('SELECT p.*,s.bps FROM products p JOIN sellers s ON s.id=p.seller_id WHERE p.id=? FOR SHARE',[item.id]);if(!p)throw new Missing('product');
    const allocated=split(p.price,item.qty,p.bps);total=int(total+allocated.gross,1);
    await c.execute('INSERT INTO order_lines(order_id,seller_id,product_id,name,qty,unit_price,bps,gross,commission,seller_net) VALUES(?,?,?,?,?,?,?,?,?,?)',[id,p.seller_id,p.id,p.name,item.qty,p.price,p.bps,allocated.gross,allocated.commission,allocated.seller_net]);
   }
   const payment=randomUUID(),ref=this.provider.create(payment);
   await c.execute('UPDATE orders SET gross=? WHERE id=?',[total,id]);await c.execute("INSERT INTO payments VALUES(?,?,?,'pending',0)",[payment,id,ref.reference]);await this.audit(c,'checkout',id);
   return {id,replay:false};
  });
 }
 async order(id){const [[o]]=await this.pool.execute('SELECT o.id,o.state,o.gross,o.refunded,o.created_at,p.provider_reference FROM orders o JOIN payments p ON p.order_id=o.id WHERE o.id=?',[id]);if(!o)throw new Missing();const [lines]=await this.pool.execute('SELECT * FROM order_lines WHERE order_id=? ORDER BY id',[id]);return {...o,lines};}
 async mutate(id,fn){return this.tx(async c=>{const [[o]]=await c.execute('SELECT * FROM orders WHERE id=? FOR UPDATE',[id]);if(!o)throw new Missing();return fn(c,o);});}
 async ledger(c,line,order,kind,ref,delta=1){
  await c.execute('INSERT INTO ledger(order_id,seller_id,kind,gross_delta,commission_delta,seller_delta,reference,created_at) VALUES(?,?,?,?,?,?,?,UTC_TIMESTAMP(3))',[order,line.seller_id,kind,line.gross*delta,line.commission*delta,line.seller_net*delta,ref]);
 }
 async event(e){
  const [[p]]=await this.pool.execute('SELECT id,order_id FROM payments WHERE provider_reference=?',[e.reference]);if(!p)throw new Missing();
  return this.mutate(p.order_id,async(c,o)=>{
   const digest=hash(e);const [i]=await c.execute('INSERT IGNORE INTO events VALUES(?,?,?,?,UTC_TIMESTAMP(3))',[e.id,digest,p.id,e.kind]);
   if(!i.affectedRows){const [[old]]=await c.execute('SELECT hash FROM events WHERE id=? FOR UPDATE',[e.id]);if(old.hash!==digest)throw new Conflict('event conflict');return {status:'replay'};}
   if(o.state!=='pending'||e.kind==='pending'){await this.audit(c,'event_ignored',e.id);return {status:'ignored'};}
   await c.execute('UPDATE orders SET state=? WHERE id=?',[e.kind,o.id]);await c.execute('UPDATE payments SET state=?,captured=? WHERE id=?',[e.kind,e.kind==='approved'?o.gross:0,p.id]);
   if(e.kind==='approved'){const [lines]=await c.execute('SELECT * FROM order_lines WHERE order_id=?',[o.id]);for(const l of lines)await this.ledger(c,l,o.id,'capture',e.id);}
   await this.audit(c,'payment_'+e.kind,e.id);return {status:'applied'};
  });
 }
 async cancel(id){return this.mutate(id,async(c,o)=>{if(o.state==='cancelled')return {state:'cancelled'};if(o.state!=='pending')throw new Conflict('not pending');await c.execute("UPDATE orders SET state='cancelled' WHERE id=?",[id]);await c.execute("UPDATE payments SET state='cancelled' WHERE order_id=?",[id]);await this.audit(c,'cancel',id);return {state:'cancelled'};});}
 async refund(id,amount,idem){return this.mutate(id,async(c,o)=>{
  const digest=hash(amount);const [[old]]=await c.execute('SELECT * FROM refunds WHERE order_id=? AND idem=?',[id,idem]);if(old){if(old.hash!==digest)throw new Conflict('refund conflict');return {id:old.id,replay:true};}
  if(!['approved','partially_refunded'].includes(o.state)||amount>o.gross-o.refunded)throw new Conflict('refund unavailable');
  const [lines]=await c.execute('SELECT * FROM order_lines WHERE order_id=? ORDER BY id',[id]);
  const allocation=allocateRefund(lines,amount);const refundId=randomUUID();await c.execute('INSERT INTO refunds VALUES(?,?,?,?,?)',[refundId,id,idem,digest,amount]);
  for(const a of allocation){await c.execute('UPDATE order_lines SET refunded=refunded+?,refunded_commission=refunded_commission+?,refunded_net=refunded_net+? WHERE id=?',[a.gross,a.commission,a.seller_net,a.id]);await this.ledger(c,a,id,'refund',refundId,-1);}
  const refunded=o.refunded+amount,state=refunded===o.gross?'refunded':'partially_refunded';
  await c.execute('UPDATE orders SET refunded=?,state=? WHERE id=?',[refunded,state,id]);await c.execute('UPDATE payments SET state=? WHERE order_id=?',[state,id]);await this.audit(c,'refund',refundId);return {id:refundId,replay:false,state};
 });}
 async report(sellerId){
  const sql='SELECT seller_id,SUM(gross_delta) gross,SUM(commission_delta) commission,SUM(seller_delta) seller_net FROM ledger'+(sellerId?' WHERE seller_id=?':'')+' GROUP BY seller_id ORDER BY seller_id';
  const [r]=await this.pool.execute(sql,sellerId?[sellerId]:[]);return r.map(x=>({...x,gross:Number(x.gross),commission:Number(x.commission),seller_net:Number(x.seller_net)}));
 }
 async dashboard(){
  const catalog=await this.catalog();const [orders]=await this.pool.query('SELECT id,state,gross,refunded,created_at FROM orders ORDER BY created_at DESC LIMIT 100');const [ledger]=await this.pool.query('SELECT * FROM ledger ORDER BY id DESC LIMIT 100');const [audit]=await this.pool.query('SELECT * FROM audit ORDER BY id DESC LIMIT 50');
  // Compare independent aggregate per order in one statement.
  const [diff]=await this.pool.query('SELECT o.id FROM orders o JOIN payments p ON o.id=p.order_id LEFT JOIN (SELECT order_id,SUM(gross_delta) gross,SUM(commission_delta+seller_delta) parts FROM ledger GROUP BY order_id) l ON l.order_id=o.id WHERE p.captured-o.refunded<>COALESCE(l.gross,0) OR COALESCE(l.gross,0)<>COALESCE(l.parts,0)');
  return {...catalog,orders,ledger,audit,reports:await this.report(),reconciliation:{ok:diff.length===0,mismatches:diff.map(x=>x.id)},mode:'MOCK'};
 }
}
