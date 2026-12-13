import {useEffect,useState,type ReactNode} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {db,uid,getSetting,setSetting,integrityCheck} from './db'
import {parseMinor,type CurrencyCode} from './money'
import {TatenLogo} from './TatenLogo'

const input='h-11 w-full rounded-ctl border border-hair bg-canvas px-3 text-sm'
const Card=({title,children}:{title:string;children:ReactNode})=><section className="card mb-4 p-5"><h2 className="mb-3 text-sm font-semibold">{title}</h2>{children}</section>
const Button=({children,onClick}:{children:ReactNode;onClick:()=>void})=><button className="btn btn-primary mt-3" onClick={onClick}>{children}</button>

export function ProfilePage(){
 const [profile,setProfile]=useState({displayName:'Tante',email:'',phone:'',city:'',currency:'IDR',birthDate:''}),[saved,setSaved]=useState(false)
 useEffect(()=>{void getSetting('ownerProfile',profile).then(setProfile)},[])
 const update=(k:string,v:string)=>{setProfile(p=>({...p,[k]:v}));setSaved(false)}
 const save=async()=>{await setSetting('ownerProfile',profile);await db.audit.add({at:Date.now(),action:'Perbarui profil lokal',entity:'profile'});setSaved(true)}
 return <div className="max-w-2xl space-y-4"><Card title="Profil pemilik TATEN"><div className="mb-4 flex items-center gap-3"><TatenLogo size={48} variant="full" tagline/><span className="ml-auto rounded-full border border-hair px-3 py-1 text-xs text-mute">Personal · 1 pengguna</span></div><div className="grid gap-3 sm:grid-cols-2">{[['displayName','Nama tampilan'],['email','Email (opsional)'],['phone','Nomor telepon (opsional)'],['city','Kota (opsional)'],['birthDate','Tanggal lahir (opsional)']].map(([k,l])=><label key={k} className="text-xs text-mute">{l}<input className={input+' mt-1'} type={k==='birthDate'?'date':'text'} value={(profile as any)[k]} onChange={e=>update(k,e.target.value)}/></label>)}<label className="text-xs text-mute">Mata uang utama<select className={input+' mt-1'} value={profile.currency} onChange={e=>update('currency',e.target.value)}>{['IDR','SAR','USD','MYR','EUR','SGD','AED','JPY','GBP'].map(x=><option key={x}>{x}</option>)}</select></label></div><Button onClick={()=>void save()}>Simpan profil</Button>{saved&&<p className="mt-2 text-sm" role="status">Profil tersimpan di perangkat ini.</p>}<p className="mt-3 text-xs text-mute">Profil ini bersifat lokal dan tidak memerlukan akun cloud. Jangan isi informasi sensitif yang tidak diperlukan.</p></Card></div>
}

export function SubscriptionsPage(){
 const rows=useLiveQuery(()=>db.bills.toArray(),[])??[]
 const [name,setName]=useState(''),[amount,setAmount]=useState(''),[currency,setCurrency]=useState('IDR'),[due,setDue]=useState(new Date().toLocaleDateString('sv-SE')),[every,setEvery]=useState('month'),[err,setErr]=useState('')
 const save=async()=>{const n=parseMinor(amount,currency as CurrencyCode);if(!name.trim()||n===null||n<=0){setErr('Nama dan nominal wajib diisi dengan angka yang valid.');return}await db.bills.add({id:uid(),name:name.trim(),amountMinor:n,currency:currency as CurrencyCode,dueDate:due,every:every as any,status:'unpaid',reminderEvery:'week',reminderDays:3});await db.audit.add({at:Date.now(),action:'Tambah langganan',entity:'bill'});setName('');setAmount('');setErr('')}
 return <div className="max-w-2xl"><Card title="Subscription tracker"><p className="mb-3 text-sm text-mute">Catat langganan aplikasi, internet, streaming, asuransi, dan pembayaran berulang. Data disimpan pada daftar tagihan TATEN.</p><div className="grid gap-2 sm:grid-cols-2"><input className={input} placeholder="Nama langganan" value={name} onChange={e=>setName(e.target.value)}/><input className={input} placeholder="Nominal" inputMode="numeric" value={amount} onChange={e=>setAmount(e.target.value)}/><select className={input} value={currency} onChange={e=>setCurrency(e.target.value)}>{['IDR','SAR','USD','MYR','EUR'].map(x=><option key={x}>{x}</option>)}</select><input className={input} type="date" value={due} onChange={e=>setDue(e.target.value)}/><select className={input+' sm:col-span-2'} value={every} onChange={e=>setEvery(e.target.value)}><option value="month">Bulanan</option><option value="year">Tahunan</option><option value="week">Mingguan</option></select></div><Button onClick={()=>void save()}>Tambah langganan</Button>{err&&<p className="mt-2 text-sm text-neg">{err}</p>}</Card><Card title={`Daftar pembayaran berulang · ${rows.length}`}>
 {rows.length===0?<p className="text-sm text-mute">Belum ada langganan tercatat.</p>:rows.map(r=><div key={r.id} className="flex items-center justify-between gap-3 border-t border-hair py-3"><div><b className="text-sm">{r.name}</b><p className="text-xs text-mute">Jatuh tempo {r.dueDate} · {r.every==='year'?'Tahunan':r.every==='week'?'Mingguan':r.every==='month'?'Bulanan':'Sekali'}</p></div><button className="btn btn-ghost h-9" onClick={()=>void db.bills.update(r.id,{status:r.status==='paid'?'unpaid':'paid'})}>{r.status==='paid'?'Batalkan lunas':'Tandai lunas'}</button></div>)}</Card></div>
}

export function NotesPage(){
 const [notes,setNotes]=useState<{id:string;title:string;body:string;at:number}[]>([]),[title,setTitle]=useState(''),[body,setBody]=useState('')
 useEffect(()=>{void getSetting('financeNotes',[]).then(setNotes)},[])
 const persist=async(n:any[])=>{setNotes(n);await setSetting('financeNotes',n);await db.audit.add({at:Date.now(),action:'Ubah catatan keuangan',entity:'note'})}
 return <div className="max-w-2xl"><Card title="Catatan keuangan"><input className={input} placeholder="Judul catatan" value={title} onChange={e=>setTitle(e.target.value)}/><textarea className="mt-2 min-h-28 w-full rounded-ctl border border-hair bg-canvas p-3 text-sm" placeholder="Catatan, rencana pembayaran, atau hal penting..." value={body} onChange={e=>setBody(e.target.value)}/><Button onClick={()=>{if(title.trim()||body.trim()){void persist([{id:uid(),title,body,at:Date.now()},...notes]);setTitle('');setBody('')}}}>Simpan catatan</Button></Card><Card title={`Arsip catatan · ${notes.length}`}>{notes.length===0?<p className="text-sm text-mute">Belum ada catatan.</p>:notes.map(n=><article key={n.id} className="border-t border-hair py-3"><div className="flex justify-between gap-3"><b className="text-sm">{n.title||'Tanpa judul'}</b><button className="text-xs text-neg" onClick={()=>void persist(notes.filter(x=>x.id!==n.id))}>Hapus</button></div><p className="mt-1 whitespace-pre-wrap text-sm text-mute">{n.body}</p><p className="mt-2 text-[11px] text-mute">{new Date(n.at).toLocaleString('id-ID')}</p></article>)}</Card></div>
}

export function ArchivePage(){
 const deleted=useLiveQuery(()=>db.tx.filter(t=>!!t.deleted).toArray(),[])??[]
 return <div className="max-w-2xl"><Card title="Arsip transaksi"><p className="mb-3 text-sm text-mute">Transaksi yang dihapus secara lunak dapat dipulihkan dari sini.</p>{deleted.length===0?<p className="text-sm text-mute">Arsip masih kosong.</p>:deleted.map(t=><div key={t.id} className="flex items-center justify-between border-t border-hair py-3"><div><b className="text-sm">{t.date} · {t.kind}</b><p className="text-xs text-mute">{t.note||'Tanpa catatan'} · {t.amountMinor} minor units</p></div><button className="btn btn-ghost h-9" onClick={()=>void db.tx.update(t.id,{deleted:false,updatedAt:Date.now()})}>Pulihkan</button></div>)}</Card></div>
}

export function AuditPage(){
 const logs=useLiveQuery(()=>db.audit.orderBy('at').reverse().limit(100).toArray(),[])??[]
 return <div className="max-w-2xl"><Card title="Riwayat aktivitas"><p className="mb-3 text-sm text-mute">Aktivitas yang dicatat aplikasi pada perangkat ini.</p>{logs.length===0?<p className="text-sm text-mute">Belum ada aktivitas tercatat.</p>:logs.map((x,i)=><div key={x.id??i} className="border-t border-hair py-3"><p className="text-sm font-medium">{x.action}</p><p className="text-xs text-mute">{x.entity} · {new Date(x.at).toLocaleString('id-ID')}</p></div>)}</Card></div>
}

export function IntegrityPage(){
 const [issues,setIssues]=useState<string[]|null>(null),[busy,setBusy]=useState(false)
 const run=async()=>{setBusy(true);try{setIssues(await integrityCheck())}finally{setBusy(false)}}
 return <div className="max-w-2xl"><Card title="Pemeriksaan integritas data"><p className="mb-3 text-sm text-mute">Memeriksa transaksi yatim dan nilai transaksi yang tidak valid. Pemeriksaan ini tidak mengubah data.</p><button className="btn btn-primary" disabled={busy} onClick={()=>void run()}>{busy?'Memeriksa...':'Jalankan pemeriksaan'}</button>{issues&&<div className="mt-4" role="status">{issues.length?<><b className="text-sm text-neg">Ditemukan {issues.length} masalah</b>{issues.map((x,i)=><p key={i} className="mt-2 text-sm">{x}</p>)}</>:<p className="text-sm" style={{color:'var(--pos)'}}>Tidak ditemukan masalah pada pemeriksaan dasar.</p>}</div>}</Card></div>
}
