import {db,getSetting,setSetting} from './db'
const enc=new TextEncoder(),b64=(b:ArrayBuffer|Uint8Array)=>btoa(String.fromCharCode(...new Uint8Array(b instanceof Uint8Array?b:b)))
const unb64=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
async function derive(secret:string,salt:Uint8Array){
  const k=await crypto.subtle.importKey('raw',enc.encode(secret),'PBKDF2',false,['deriveBits'])
  return crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:salt as BufferSource,iterations:210000},k,256)
}
export async function setPin(secret:string){
  const salt=crypto.getRandomValues(new Uint8Array(16))
  await setSetting('lock',{salt:b64(salt),hash:b64(await derive(secret,salt)),fails:0,until:0})
  await db.audit.add({at:Date.now(),action:'pin.set',entity:'security'})
}
export const hasLock=async()=>!!(await getSetting<any>('lock',null))
/** Verifikasi dengan pembatasan percobaan (backoff setelah 5 gagal). */
export async function verifyPin(secret:string):Promise<{ok:boolean;waitMs:number}>{
  const L=await getSetting<any>('lock',null); if(!L) return {ok:true,waitMs:0}
  if(L.until>Date.now()) return {ok:false,waitMs:L.until-Date.now()}
  const h=b64(await derive(secret,unb64(L.salt)))
  if(h===L.hash){await setSetting('lock',{...L,fails:0,until:0});return {ok:true,waitMs:0}}
  const fails=L.fails+1,wait=fails>=5?Math.min(300000,2**(fails-5)*5000):0
  await setSetting('lock',{...L,fails,until:wait?Date.now()+wait:0});return {ok:false,waitMs:wait}
}
export const biometricSupported=async()=>!!window.PublicKeyCredential&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(()=>false)
export async function enrollBiometric():Promise<boolean>{
  try{const c=await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:'Modern Finance'},user:{id:crypto.getRandomValues(new Uint8Array(16)),name:'finance-wallet',displayName:'Modern Finance'},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required'},timeout:60000}}) as PublicKeyCredential|null
    if(!c) return false; await setSetting('bio',b64(c.rawId));return true}catch{return false}
}
export async function unlockBiometric():Promise<boolean>{
  const id=await getSetting<string|null>('bio',null); if(!id) return false
  try{return !!await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),allowCredentials:[{type:'public-key',id:unb64(id) as BufferSource}],userVerification:'required',timeout:60000}})}catch{return false}
}
