import { BadRequestException, ConflictException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ApiFutebolV2Client, registro, Registro } from './api-futebol-v2.client';
import { marketFromRows, pageRows, preservePrices, priceBalance } from './national-market';

@Injectable()
export class NationalMarketService {
  private syncing = false;
  private lastAttempt = 0;
  constructor(private readonly db: PrismaService, private readonly provider: ApiFutebolV2Client) {}

  async latest() {
    const row=await this.db.fantasyMercadoNacional.findFirst({orderBy:[{temporada:'desc'},{rodada:'desc'},{capturadoEm:'desc'},{id:'desc'}],select:{dados:true,temporada:true,rodada:true}});
    if (!row) return { mercado:null };
    const data=registro(row.dados);
    if (data.temporada!==row.temporada || data.rodada!==row.rodada) throw new ServiceUnavailableException('Mercado inválido');
    return { mercado:row.dados };
  }

  async sync(temporada:number, rodada:number) {
    if (!Number.isInteger(temporada)||temporada<2001||temporada>2100||!Number.isInteger(rodada)||rodada<1||rodada>38) throw new BadRequestException('Temporada ou rodada inválida');
    if (this.syncing || Date.now()-this.lastAttempt<300000) throw new ConflictException('Sincronização em andamento ou recente; aguarde cinco minutos');
    this.syncing=true; this.lastAttempt=Date.now();
    try {
      const started=new Date().toISOString();
      const championship=await this.provider.campeonato(1);
      if (championship.id!==1 || registro(championship.temporada_atual).ano_inicio!==temporada) throw new BadRequestException('Temporada não é a atual do Brasileirão');
      const agenda=await this.provider.rodada(rodada,1,temporada);
      let calls=2;
      const collect=async (year:number, round?:number) => {
        const rows:Registro[]=[]; let total=1;
        for (let p=1;p<=total;p++) {
          if (++calls>40) throw new ServiceUnavailableException('Limite de coleta atingido; mercado anterior preservado');
          const data=pageRows(await this.provider.mercadoPagina(year,p,round),p,p>1?total:undefined);
          total=data.total; rows.push(...data.rows);
          if (rows.length>2500) throw new ServiceUnavailableException('Volume inesperado de atletas');
        }
        return rows;
      };
      const current=await collect(temporada);
      const availability=await collect(temporada,rodada);
      const previous=await collect(temporada-1);
      const market=marketFromRows(temporada,rodada,agenda,current,availability,previous,started);
      return await this.db.$transaction(async tx=>{
        const latest=await tx.fantasyMercadoNacional.findFirst({where:{temporada},orderBy:[{rodada:'desc'},{capturadoEm:'desc'},{id:'desc'}],select:{rodada:true,capturadoEm:true,dados:true}});
        if(latest&&(latest.rodada>rodada||latest.capturadoEm>new Date(started))) throw new ConflictException('Coleta anterior ao mercado vigente');
        const history=await tx.fantasyMercadoNacional.findMany({where:{temporada},orderBy:[{rodada:'desc'},{capturadoEm:'desc'},{id:'desc'}],select:{dados:true}});
        const priced=preservePrices(market,history.map(row=>row.dados));
        const stable=(value:unknown):unknown=>Array.isArray(value)?value.map(stable):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,stable(v)])):value;
        const canonical=(data:unknown) => {
          const {capturadoEm,...content}=registro(data);
          void capturadoEm;
          return createHash('sha256').update(JSON.stringify(stable(content))).digest('hex');
        };
        const hash=canonical(priced);
        const precificacao=priceBalance(priced);
        if(!precificacao.compativel) throw new ServiceUnavailableException('Cobertura de posições ou equilíbrio inicial insuficiente');
        const unchanged=latest?.rodada===rodada&&canonical(latest.dados)===hash;
        if(!unchanged) await tx.fantasyMercadoNacional.create({data:{temporada,rodada,capturadoEm:new Date(started),dados:priced,hash:createHash('sha256').update(JSON.stringify(priced)).digest('hex')}});
        return {temporada,rodada,clubes:priced.clubes.length,atletas:priced.atletas.length,requisicoesMaximas:calls,alterado:!unchanged,precificacao};
      },{isolationLevel:'Serializable',timeout:30000});
    } finally {this.syncing=false;}
  }
}
