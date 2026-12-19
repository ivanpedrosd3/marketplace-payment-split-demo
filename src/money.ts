export type Line = {id:number; seller_id:string; gross:number; commission:number; seller_net:number; refunded:number; refunded_commission:number; refunded_net:number};
export type RefundAllocation = {id:number; seller_id:string; gross:number; commission:number; seller_net:number};
export function int(value:number,min=0,max=100_000_000):number {
  if(!Number.isSafeInteger(value)||value<min||value>max)throw new Error('invalid integer amount');
  return value;
}
export function commission(gross:number,bps:number):number {
  int(gross);int(bps,0,10000);return Number(BigInt(gross)*BigInt(bps)/10000n);
}
export function split(price:number,qty:number,bps:number){
  int(price,1,10_000_000);int(qty,1,100);const gross=int(price*qty,1);
  const fee=commission(gross,bps);return {gross,commission:fee,seller_net:gross-fee};
}
export function allocateRefund(lines:Line[],amount:number):RefundAllocation[]{
  int(amount,1);
  const available=lines.map(l=>({l,remaining:l.gross-l.refunded}));
  const total=available.reduce((sum,e)=>sum+e.remaining,0);if(amount>total)throw new Error('refund exceeds remaining balance');
  const shares=available.map(({l,remaining})=>{const product=BigInt(amount)*BigInt(remaining);return {l,gross:Number(product/BigInt(total)),remainder:product%BigInt(total)};});
  let residue=amount-shares.reduce((sum,e)=>sum+e.gross,0);
  shares.sort((a,b)=>a.remainder===b.remainder?a.l.id-b.l.id:a.remainder>b.remainder?-1:1);
  for(const share of shares){if(residue===0)break;share.gross++;residue--;}
  return shares.filter(s=>s.gross>0).map(({l,gross})=>{
    const cumulative=l.refunded+gross;
    const target=Number(BigInt(cumulative)*BigInt(l.commission)/BigInt(l.gross));
    const comm=target-l.refunded_commission;
    return {id:l.id,seller_id:l.seller_id,gross,commission:comm,seller_net:gross-comm};
  });
}
