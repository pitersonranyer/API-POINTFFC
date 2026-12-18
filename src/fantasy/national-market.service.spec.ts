import { NationalMarketService } from './national-market.service';
import { PrismaService } from '../prisma/prisma.service';
import { ApiFutebolV2Client } from './api-futebol-v2.client';
describe('market sync',()=>{
  const clubs=Array.from({length:20},(_,i)=>({id:i+1,nome:'Test '+(i+1)}));
  const positions=['Goleiro','Lateral','Zagueiro','Meia','Atacante'];
  const data=clubs.flatMap((c,i)=>positions.map((posicao,j)=>({atleta:{id:i*5+j+1,nome:'Test '+(i*5+j+1)},time:c,posicao})));
  const agenda={rodada:1,partidas:clubs.filter((_,i)=>i%2===0).map((c,i)=>({campeonato:{id:1},rodada:1,mandante:c,visitante:clubs[i*2+1]}))};
  function setup() {
    const table={findFirst:jest.fn().mockResolvedValue(null),findMany:jest.fn().mockResolvedValue([]),create:jest.fn()};
    const tx={fantasyMercadoNacional:table};
    const db={...tx,$transaction:jest.fn(async(fn)=>fn(tx))};
    const provider={campeonato:jest.fn().mockResolvedValue({id:1,temporada_atual:{ano_inicio:2026}}),rodada:jest.fn().mockResolvedValue(agenda),mercadoPagina:jest.fn(async(year:number,_page:number,round?:number)=>({data: year===2026&&round===undefined?data:[]}))};
    const create=()=>new NationalMarketService(db as unknown as PrismaService,provider as unknown as ApiFutebolV2Client);
    return {table,db,provider,create};
  }
  it('only reads stored data from public route; publishes valid capture once',async()=>{
    const s=setup(), service=s.create();
    expect(await service.latest()).toEqual({mercado:null});
    expect(s.provider.mercadoPagina).not.toHaveBeenCalled();
    expect(await service.sync(2026,1)).toMatchObject({clubes:20,atletas:100,alterado:true,precificacao:{minimo433Centavos:5500,compativel:true}});
    const saved=s.table.create.mock.calls[0][0].data;
    s.table.findFirst.mockResolvedValue(saved);
    s.table.findMany.mockResolvedValue([{dados:saved.dados}]);
    const again=await s.create().sync(2026,1);
    expect(again.alterado).toBe(false);
    expect(s.table.create).toHaveBeenCalledTimes(1);
  });
  it('rejects missing provider pages without writing and rate limits retries',async()=>{
    const s=setup(),service=s.create();
    s.provider.mercadoPagina.mockRejectedValueOnce(new Error('quota'));
    await expect(service.sync(2026,1)).rejects.toThrow('quota');
    expect(s.db.$transaction).not.toHaveBeenCalled();
    await expect(service.sync(2026,1)).rejects.toThrow('aguarde');
  });
});
