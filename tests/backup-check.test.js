const assert=require("node:assert/strict");const test=require("node:test");
const {validate}=require("../backup-check");
const legacy=require("./fixtures/shopping-import.json");
test("accepts known legacy data and intentionally empty complete backups",()=>{
 assert.equal(validate(legacy),"");
 assert.equal(validate({r:[],d:[],e:[]}),"");
});
test("rejects unrelated JSON, damaged rows and invalid event dates before restore",()=>{
 assert.match(validate({}),/fehlt/);
 assert.match(validate({r:[null],d:[],e:[]}),/ungültig/);
 assert.match(validate({...legacy,e:[{...legacy.e[0],date:"2026-02-30"}]}),/Datum/);
 assert.match(validate({...legacy,e:[legacy.e[0],legacy.e[0]]}),/doppelt/);
});
