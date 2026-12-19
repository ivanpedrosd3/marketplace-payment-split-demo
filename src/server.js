import {connect} from './db.js';import {Repository} from './repository.js';import {MockProvider} from './provider.js';import {makeApp} from './app.js';
const pool=connect(),provider=new MockProvider(process.env.PROVIDER_SECRET),repo=new Repository(pool,provider);
const app=makeApp(repo,provider,{admin:process.env.ADMIN_TOKEN,sellerA:process.env.SELLER_A_TOKEN,sellerB:process.env.SELLER_B_TOKEN});
const server=app.listen(3000,process.env.HOST||'127.0.0.1',()=>console.log(JSON.stringify({event:'marketplace_listening',mode:'MOCK'})));
for(const sig of ['SIGTERM','SIGINT'])process.on(sig,()=>server.close(async()=>{await pool.end();process.exit(0);}));
