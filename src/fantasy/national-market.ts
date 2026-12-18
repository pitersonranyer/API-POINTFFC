import { BadGatewayException } from '@nestjs/common';
import { registro, Registro } from './api-futebol-v2.client';

export const budget = 10000;
const fail = () => { throw new BadGatewayException('Contrato do mercado nacional não reconhecido ou incompleto'); };
const int = (v: unknown): number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? v : fail();
const name = (v: unknown): string => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 255 ? v.trim().normalize('NFC') : fail();
const obj = (v: unknown): Registro => v && typeof v === 'object' && !Array.isArray(v) ? v as Registro : {};
const fold = (v: unknown) => typeof v === 'string' ? v.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim() : '';
const positions: Record<string,string> = { gol:'GOL',goleiro:'GOL',lat:'LAT',lateral:'LAT','lateral esquerdo':'LAT','lateral direito':'LAT',zag:'ZAG',zagueiro:'ZAG',mei:'MEI',meia:'MEI',volante:'MEI',ata:'ATA',atacante:'ATA',tec:'TEC',tecnico:'TEC' };
const statuses: Record<string,string> = { provavel:'PROVAVEL',confirmado:'CONFIRMADO',duvida:'DUVIDA',lesionado:'LESIONADO',suspenso:'SUSPENSO',reserva:'RESERVA',fora:'FORA' };
const nonnegative = (v: unknown): number | null => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;
function photo(v: unknown): string | null {
  if (typeof v !== 'string' || v.length > 2048) return null;
  try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password ? u.href : null; } catch { return null; }
}
type Athlete = {id:number;clubeId:number;nome:string;posicao:string;status:string;foto:string|null;precoCentavos:number;variacaoCentavos:number|null};
type History = { id:number; posicao:string; minutos:number|null; jogos:number|null; performance:number|null };
export type Market = {fornecedor:'API_FUTEBOL';campeonato:1;temporada:number;rodada:number;capturadoEm:string;clubes:{id:number;nome:string}[];atletas:Athlete[]};
export function initialPrice(h?: History, peers: History[] = []): number {
  if (!h || h.minutos === null || h.jogos === null) return 500;
  // Full Série A: 38 matches. Regularity and actual minutes, then a
  // position-specific per-90 performance percentile among established players.
  const regular = h.minutos >= 38*90*.55 && h.jogos >= 24;
  const strong = h.minutos >= 38*90*.70 && h.jogos >= 28;
  const relevant = peers.filter(p=>p.posicao===h.posicao && p.minutos!==null && p.minutos>=900 && p.performance!==null);
  const percentile = h.performance!==null && relevant.length>=5
    ? relevant.filter(p=>p.performance! <= h.performance!).length/relevant.length : 0;
  if (strong && percentile>=.9) return 1800;
  if (regular && percentile>=.7) return 1400;
  if (regular) return 1000;
  if (h.minutos>=450 || h.jogos>=10) return 700;
  return 400;
}
function role(row: Registro) {
  const a = obj(row.atleta);
  return positions[fold(row.posicao_principal ?? row.posicao_codigo ?? row.posicao ?? a.posicao)] ?? 'NAO_INFORMADA';
}
export function pageRows(body: Registro, page: number, previousTotal?: number) {
  const data = body.data, d = obj(data);
  const raw = Array.isArray(data) ? data : d.atletas ?? d.itens;
  if (!Array.isArray(raw)) return fail();
  const meta = obj(obj(body.metadata).paginacao);
  const total = Object.keys(meta).length ? int(meta.total_paginas) : 1;
  if (total>100 || total<page || (Object.keys(meta).length && meta.pagina!==page) || (previousTotal!==undefined && total!==previousTotal)) return fail();
  return {rows:raw.map(registro),total};
}
export function marketFromRows(temporada:number, rodada:number, agenda:Registro, current:Registro[], availability:Registro[], previous:Registro[], now:string): Market {
  if (agenda.rodada!==rodada || !Array.isArray(agenda.partidas)) return fail();
  const clubs = new Map<number,string>();
  for (const raw of agenda.partidas) {
    const p=registro(raw);
    if (obj(p.campeonato).id!==1 || p.rodada!==rodada) return fail();
    for (const side of [p.mandante,p.visitante]) {const c=registro(side); clubs.set(int(c.id),name(c.nome));}
  }
  if (clubs.size!==20) return fail();
  const old = new Map<number,History>();
  for (const row of previous) {
    const a=registro(row.atleta), stats=obj(row.estatisticas), id=int(a.id), posicao=role(row);
    const minutos=nonnegative(stats.minutos_jogados ?? row.minutos_jogados), jogos=nonnegative(stats.jogos ?? row.jogos);
    const fields = posicao==='GOL' ? ['defesas'] : ['gols','assistencias','desarmes'];
    const metrics = fields.map(k=>nonnegative(stats[k] ?? row[k] ?? obj(stats.estatisticas_goleiro)[k]));
    const performance = minutos && metrics.every(v=>v!==null) ? metrics.reduce<number>((sum,v)=>sum+v!,0)*90/minutos : null;
    if (old.has(id)) return fail(); // no combining ambiguous transfer aggregates
    old.set(id,{id,posicao,minutos,jogos,performance});
  }
  const athletes=new Map<number,Athlete>();
  const peers=[...old.values()];
  for (const row of [...current,...availability]) {
    const a=registro(row.atleta), c=registro(row.time ?? row.clube), id=int(a.id), clubeId=int(c.id);
    if (!clubs.has(clubeId)) return fail();
    const posicao=role(row), status=statuses[fold(row.status ?? row.situacao)] ?? 'NAO_INFORMADO';
    const prior=athletes.get(id);
    if (prior && prior.clubeId!==clubeId) return fail();
    if (prior && prior.posicao!=='NAO_INFORMADA' && posicao!=='NAO_INFORMADA' && prior.posicao!==posicao) return fail();
    athletes.set(id,{id,clubeId,nome:name(a.nome),posicao:posicao==='NAO_INFORMADA'&&prior?prior.posicao:posicao,status:status==='NAO_INFORMADO'&&prior?prior.status:status,foto:photo(a.foto)??prior?.foto??null,precoCentavos:initialPrice(old.get(id),peers),variacaoCentavos:null});
  }
  if (athletes.size>2500 || new Set([...athletes.values()].filter(a=>a.posicao!=='TEC').map(a=>a.clubeId)).size!==20) return fail();
  return {fornecedor:'API_FUTEBOL',campeonato:1,temporada,rodada,capturadoEm:now,clubes:[...clubs].map(([id,nome])=>({id,nome})).sort((a,b)=>a.id-b.id),atletas:[...athletes.values()].sort((a,b)=>a.id-b.id)};
}
export function preservePrices(market:Market, history:unknown[]): Market {
  const known=new Map<string,{precoCentavos:number;variacaoCentavos:number|null}>();
  for (const raw of history) {
    const d=registro(raw);
    if (d.temporada!==market.temporada || !Array.isArray(d.atletas)) return fail();
    for (const v of d.atletas) {
      const a=registro(v), key=(a.posicao==='TEC'?'TEC:':'ATLETA:')+int(a.id);
      if (a.precoCentavos==null || known.has(key)) continue;
      const price=int(a.precoCentavos), variation=a.variacaoCentavos;
      if (price<100 || price>2500 || (variation!=null && (typeof variation!=='number'||!Number.isInteger(variation)||variation< -300||variation>500))) return fail();
      known.set(key,{precoCentavos:price,variacaoCentavos:variation as number|null ?? null});
    }
  }
  return {...market,atletas:market.atletas.map(a=>({...a,...known.get((a.posicao==='TEC'?'TEC:':'ATLETA:')+a.id)}))};
}

// Check a representative 4-3-3 starting eleven against the authorized budget.
// This does not enforce or alter the existing lineup rules.
export function priceBalance(market:Market) {
  const distribution:Record<string,number>={};
  for(const a of market.atletas) distribution[a.precoCentavos]=(distribution[a.precoCentavos]??0)+1;
  let minimum=0;
  for(const [position,count] of Object.entries({GOL:1,LAT:2,ZAG:2,MEI:3,ATA:3})) {
    const prices=market.atletas.filter(a=>a.posicao===position).map(a=>a.precoCentavos).sort((a,b)=>a-b);
    if(prices.length<count) return {distribution,minimo433Centavos:null,compativel:false};
    minimum+=prices.slice(0,count).reduce((sum,p)=>sum+p,0);
  }
  return {distribution,minimo433Centavos:minimum,compativel:minimum<=budget};
}
