const {verifyMarketTable} = require('../scripts/verify-national-market.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
test('absent is allowed before and rejected after migration', async()=>{
 const db={$queryRawUnsafe:async()=>[]};
 assert.equal(await verifyMarketTable(db,false),false);
 await assert.rejects(verifyMarketTable(db,true),/MISSING_AFTER/);
});
test('existing malformed table is never adopted',async()=>{
 const db={$queryRawUnsafe:async sql=>sql.includes('information_schema.TABLES')?[{kind:'BASE TABLE',engine:'InnoDB'}]:[{name:'id',type:'int unsigned',nullable:'NO'}]};
 await assert.rejects(verifyMarketTable(db,false),/SCHEMA_MISMATCH/);
});
test('equivalent schema is accepted with numeric display widths, validates indexes',async()=>{
 const columns={id:'int(10) unsigned',temporada:'smallint(5) unsigned',rodada:'tinyint(3) unsigned',capturadoEm:'datetime(3)',hash:'char(64)',dados:'json',criadoEm:'datetime(3)'};
 let malformed=false;
 const db={$queryRawUnsafe:async sql=>{
  if(sql.includes('information_schema.TABLES'))return [{kind:'BASE TABLE',engine:'InnoDB'}];
  if(sql.includes('information_schema.COLUMNS'))return Object.entries(columns).map(([name,type])=>({name,type,nullable:'NO',extra:name==='id'?'auto_increment':'',defaultValue:name==='criadoEm'?'CURRENT_TIMESTAMP(3)':null}));
  return Object.entries({PRIMARY:['id'],FMN_ESCOPO_HASH_key:['temporada','rodada','hash'],FMN_MERCADO_idx:['temporada','rodada','capturadoEm','id']}).flatMap(([name,cols])=>cols.map((col,i)=>({name,col,seq:i+1,prefix:null,nonUnique:name==='FMN_MERCADO_idx'||malformed&&name==='FMN_ESCOPO_HASH_key'?1:0})));
 }};
 assert.equal(await verifyMarketTable(db,true),true);
 malformed=true;
 await assert.rejects(verifyMarketTable(db,false),/SCHEMA_MISMATCH/);
});
