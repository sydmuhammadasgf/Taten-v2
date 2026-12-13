import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import {copyFileSync,mkdirSync,readdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

const statics=['manifest.json','icon-192.png','icon-512.png']
function walk(dir:string,base=''):string[]{
  return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
    const rel=base?`${base}/${entry.name}`:entry.name
    return entry.isDirectory()?walk(join(dir,entry.name),rel):[rel]
  })
}
export default defineConfig({
  base:'./',
  plugins:[react(),{
    name:'modern-finance-pwa',
    apply:'build',
    closeBundle(){
      mkdirSync('dist',{recursive:true})
      statics.forEach(file=>copyFileSync(file,`dist/${file}`))
      const files=walk('dist').filter(file=>file!=='sw.js').map(file=>`./${file}`)
      const sw=`// Modern Finance PWA service worker — precache seluruh hasil build agar shell siap offline.\nconst CACHE='modern-finance-${Date.now().toString(36)}';\nconst PRECACHE=${JSON.stringify(['./',...files])};\nself.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(PRECACHE)).then(()=>self.skipWaiting())));\nself.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));\nself.addEventListener('fetch',event=>{const request=event.request;if(request.method!=='GET')return;const url=new URL(request.url);if(url.origin!==self.location.origin)return;if(request.mode==='navigate'){event.respondWith(fetch(request).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(request,copy));}return response;}).catch(async()=>await caches.match(request)||await caches.match('./index.html')));return;}event.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(request,copy));}return response;})));});\n`
      writeFileSync('dist/sw.js',sw)
    }
  }]
})
