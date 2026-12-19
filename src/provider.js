import {createHmac,timingSafeEqual,randomUUID} from 'node:crypto';
export class MockProvider{
 constructor(secret){if(!secret||secret.length<32)throw new Error('Missing provider key');this.secret=secret;}
 create(id){return {reference:'mock_'+id,mode:'MOCK'};}
 event(reference,kind){const body=JSON.stringify({id:randomUUID(),reference,kind});return {body,signature:this.sign(body)};}
 sign(body){return createHmac('sha256',this.secret).update(body).digest('hex');}
 verify(body,sig){if(typeof sig!=='string'||!/^[a-f0-9]{64}$/.test(sig))return false;return timingSafeEqual(Buffer.from(sig,'hex'),Buffer.from(this.sign(body),'hex'));}
}
