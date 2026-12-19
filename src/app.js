import express from 'express';
import {z,ZodError} from 'zod';
import {timingSafeEqual} from 'node:crypto';
import {Conflict,Missing} from './repository.js';
const id=z.string().regex(/^[\w-]{1,32}$/),name=z.string().trim().min(1).max(100),key=z.string().regex(/^[\w-]{1,100}$/);
const seller=z.object({id,name,bps:z.number().int().min(0).max(10000)}).strict();
const product=z.object({id,name,seller_id:id,price:z.number().int().min(1).max(10_000_000)}).strict();
const checkout=z.object({items:z.array(z.object({id,qty:z.number().int().min(1).max(100)}).strict()).min(1).max(20)}).strict().refine(x=>new Set(x.items.map(i=>i.id)).size===x.items.length);
const event=z.object({id:key,reference:z.string().regex(/^mock_[a-f0-9-]{36}$/),kind:z.enum(['pending','approved','failed'])}).strict();
const refund=z.object({amountCents:z.number().int().min(1).max(100_000_000)}).strict();
const simulate=z.object({kind:z.enum(['pending','approved','failed'])}).strict();
function eq(a,b){const x=Buffer.from(a||''),y=Buffer.from(b||'');return x.length===y.length&&x.length>0&&timingSafeEqual(x,y);}
export function makeApp(repo,provider,tokens){
 if(Object.values(tokens).some(t=>!t||t.length<32))throw new Error('Run setup to generate demo credentials');
 const app=express();app.disable('x-powered-by');app.use((_r,s,n)=>{s.set('Cache-Control','no-store');s.set('X-Content-Type-Options','nosniff');n();});
 app.post('/api/webhooks/mock',express.raw({type:'application/json',limit:'16kb'}),async(r,s)=>{if(!Buffer.isBuffer(r.body)||!provider.verify(r.body,r.get('x-signature')))return s.status(401).json({error:'invalid signature'});s.json(await repo.event(event.parse(JSON.parse(r.body.toString('utf8')))));});
 app.use(express.json({limit:'16kb'}));
 app.get('/health',(_r,s)=>s.json({ok:true,mode:'MOCK'}));
 app.use('/api',(r,s,n)=>{const t=r.get('authorization')?.replace(/^Bearer /,'');if(eq(t,tokens.admin))r.role='admin';else if(eq(t,tokens.sellerA))r.role='seller-a';else if(eq(t,tokens.sellerB))r.role='seller-b';else return s.status(401).json({error:'invalid demo token'});n();});
 app.get('/api/seller/report',async(r,s)=>{if(r.role==='admin')return s.status(403).json({error:'seller only'});s.json({mode:'MOCK',reports:await repo.report(r.role)});});
 app.use('/api',(r,s,n)=>{if(r.role!=='admin')return s.status(403).json({error:'admin only'});n();});
 app.get('/api/dashboard',async(_r,s)=>s.json(await repo.dashboard()));
 app.get('/api/sellers',async(_r,s)=>s.json((await repo.catalog()).sellers));
 app.get('/api/products',async(_r,s)=>s.json((await repo.catalog()).products));
 app.post('/api/sellers',async(r,s)=>s.status(201).json(await repo.seller(seller.parse(r.body))));
 app.post('/api/products',async(r,s)=>s.status(201).json(await repo.product(product.parse(r.body))));
 app.get('/api/orders',async(_r,s)=>s.json((await repo.dashboard()).orders));
 app.post('/api/orders',async(r,s)=>{const result=await repo.checkout(checkout.parse(r.body).items,key.parse(r.get('idempotency-key')));s.status(result.replay?200:201).json(result);});
 app.get('/api/orders/:id',async(r,s)=>s.json(await repo.order(r.params.id)));
 app.post('/api/orders/:id/simulate',async(r,s)=>{const o=await repo.order(r.params.id),e=provider.event(o.provider_reference,simulate.parse(r.body).kind);if(!provider.verify(e.body,e.signature))throw new Error('mock signature');s.json(await repo.event(event.parse(JSON.parse(e.body))));});
 app.post('/api/orders/:id/cancel',async(r,s)=>s.json(await repo.cancel(r.params.id)));
 app.post('/api/orders/:id/refunds',async(r,s)=>s.json(await repo.refund(r.params.id,refund.parse(r.body).amountCents,key.parse(r.get('idempotency-key')))));
 app.get('/api/ledger',async(_r,s)=>s.json((await repo.dashboard()).ledger));
 app.get('/api/reconciliation',async(_r,s)=>s.json((await repo.dashboard()).reconciliation));
 app.use(express.static('dist'));
 app.use((err,_r,s,_n)=>{if(err instanceof ZodError||err instanceof SyntaxError||err.message==='invalid integer amount')return s.status(400).json({error:'invalid input'});if(err instanceof Missing)return s.status(404).json({error:'record not found'});if(err instanceof Conflict||err.code==='ER_DUP_ENTRY')return s.status(409).json({error:'conflicting operation'});if(err.type==='entity.too.large')return s.status(413).json({error:'payload too large'});console.log(JSON.stringify({event:'request_failed',type:err.name}));s.status(503).json({error:'temporarily unavailable'});});
 return app;
}
