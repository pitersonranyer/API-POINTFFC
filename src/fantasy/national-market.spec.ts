import { initialPrice, marketFromRows, pageRows, preservePrices } from './national-market';
const h=(minutos:number,jogos:number,performance:number)=>({id:1,posicao:'ATA',minutos,jogos,performance});
describe('national market',()=>{
  it('uses the six authorized price categories and position peers',()=>{
    const peers=[1,2,3,4,5,6,7,8,9,10].map(n=>h(3000,35,n));
    expect(initialPrice()).toBe(500);
    expect(initialPrice(h(20,2,1),peers)).toBe(400);
    expect(initialPrice(h(500,11,2),peers)).toBe(700);
    expect(initialPrice(h(2200,25,4),peers)).toBe(1000);
    expect(initialPrice(h(2200,25,8),peers)).toBe(1400);
    expect(initialPrice(h(3000,35,10),peers)).toBe(1800);
  });
  const clubs=Array.from({length:20},(_,i)=>({id:i+1,nome:'Test '+(i+1)}));
  const agenda={rodada:1,partidas:clubs.filter((_,i)=>i%2===0).map((c,i)=>({campeonato:{id:1},rodada:1,mandante:c,visitante:clubs[i*2+1]}))};
  const rows=clubs.map(c=>({atleta:{id:c.id,nome:'Test '+c.id},time:c,posicao:'Goleiro'}));
  const make=()=>marketFromRows(2026,1,agenda,rows,[],[],'2026-12-18T10:00:00Z');
  it('rejects duplicate club conflicts and incomplete rosters',()=>{
    expect(()=>marketFromRows(2026,1,agenda,rows.slice(1),[],[],'date')).toThrow();
    expect(()=>marketFromRows(2026,1,agenda,rows,[{...rows[0],time:clubs[1]}],[],'date')).toThrow();
    expect(make().atletas).toHaveLength(20);
    expect(make().atletas.every(a=>a.status==='NAO_INFORMADO'&&a.precoCentavos===500)).toBe(true);
  });
  it('preserves price and variation across a missed snapshot',()=>{
    const market=make(), old=make();
    old.atletas[0].precoCentavos=1800;old.atletas[0].variacaoCentavos=300;
    const missed={...old,atletas:old.atletas.slice(1)};
    const priced=preservePrices(market,[missed,old]);
    expect(priced.atletas[0]).toMatchObject({precoCentavos:1800,variacaoCentavos:300});
  });
  it('detects inconsistent pagination and unknown provider shape',()=>{
    expect(pageRows({data:rows,metadata:{paginacao:{pagina:1,total_paginas:2}}},1).total).toBe(2);
    expect(()=>pageRows({data:rows,metadata:{paginacao:{pagina:2,total_paginas:3}}},2,2)).toThrow();
    expect(()=>pageRows({data:{unexpected:rows}},1)).toThrow();
  });
});
