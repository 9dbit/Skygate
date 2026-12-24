'use strict';
const skygateSessionKey='xdplay:skygate-5000:session-id',skygateParams=new URLSearchParams(location.hash.slice(1)),skygateLaunch=skygateParams.get('xdplay_launch')||skygateParams.get('softtech_launch');
let skygateSessionId=sessionStorage.getItem(skygateSessionKey)||'';
sessionStorage.removeItem('skygate-agency-launch');
if(skygateLaunch){skygateSessionId='';sessionStorage.removeItem(skygateSessionKey);skygateParams.delete('xdplay_launch');skygateParams.delete('softtech_launch');history.replaceState(null,'',location.pathname+location.search+(skygateParams.size?'#'+skygateParams:''));sessionStorage.removeItem('skygate-agency-pending');}
window.SkygateAgencyReady=(async()=>{
 const mode=await fetch('/api/agency/mode',{cache:'no-store',signal:AbortSignal.timeout(15000)}).then(r=>{if(!r.ok)throw Error('Game mode unavailable');return r.json();});
 if(!mode.agency){if(skygateLaunch||skygateSessionId)throw Error('OPERATOR_MODE_REQUIRED');return null;}
 window.SoftTechNavigation.enable();
 const key='skygate-agency-pending',launchKey='skygate-agency-launch';
 let display=null,bindDisplay=null;
 const blockDisplay=error=>{window.XDPlayDisplayBlocked=true;document.querySelectorAll('#spin,#auto').forEach(button=>button.disabled=true);throw error;};
 async function bindEnvelope(envelope){
  try{
   if(!bindDisplay&&Object.hasOwn(envelope,'xdplay_display_session'))bindDisplay=(await import('/play/xdplay-sdk/native-display.mjs')).bindNativeDisplay;
   if(bindDisplay){display=bindDisplay(envelope,'skygate-5000',display);window.XDPlayDisplay=display;}
  }catch(error){blockDisplay(error);}
 }
 async function request(path,payload){
  if(window.XDPlayDisplayBlocked)throw Error('DISPLAY_SESSION_BLOCKED');
  try{display?.render('0');}catch(error){blockDisplay(error);}
  const r=await fetch('/api/agency/'+path,{method:payload?'POST':'GET',signal:AbortSignal.timeout(15000),credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','X-Skygate-Client':'agency-ui',...(path!=='launch'&&skygateSessionId?{'X-XDPLAY-Session':skygateSessionId}:{})},...(payload?{body:JSON.stringify(payload)}:{})});
  const d=await r.json();if(!r.ok){const e=Error(d.error||'Wallet unavailable');e.status=r.status;throw e;}return d;
 }
 if(skygateLaunch){
  const launched=await request('launch',{token:skygateLaunch});
  if(typeof launched.session_id!=='string'||!launched.session_id)throw Error('Invalid launch session');
  skygateSessionId=launched.session_id;sessionStorage.setItem(skygateSessionKey,skygateSessionId);
 }
 const context=await request('context');await bindEnvelope(context);window.SoftTechNavigation.update(context);
 await window.SkygateReleaseReady;
 const api={state:await request('state'),async spin(bet,ante,buy_bonus){
  let payload=JSON.parse(sessionStorage.getItem(key)||'null');
  if(!payload){
   if(api.state.release_id!==(window.SkygateActiveRelease?.id||'bundled'))throw Error('Versi berubah. Muat ulang game sebelum spin berikutnya.');
   payload={request_id:crypto.randomUUID(),bet:String(bet),ante,buy_bonus,release_id:api.state.release_id};sessionStorage.setItem(key,JSON.stringify(payload));
  }
  try{const result=await request('spin',payload);await bindEnvelope(result.state);api.state=result.state;window.SoftTechNavigation.update(result.state);sessionStorage.removeItem(key);return result;}
  catch(e){if(e.status<500&&![408,429].includes(e.status))sessionStorage.removeItem(key);window.SoftTechNavigation.error(e);throw e;}
 }};
 await bindEnvelope(api.state);
 const pending=JSON.parse(sessionStorage.getItem(key)||'null');
 if(pending&&api.state.history.some(h=>h.request_id===pending.request_id))sessionStorage.removeItem(key);
 if(api.state.release_id!==(window.SkygateActiveRelease?.id||'bundled'))throw Error('Versi berubah. Muat ulang game.');
 window.SoftTechNavigation.update(api.state);
 window.SkygateAgency=api;return api;
})();
window.SkygateAgencyReady.catch(e=>window.SoftTechNavigation.error(e));
