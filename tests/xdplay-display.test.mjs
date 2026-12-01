import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createNative,displayFields} from '../agency-runtime.mjs';
import {bindNativeDisplay} from '../play/xdplay-sdk/native-display.mjs';
const session=(patch={})=>({
 game:'skygate-5000',tenant_id:'op_v2test_native',operator_id:'op_v2test_native',player_id:'legacy_player',
 session_id:'session_native_test',coin_scale:0,currency:'VCOIN',environment:'sandbox',v2_synthetic_only:true,
 xdplay_player_id:'xp_native_test',player_fingerprint:'xf_native_test',expires_at:'2099-01-01T00:00:00.000Z',
 currency_display:{version:1,transaction:{code:'VCOIN',scale:0},display:{code:'IDR',scale:0,symbol:'Rp',rate:{numerator:'100',denominator:'1'}},locale:'id-ID',rounding:'HALF_UP'},
 ...patch
});
test('native projection preserves exact binding and excludes secrets',()=>{
 const source=session({wallet_secret:'not-public'}),envelope=displayFields(source),display=bindNativeDisplay(envelope,'skygate-5000');
 assert.equal(display.format('9007199254740993'),'Rp 900.719.925.474.099.300');
 assert.equal(display.formatMajor('2'),'Rp 200');
 assert.equal(envelope.xdplay_display_session.wallet_secret,undefined);assert.equal(envelope.xdplay_display_session.player_id,undefined);
 source.currency_display.display.symbol='Changed';assert.equal(display.format('2'),'Rp 200');
 assert.deepEqual(displayFields({game:'skygate-5000'}),{});
 assert.throws(()=>bindNativeDisplay({},'skygate-5000',display),/DISAPPEARED/);
 assert.throws(()=>bindNativeDisplay(displayFields(session({session_id:'another_session'})),'skygate-5000',display),/BINDING/);
});
test('native rejects malformed, partial, expired and wrong-scope V2',()=>{
 for(const patch of [{currency_display:null},{v2_synthetic_only:false},{environment:'production'},{game:'uno-luck'},
  {operator_id:'another_operator'},{expires_at:'2000-01-01T00:00:00Z'},{coin_scale:2},{currency:'USD'},{xdplay_player_id:'xp_'}]){
  assert.throws(()=>displayFields(session(patch)),error=>error.status===409);
 }
 assert.throws(()=>displayFields({currency_display:{}}),error=>error.status===409);
});
test('actual native settlement keeps original units and the stored immutable snapshot',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'xdplay-sky-native-'));
 const source=session();let balance=1000n,reserves=0,settles=0;const rounds=new Map();
 const wallet={redeem:async()=>source,status:async()=>({balance:String(balance),reserved:'0',operator_id:'unrelated_status_identity',currency_display:{version:999}}),
  reserve:async payload=>{reserves++;assert.equal(payload.stake,'2');rounds.set(payload.round_ref,{id:payload.round_ref});balance-=BigInt(payload.stake);return rounds.get(payload.round_ref);},
  settle:async payload=>{settles++;assert.equal(payload.payout,'1');balance+=BigInt(payload.payout);return {ok:true};}
 };
 const native=createNative({env:{AGENCY_WALLET_MODE:'sandbox',AGENCY_WALLET_SECRET:'q'.repeat(40),SKYGATE_AGENCY_DB_PATH:join(directory,'native.sqlite')},
  wallet,releases:{live:async()=>null},outcomeFactory:async()=>({winX:.25,bonus:{triggered:false}})});
 try{
  const {cookie}=await native.test.redeem('a'.repeat(48));
  source.currency_display.display.symbol='Changed';
  const before=await native.test.state(cookie),display=bindNativeDisplay(before,'skygate-5000');
  assert.equal(display.format(before.balance_minor),'Rp 100.000');
  const payload={request_id:randomUUID(),bet:'2',ante:false,buy_bonus:false,release_id:before.release_id};
  const first=await native.test.spin(cookie,payload),again=await native.test.spin(cookie,payload);
  assert.equal(first.payout_minor,'1');assert.equal(first.cost_minor,'2');assert.equal(first.state.balance_minor,'999');
  assert.equal(first.state.xdplay_display_session.currency_display.display.symbol,'Rp');
  assert.equal(again.id,first.id);assert.equal(reserves,1);assert.equal(settles,1);
 }finally{native.close();rmSync(directory,{recursive:true,force:true});}
});
