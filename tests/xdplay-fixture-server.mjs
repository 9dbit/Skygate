// Loopback-only fixture: real native HTTP handler, SQLite and engine; synthetic wallet.
import {createServer} from 'node:http';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {createNative} from '../agency-runtime.mjs';

const args=Object.fromEntries(process.argv.slice(2).reduce((pairs,value,index,all)=>index%2?pairs:[...pairs,[value.replace(/^--/,''),all[index+1]]],[]));
const port=Number(args.port),mode=args.mode||'v2';
if(!Number.isInteger(port)||port<1024||port>65535||!['v2','legacy','malformed','symbol'].includes(mode))throw Error('Invalid fixture arguments');
if(Object.keys(process.env).some(key=>key.startsWith('RAILWAY_')||key.startsWith('ENGINE_RESTORE_')))throw Error('Fixture requires an isolated local CI process');
const directory=await mkdtemp(join(tmpdir(),'skygate-xdplay-browser-')),root=fileURLToPath(new URL('../play/',import.meta.url));
const source={provider:'soft-tech',game:'skygate-5000',environment:'sandbox',deployment_id:'xdplay-v2-browser-core',
 operator_id:'op_v2test_native',tenant_id:'op_v2test_native',player_id:'legacy_test_player',session_id:'session_native_browser',
 coin_scale:0,currency:'VCOIN',expires_at:'2099-01-01T00:00:00.000Z'};
if(mode!=='legacy')Object.assign(source,{v2_synthetic_only:true,xdplay_player_id:'xp_browser_fixture',player_fingerprint:'xf_browser_fixture',
 currency_display:{version:1,transaction:{code:'VCOIN',scale:0},display:{code:'IDR',scale:0,symbol:'Rp',rate:{numerator:'100',denominator:'1'}},locale:'id-ID',rounding:'HALF_UP'}});
if(mode==='malformed')source.currency_display=null;
if(mode==='symbol')source.currency_display.display.symbol='<b>TC</b>';
let balance=10000n;const rounds=new Map(),calls=[];
const native=createNative({
 env:{AGENCY_WALLET_MODE:'sandbox',AGENCY_ENVIRONMENT:'sandbox',AGENCY_DEPLOYMENT_ID:'skygate-v2-browser-fixture',
  AGENCY_CORE_DEPLOYMENT_ID:'xdplay-v2-browser-core',AGENCY_WALLET_SECRET:randomBytes(32).toString('hex'),
  SKYGATE_AGENCY_DB_PATH:join(directory,'native.sqlite'),AGENCY_STUDIO_SYNC:'0',ENGINE_BACKUP_ENABLED:'false'},
 releases:{live:async()=>null},wallet:{
  redeem:async()=>structuredClone(source),
  status:async()=>({balance:String(balance),reserved:'0',operator_id:'unrelated_status_identity',currency_display:{version:999}}),
  reserve:async payload=>{
   if(!rounds.has(payload.round_ref)){calls.push({action:'reserve',stake:payload.stake});balance-=BigInt(payload.stake);rounds.set(payload.round_ref,{id:payload.round_ref,stake:payload.stake});}
   return structuredClone(rounds.get(payload.round_ref));
  },
  settle:async payload=>{
   const row=rounds.get(payload.round_id);if(!row)throw Error('Unknown fixture round');
   if(!row.settled){row.settled=true;row.payout=payload.payout;calls.push({action:'settle',payout:payload.payout});balance+=BigInt(payload.payout);}
   return {ok:true};
  }
 }
});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json',
 '.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.mp3':'audio/mpeg','.ogg':'audio/ogg','.woff2':'font/woff2','.ico':'image/x-icon'};
const json=(response,value)=>{response.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});response.end(JSON.stringify(value));};
const server=createServer(async(request,response)=>{
 try{
  const path=new URL(request.url,'http://127.0.0.1').pathname;
  if(path==='/__qa/proof'){json(response,{mode,balance_minor:String(balance),rounds:[...rounds.values()],calls,fixture:'actual-native-http-sqlite-and-engine/synthetic-wallet',commercial_invoice_eligible:false});return;}
  if(await native.handle(request,response,path))return;
  if(path==='/play/release.json'){json(response,null);return;}
  if(path==='/'||path==='/play'){response.writeHead(302,{Location:'/play/'});response.end();return;}
  if(request.method!=='GET'||!path.startsWith('/play/')){response.writeHead(404);response.end();return;}
  const file=resolve(root,decodeURIComponent(path.slice('/play/'.length)||'index.html'));
  if(!file.startsWith(resolve(root)+sep)){response.writeHead(403);response.end();return;}
  const bytes=await readFile(file);response.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});response.end(bytes);
 }catch(error){response.writeHead(error.code==='ENOENT'?404:500,{'Content-Type':'text/plain'});response.end(error.code==='ENOENT'?'Not found':'Fixture error');}
});
server.listen(port,'127.0.0.1');
let stopping=false;
async function stop(){if(stopping)return;stopping=true;server.closeAllConnections();await new Promise(done=>server.close(done));native.close();await rm(directory,{recursive:true,force:true});}
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{void stop().then(()=>process.exit(0));});
