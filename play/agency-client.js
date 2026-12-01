'use strict';
window.SkygateAgencyReady=(async()=>{
 const mode=await fetch('/api/agency/mode',{cache:'no-store',signal:AbortSignal.timeout(15000)}).then(r=>{if(!r.ok)throw Error('Game mode unavailable');return r.json();});
 if(!mode.agency)return null;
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
  const r=await fetch('/api/agency/'+path,{method:payload?'POST':'GET',signal:AbortSignal.timeout(15000),credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','X-Skygate-Client':'agency-ui'},...(payload?{body:JSON.stringify(payload)}:{})});
  const d=await r.json();if(!r.ok){const e=Error(d.error||'Wallet unavailable');e.status=r.status;throw e;}return d;
 }
 const params=new URLSearchParams(location.hash.slice(1)),token=params.get('softtech_launch');
 if(token){sessionStorage.setItem(launchKey,token);params.delete('softtech_launch');history.replaceState(null,'',location.pathname+location.search+(params.size?'#'+params:''));sessionStorage.removeItem(key);}
 if(sessionStorage.getItem(launchKey)){
  try{await request('launch',{token:sessionStorage.getItem(launchKey)});sessionStorage.removeItem(launchKey);}
  catch(e){if(e.status<500&&![408,429].includes(e.status))sessionStorage.removeItem(launchKey);throw e;}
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
