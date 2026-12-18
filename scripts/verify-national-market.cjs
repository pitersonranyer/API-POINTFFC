// Validate an existing table before adoption; never replace or alter it on mismatch.
const tableName = 'FANTASY_MERCADO_NACIONAL';
const columns = {id:'int unsigned',temporada:'smallint unsigned',rodada:'tinyint unsigned',
  capturadoEm:'datetime(3)',hash:'char(64)',dados:'json',criadoEm:'datetime(3)'};
const indexes = {PRIMARY:{unique:true,fields:['id']},FMN_ESCOPO_HASH_key:{unique:true,fields:['temporada','rodada','hash']},
  FMN_MERCADO_idx:{unique:false,fields:['temporada','rodada','capturadoEm','id']}};
const normalizeType = value => String(value).toLowerCase().replace(/^(tinyint|smallint|int)\(\d+\)/,'$1');
async function verifyMarketTable(db, required) {
  const rows = await db.$queryRawUnsafe("SELECT TABLE_TYPE AS kind, ENGINE AS engine FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='FANTASY_MERCADO_NACIONAL'");
  if (!rows.length) {
    if (required) throw Error('MARKET_TABLE_MISSING_AFTER_MIGRATION');
    return false;
  }
  if (rows.length !== 1 || rows[0].kind !== 'BASE TABLE' || String(rows[0].engine).toLowerCase() !== 'innodb') throw Error('MARKET_TABLE_SCHEMA_MISMATCH');
  const fields = await db.$queryRawUnsafe("SELECT COLUMN_NAME AS name,COLUMN_TYPE AS type,IS_NULLABLE AS nullable,EXTRA AS extra,COLUMN_DEFAULT AS defaultValue FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='FANTASY_MERCADO_NACIONAL'");
  if (fields.length !== Object.keys(columns).length || fields.some(f=>!Object.hasOwn(columns,f.name)||normalizeType(f.type)!==columns[f.name]||f.nullable!=='NO')) throw Error('MARKET_TABLE_SCHEMA_MISMATCH');
  if (!String(fields.find(f=>f.name==='id')?.extra).includes('auto_increment') ||
    !/^current_timestamp\(3\)$/i.test(String(fields.find(f=>f.name==='criadoEm')?.defaultValue))) throw Error('MARKET_TABLE_SCHEMA_MISMATCH');
  const keys = await db.$queryRawUnsafe("SELECT INDEX_NAME AS name,NON_UNIQUE AS nonUnique,SEQ_IN_INDEX AS seq,COLUMN_NAME AS col,SUB_PART AS prefix FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='FANTASY_MERCADO_NACIONAL'");
  for (const [name,expected] of Object.entries(indexes)) {
    const actual = keys.filter(k=>k.name===name).sort((a,b)=>Number(a.seq)-Number(b.seq));
    if (actual.length!==expected.fields.length || actual.some((k,i)=>k.col!==expected.fields[i]||k.prefix!==null||Number(k.nonUnique)!==Number(!expected.unique))) throw Error('MARKET_TABLE_SCHEMA_MISMATCH');
  }
  return true;
}
module.exports={verifyMarketTable,tableName};
