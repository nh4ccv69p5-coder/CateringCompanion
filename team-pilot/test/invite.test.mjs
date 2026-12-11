import test from 'node:test';
import assert from 'node:assert/strict';
import { inviteHandler } from '../api/invite.js';

const env = {SUPABASE_URL:'http://127.0.0.1:1234', SUPABASE_PUBLISHABLE_KEY:'test-public', SUPABASE_SERVICE_ROLE_KEY:'test-server', TEAM_SITE_URL:'http://127.0.0.1:1235/'};
const input = {method:'POST', headers:{authorization:'Bearer session'}, body:{company:'00000000-0000-0000-0000-000000000001', email:'  LEA@example.test ', name:' Lea '}};
async function run(handler, req = input) {
  const out={};
  await handler(req, {
    setHeader(){}, status(code){out.status=code;return this;},
    json(body){out.body=body;}
  });
  return out;
}
test('without configuration or authentication no client is initialized',async()=>{
  const mustNotRun=()=>assert.fail();
  assert.equal((await run(inviteHandler({},mustNotRun))).status,503);
  assert.equal((await run(inviteHandler(env,mustNotRun),{...input,headers:{}})).status,401);
});
test('a request denied by the database never reaches the privileged mail client',async()=>{
  const client=(_url,key)=>{
    assert.equal(key,env.SUPABASE_PUBLISHABLE_KEY);
    return {auth:{getUser:async()=>({data:{user:{}}})},rpc:async()=>({error:{code:'42501'}})};
  };
  assert.equal((await run(inviteHandler(env,client))).status,403);
});
test('only the configured redirect is used and the mailbox is normalized',async()=>{
  const client=(_url,key)=>{
    if(key===env.SUPABASE_PUBLISHABLE_KEY) return {auth:{getUser:async()=>({data:{user:{}}})},rpc:async()=>({error:null})};
    return {auth:{admin:{inviteUserByEmail:async(email,options)=>{
      assert.equal(email,'lea@example.test');
      assert.deepEqual(options,{redirectTo:env.TEAM_SITE_URL});
      return {};
    }}}};
  };
  assert.deepEqual(await run(inviteHandler(env,client),{...input,body:{...input.body, redirectTo:'https://example.test/other'}}),{status:200,body:{existing:false}});
});
