import {createContext,useContext,useEffect,useState,type ReactNode} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {BarChart,Bar,XAxis,YAxis,Tooltip,ResponsiveContainer,LineChart,Line,PieChart,Pie,Cell,Legend,CartesianGrid} from 'recharts'
import {Pencil,Trash2,Download,RefreshCw,Plus} from 'lucide-react'
import {TatenLogo} from './TatenLogo'
import {db,uid,txHash,accountBalance,integrityCheck,getSetting,type Tx,type Bill} from './db'
import {CURRENCIES,type CurrencyCode,parseMinor,formatMoney,pct,convertMinor,installment} from './money'
export const Hide=createContext(false)
const CC=Object.keys(CURRENCIES) as CurrencyCode[]
const today=()=>new Date().toLocaleDateString('sv-SE')
const ago=(i:number)=>{const x=new Date();x.setDate(1);x.setMonth(x.getMonth()-i);return x.toLocaleDateString('sv-SE').slice(0,7)}
const addMonth=(d:string)=>{const x=new Date(d+'T00:00:00');x.setMonth(x.getMonth()+1);return x.toLocaleDateString('sv-SE')}
export async function runRecurring(){const t=today()
  for(const r of await db.recurring.filter(x=>x.active&&x.next<=t).toArray()){let n=r.next;const step=(date:string)=>{const d=new Date(date+'T12:00:00');if(r.every==='day')d.setDate(d.getDate()+1);if(r.every==='week')d.setDate(d.getDate()+7);if(r.every==='month')d.setMonth(d.getMonth()+1);if(r.every==='year')d.setFullYear(d.getFullYear()+1);return d.toLocaleDateString('sv-SE')}
    while(n<=t){const x={...r.template,id:uid(),date:n,hash:'',recurringId:r.id,createdAt:Date.now(),updatedAt:Date.now()} as Tx;x.hash=txHash(x);await db.tx.add(x);n=step(n)}
    await db.recurring.update(r.id,{next:n})}}
const shiftDate=(date:string,unit:'day'|'week'|'month'|'year')=>{const [yy,mm,dd]=date.split('-').map(Number),d=new Date(yy,mm-1,dd,12);if(unit==='day')d.setDate(d.getDate()+1);if(unit==='week')d.setDate(d.getDate()+7);if(unit==='month'){const day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+1);d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()))}if(unit==='year'){const month=d.getMonth(),day=d.getDate();d.setFullYear(d.getFullYear()+1);if(d.getMonth()!==month)d.setDate(0);else if(d.getDate()!==day)d.setDate(0)}return d.toLocaleDateString('sv-SE')}
export async function remind(){if(!('Notification' in window)||Notification.permission!=='granted')return
  const now=today(),bills=await db.bills.filter(x=>x.status!=='paid').toArray(),due:Bill[]=[]
  for(const b of bills){const lead=Math.max(0,Math.min(30,b.reminderDays??3)),limit=new Date(Date.now()+lead*864e5).toLocaleDateString('sv-SE')
    const elapsed=!b.lastReminderDate||(b.reminderEvery==='day'?b.lastReminderDate<now:b.reminderEvery==='week'?Date.now()-new Date(b.lastReminderDate+'T00:00:00').getTime()>=7*864e5:Date.now()-new Date(b.lastReminderDate+'T00:00:00').getTime()>=30*864e5)
    if(b.dueDate<=limit&&elapsed)due.push(b)}
  if(due.length){new Notification('TATEN · Pengingat tagihan',{body:due.slice(0,4).map(b=>`${b.name}: ${b.dueDate}`).join(' · '),icon:'icon-192.png'});await db.transaction('rw',db.bills,async()=>{for(const b of due)await db.bills.update(b.id,{lastReminderDate:now})})}}
const sum=(a:number[])=>a.reduce((x,y)=>x+y,0)
const inp='h-11 w-full rounded-ctl border border-hair bg-canvas px-3 text-base'
const CATS={income:['Gaji','Bonus','THR','Bisnis','Komisi','Hadiah','Dividen','Hasil investasi','Pendapatan sewa','Penjualan barang','Transfer masuk','Pemasukan lainnya'],
 expense:['Makanan dan minuman','Transportasi','Belanja','Rumah tangga','Pendidikan','Kesehatan','Hiburan dan game','Listrik','Air','Internet','Apartemen','Babysitter','Setoran rutin','Cicilan','Pajak','Gaji pegawai','Langganan','Administrasi','Donasi','Pengeluaran lainnya']}
const Box=({t,children}:{t:string;children:ReactNode})=><section className="card mb-4 p-5"><h2 className="mb-3 text-sm font-semibold">{t}</h2>{children}</section>
const Meter=({l,p,s}:{l:string;p:number;s:string})=><div className="py-2"><div className="flex justify-between text-sm"><span>{l}</span><span className="num text-mute">{s}</span></div><div className="mt-1 h-1.5 rounded-full" style={{background:'var(--hair)'}}><div className="h-full rounded-full" style={{width:p+'%',background:p>=100&&l.startsWith('Anggaran')?'var(--neg)':'var(--accent)'}}/></div></div>
const Err=({m}:{m:string})=><p className="mt-2 text-sm text-neg" role="alert">{m}</p>
const Sel=({v,set,o}:{v:string;set:(s:string)=>void;o:string[]})=><select className={inp} value={v} onChange={e=>set(e.target.value)}>{o.map(x=><option key={x}>{x}</option>)}</select>

function useBase(){
  const rates:any[]=useLiveQuery(()=>db.rates.toArray(),[])??[]
  const base=(useLiveQuery(()=>getSetting<string>('base','IDR'),[])??'IDR') as CurrencyCode
  const toBase=(m:number,c:CurrencyCode)=>{if(c===base)return m;const r=rates.find(x=>x.quote===c);return r?convertMinor(m,c,base,r.rate):m}
  return {base,rates,toBase}
}
type F={k:string;l:string;t:'text'|'money'|'date'|'select';o?:string[]}
function Crud({title,table,fields,init={},extra}:{title:string;table:any;fields:F[];init?:object;extra?:(r:any)=>ReactNode}){
  const h=useContext(Hide),rows:any[]=useLiveQuery(()=>table.toArray(),[table])??[]
  const [f,setF]=useState<Record<string,string>>({cur:'IDR'}),[err,setErr]=useState(''),[eid,setEid]=useState('')
  const save=async()=>{
    const cur=(f.cur||'IDR') as CurrencyCode,o:any={id:uid(),currency:cur,createdAt:Date.now(),...init}
    for(const x of fields){const v=(f[x.k]??'').trim()
      if(x.t==='money'){const m=parseMinor(v||'0',cur);if(m===null)return setErr(`${x.l} tidak valid`);o[x.k]=m}
      else if(x.t==='select')o[x.k]=v||x.o![0]
      else{if(x===fields[0]&&!v)return setErr(`${x.l} wajib diisi`);o[x.k]=v}}
    if(eid){delete o.id;delete o.createdAt;Object.keys(init).forEach(k=>delete o[k]);await table.update(eid,o);setEid('')}else await table.add(o)
    setF({cur});setErr('')}
  const edit=(r:any)=>{const d=CURRENCIES[r.currency as CurrencyCode].d,o:Record<string,string>={cur:r.currency};fields.forEach(x=>{o[x.k]=x.t==='money'?(r[x.k]/10**d).toFixed(d):String(r[x.k]??'')});setF(o);setEid(r.id)}
  return (<Box t={title}><div className="grid gap-2 sm:grid-cols-2">
    {fields.map(x=><label key={x.k} className="text-xs text-mute">{x.l}
      {x.t==='select'?<Sel v={f[x.k]??x.o![0]!} set={v=>setF(p=>({...p,[x.k]:v}))} o={x.o!}/>:
       <input className={inp+' mt-1'} type={x.t==='date'?'date':'text'} inputMode={x.t==='money'?'decimal':undefined} value={f[x.k]??''} onChange={e=>setF(p=>({...p,[x.k]:e.target.value}))}/>}</label>)}
    {fields.some(x=>x.t==='money')&&<label className="text-xs text-mute">Mata uang<Sel v={f.cur||'IDR'} set={v=>setF(p=>({...p,cur:v}))} o={CC}/></label>}</div>
    <button className="btn btn-primary mt-3" onClick={save}><Plus size={18} strokeWidth={1.75}/>{eid?'Simpan perubahan':'Tambah'}</button>{eid&&<button className="btn btn-ghost ml-2 mt-3" onClick={()=>{setEid('');setF({cur:'IDR'});setErr('')}}>Batal</button>}{err&&<Err m={err}/>}
    <div className="mt-3">{rows.length===0&&<p className="text-sm text-mute">Belum ada data.</p>}
    {rows.map(r=><div key={r.id} className="flex items-center justify-between gap-3 border-t border-hair py-3 text-sm">
      <div className="min-w-0"><div className="truncate font-medium">{r[fields[0]!.k]}</div>
        <div className="num text-mute">{fields.slice(1).map(x=>x.t==='money'?formatMoney(r[x.k],r.currency,{hidden:h}):r[x.k]).filter(Boolean).join(' · ')}</div>{extra?.(r)}</div>
      <div className="flex gap-4"><button aria-label="Ubah" onClick={()=>edit(r)}><Pencil size={18} strokeWidth={1.75}/></button><button aria-label="Hapus" onClick={()=>confirm('Hapus data ini?')&&table.delete(r.id)}><Trash2 size={18} strokeWidth={1.75}/></button></div></div>)}</div></Box>)
}
function Bal({a}:{a:any}){const h=useContext(Hide),b=useLiveQuery(()=>accountBalance(a),[a.id,a.openingMinor]);return <div className="num">{b==null?'':formatMoney(b,a.currency,{hidden:h})}</div>}

export function Home({go}:{go:(p:string)=>void}){
  const h=useContext(Hide),{base,toBase}=useBase()
  useEffect(()=>{void runRecurring()},[])
  const [per,setPer]=useState('month')
  const d=useLiveQuery(async()=>({bal:await Promise.all((await db.accounts.toArray()).map(async a=>({c:a.currency,m:await accountBalance(a)}))),
    tx:await db.tx.filter(t=>!t.deleted&&t.kind!=='transfer').toArray(),goals:await db.goals.toArray(),assets:await db.assets.toArray(),inv:await db.investments.toArray(),debts:await db.debts.toArray(),bills:await db.bills.toArray(),budgets:await db.budgets.toArray()}),[])
  if(!d) return null
  const ym=ago(0),fm=(m:number)=>formatMoney(m,base,{hidden:h})
  const wk=new Date(Date.now()-6*864e5).toLocaleDateString('sv-SE'),inP=(x:string)=>per==='day'?x===today():per==='week'?x>=wk&&x<=today():per==='year'?x.startsWith(ym.slice(0,4)):x.startsWith(ym)
  const pe=(k:string)=>sum(d.tx.filter(t=>t.kind===k&&inP(t.date)).map(t=>toBase(t.amountMinor,t.currency)))
  const mo=(k:string,m:string)=>sum(d.tx.filter(t=>t.kind===k&&t.date.startsWith(m)).map(t=>toBase(t.amountMinor,t.currency)))
  const saldo=sum(d.bal.map(b=>toBase(b.m,b.c))),sav=sum(d.goals.map(g=>toBase(g.savedMinor,g.currency)))
  const aset=sum(d.assets.map(a=>toBase(a.valueMinor,a.currency)))+sum(d.inv.map(a=>toBase(a.valueMinor,a.currency)))
  const rem=(dir:string)=>sum(d.debts.filter(x=>x.direction===dir).map(x=>toBase(x.principalMinor-x.paidMinor,x.currency)))
  const cards:[string,number][]=[['Kekayaan bersih',saldo+aset+rem('owed')-rem('owe')],['Total saldo',saldo],['Pemasukan',pe('income')],['Pengeluaran',pe('expense')],['Tabungan',sav],['Total aset',aset],['Total utang',rem('owe')]]
  const dm=10**CURRENCIES[base].d,data=[5,4,3,2,1,0].map(i=>{const m=ago(i);return {m:m.slice(5),Masuk:Math.round(mo('income',m)/dm),Keluar:Math.round(mo('expense',m)/dm)}})
  const bills=d.bills.filter(b=>b.status!=='paid').sort((a,b)=>a.dueDate.localeCompare(b.dueDate)).slice(0,3)
  return (<div className="max-w-3xl"><div className="mb-3 flex gap-2" role="group" aria-label="Periode">{[['day','Hari ini'],['week','7 hari'],['month','Bulan ini'],['year','Tahun ini']].map(([k,l])=><button key={k} aria-pressed={per===k} onClick={()=>setPer(k!)} className="btn btn-ghost h-9 flex-1 px-2 text-xs" style={per===k?{borderColor:'var(--accent)',color:'var(--accent)'}:undefined}>{l}</button>)}</div>
    <div className="grid grid-cols-2 gap-3">{cards.map(([l,v],i)=><div key={l} className={'card '+(i===0?'col-span-2 p-5':'p-4')}><div className="text-xs text-mute">{l}</div><div className={'num mt-1 font-semibold '+(i===0?'text-3xl tracking-tight':'text-base')}>{fm(v)}</div></div>)}</div>
    <div className="card mt-4 p-4"><div className="mb-2 text-sm font-semibold">Pemasukan & pengeluaran, 6 bulan</div>
      {d.tx.length===0?<p className="text-sm text-mute">Catat transaksi pertama untuk melihat grafik.</p>:
      <ResponsiveContainer width="100%" height={180}><BarChart data={data}><XAxis dataKey="m" tickLine={false} axisLine={false}/><Tooltip/><Bar dataKey="Masuk" fill="var(--accent)" radius={4}/><Bar dataKey="Keluar" fill="var(--mute)" radius={4}/></BarChart></ResponsiveContainer>}</div>
    {(d.budgets.length>0||d.goals.length>0)&&<div className="card mt-4 p-4"><div className="text-sm font-semibold">Anggaran & target</div>{d.budgets.map(b=>{const used=sum(d.tx.filter(t=>t.kind==='expense'&&t.categoryId===b.categoryId&&t.currency===b.currency&&t.date.startsWith(ym)).map(t=>t.amountMinor)),p=pct(used,b.limitMinor,[0,100]);return <Meter key={b.id} l={`Anggaran ${b.categoryId}`} p={p} s={`${formatMoney(Math.max(0,b.limitMinor-used),b.currency,{hidden:h})} tersisa`}/>})}
      {d.goals.map(g=>{const p=pct(g.savedMinor,g.targetMinor,[0,100]);return <Meter key={g.id} l={g.name} p={p} s={`${p}%`}/>})}</div>}
    <div className="card mt-4 p-4"><div className="mb-2 text-sm font-semibold">Tagihan mendatang</div>{bills.length===0&&<p className="text-sm text-mute">Tidak ada tagihan.</p>}
      {bills.map(b=><div key={b.id} className="flex justify-between py-1 text-sm"><span>{b.name}</span><span className="num text-mute">{b.dueDate}</span></div>)}</div>
    <button className="btn btn-primary fixed bottom-24 right-4 shadow-none lg:bottom-8 lg:right-8" onClick={()=>go('tx')}><Plus size={18} strokeWidth={1.75}/>Catat</button></div>)
}
export function Transactions(){
  const h=useContext(Hide),accs:any[]=useLiveQuery(()=>db.accounts.filter(a=>!a.archived).toArray(),[])??[]
  const txs:any[]=useLiveQuery(()=>db.tx.orderBy('date').reverse().filter(t=>!t.deleted).limit(100).toArray(),[])??[]
  const rec:any[]=useLiveQuery(()=>db.recurring.filter(r=>r.active).toArray(),[])??[]
  const [f,setF]=useState({kind:'expense',acc:'',cat:'',amt:'',date:today(),note:'',q:'',rep:''}),[err,setErr]=useState('')
  const set=(k:string,v:string)=>setF(p=>({...p,[k]:v}))
  if(!accs.length) return <p className="text-sm text-mute">Tambahkan rekening dulu di menu Dompet.</p>
  const kind=f.kind as 'income'|'expense'
  const save=async()=>{
    const a=accs.find(x=>x.id===f.acc)??accs[0],m=parseMinor(f.amt,a.currency)
    if(!m||m<=0) return setErr('Jumlah tidak valid')
    const t:Tx={id:uid(),kind,accountId:a.id,categoryId:f.cat||CATS[kind][0],amountMinor:m,currency:a.currency,date:f.date,note:f.note,hash:'',createdAt:Date.now(),updatedAt:Date.now()}
    t.hash=txHash(t)
    if(await db.tx.where('hash').equals(t.hash).filter(x=>!x.deleted).count()&&!confirm('Transaksi serupa sudah ada. Tetap simpan?')) return
    await db.tx.add(t)
    if(f.rep) await db.recurring.add({id:uid(),template:{kind,accountId:a.id,categoryId:t.categoryId,amountMinor:m,currency:a.currency,note:f.note},every:'month',next:addMonth(f.date),active:true} as any)
    set('amt','');set('note','');setErr('')
    if(kind==='expense'){const b=await db.budgets.filter(x=>x.categoryId===t.categoryId&&x.currency===t.currency).first()
      if(b){const used=sum((await db.tx.filter(x=>!x.deleted&&x.kind==='expense'&&x.categoryId===t.categoryId&&x.date.startsWith(t.date.slice(0,7))).toArray()).map(x=>x.amountMinor))
        if(used>b.limitMinor) setErr('Peringatan: anggaran kategori ini terlampaui.'); else if(pct(used,b.limitMinor)>=80) setErr('Peringatan: anggaran kategori hampir habis.')}}}
  const list=txs.filter(t=>!f.q||`${t.categoryId} ${t.note}`.toLowerCase().includes(f.q.toLowerCase()))
  return (<div className="max-w-xl"><Box t="Catat transaksi"><div className="grid gap-2 sm:grid-cols-2">
    <Sel v={f.kind} set={v=>setF(p=>({...p,kind:v,cat:''}))} o={['expense','income']}/>
    <select className={inp} value={f.acc||accs[0].id} onChange={e=>set('acc',e.target.value)}>{accs.map(a=><option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}</select>
    <Sel v={f.cat||CATS[kind][0]!} set={v=>set('cat',v)} o={CATS[kind]}/>
    <input className={inp} inputMode="decimal" placeholder="Jumlah" value={f.amt} onChange={e=>set('amt',e.target.value)}/>
    <input className={inp} type="date" value={f.date} onChange={e=>set('date',e.target.value)}/>
    <input className={inp} placeholder="Catatan" value={f.note} onChange={e=>set('note',e.target.value)}/>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.rep==='1'} onChange={e=>set('rep',e.target.checked?'1':'')}/>Ulangi tiap bulan</label></div>
    <button className="btn btn-primary mt-3" onClick={save}>Simpan</button>{err&&<Err m={err}/>}</Box>
    {rec.length>0&&<Box t="Transaksi berulang">{rec.map(r=><div key={r.id} className="flex items-center justify-between gap-2 py-1 text-sm"><span className="num">{r.template.categoryId} · {formatMoney(r.template.amountMinor,r.template.currency,{hidden:h})} · berikutnya {r.next}</span><button className="text-neg" onClick={()=>db.recurring.update(r.id,{active:false})}>Hentikan</button></div>)}</Box>}
    <input className={inp+' mb-3'} placeholder="Cari transaksi" value={f.q} onChange={e=>set('q',e.target.value)}/>
    {list.length===0&&<p className="text-sm text-mute">Belum ada transaksi.</p>}
    {list.map(t=><div key={t.id} className="card mb-2 flex items-center justify-between p-3 text-sm"><div><div className="font-medium">{t.categoryId}</div><div className="text-mute">{t.date}{t.note?` · ${t.note}`:''}{t.kind==='transfer'?' · transfer':''}</div></div>
      <div className="flex items-center gap-3"><span className="num" style={{color:t.kind==='income'?'var(--pos)':undefined}}>{formatMoney(t.kind==='income'?t.amountMinor:-t.amountMinor,t.currency,{hidden:h})}</span>
      <button aria-label="Hapus" onClick={()=>confirm('Hapus transaksi ini?')&&db.tx.update(t.id,{deleted:true})}><Trash2 size={18} strokeWidth={1.75}/></button></div></div>)}</div>)
}
export function Wallets(){
  const {base,rates}=useBase(),accs:any[]=useLiveQuery(()=>db.accounts.filter(a=>!a.archived).toArray(),[])??[]
  const [t,setT]=useState({from:'',to:'',amt:''}),[m,setM]=useState({c:'USD',r:''}),[msg,setMsg]=useState('')
  const last=Math.max(0,...rates.map(r=>r.at))
  const refresh=async()=>{try{const j=await (await fetch(`https://open.er-api.com/v6/latest/${base}`)).json(),now=Date.now()
    await db.rates.bulkPut(CC.filter(c=>c!==base&&j.rates?.[c]).map(c=>({id:c,base,quote:c,rate:1/j.rates[c],at:now,manual:false})));setMsg('Kurs diperbarui.')}catch{setMsg('Gagal memperbarui kurs. Memakai kurs tersimpan terakhir.')}}
  const manual=async()=>{const r=Number(m.r.replace(',','.'));if(!(r>0))return setMsg('Kurs tidak valid.');await db.rates.put({id:m.c,base,quote:m.c as CurrencyCode,rate:r,at:Date.now(),manual:true});setMsg('Kurs manual disimpan.')}
  const transfer=async()=>{const a=accs.find(x=>x.id===(t.from||accs[0]?.id)),b=accs.find(x=>x.id===(t.to||accs[1]?.id))
    if(!a||!b||a.id===b.id)return setMsg('Pilih dua rekening berbeda.');if(a.currency!==b.currency)return setMsg('Transfer antar mata uang berbeda belum didukung.')
    const v=parseMinor(t.amt,a.currency);if(!v||v<=0)return setMsg('Jumlah tidak valid.')
    const x:Tx={id:uid(),kind:'transfer',accountId:a.id,toAccountId:b.id,categoryId:'Transfer',amountMinor:v,currency:a.currency,date:today(),hash:'',createdAt:Date.now(),updatedAt:Date.now()};x.hash=txHash(x)
    await db.tx.add(x);setT({...t,amt:''});setMsg('Transfer dicatat.')}
  return (<div className="max-w-xl"><Crud title="Rekening & dompet" table={db.accounts} init={{archived:false}} extra={r=><Bal a={r}/>}
    fields={[{k:'name',l:'Nama',t:'text'},{k:'type',l:'Jenis',t:'select',o:['bank','cash','ewallet','savings','business','debit','credit']},{k:'openingMinor',l:'Saldo awal',t:'money'}]}/>
    {accs.length>1&&<Box t="Transfer antar rekening"><div className="grid gap-2 sm:grid-cols-3">
      <select className={inp} value={t.from||accs[0].id} onChange={e=>setT({...t,from:e.target.value})}>{accs.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select>
      <select className={inp} value={t.to||accs[1].id} onChange={e=>setT({...t,to:e.target.value})}>{accs.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select>
      <input className={inp} inputMode="decimal" placeholder="Jumlah" value={t.amt} onChange={e=>setT({...t,amt:e.target.value})}/></div><button className="btn btn-primary mt-3" onClick={transfer}>Transfer</button></Box>}
    <Box t={`Kurs terhadap ${base}`}><button className="btn btn-ghost" onClick={refresh}><RefreshCw size={18} strokeWidth={1.75}/>Perbarui kurs</button>
      <p className="mt-2 text-xs text-mute">{last?`Terakhir diperbarui ${new Date(last).toLocaleString('id-ID')}`:'Belum ada kurs tersimpan.'}</p>
      <div className="mt-3 flex gap-2"><Sel v={m.c} set={c=>setM({...m,c})} o={CC.filter(c=>c!==base)}/><input className={inp} inputMode="decimal" placeholder={`${base} per 1 ${m.c}`} value={m.r} onChange={e=>setM({...m,r:e.target.value})}/><button className="btn btn-ghost" onClick={manual}>Simpan</button></div>
      {rates.map(r=><div key={r.id} className="num flex justify-between py-1 text-sm"><span>1 {r.quote}</span><span>{formatMoney(Math.round(r.rate*10**CURRENCIES[base].d),base)}{r.manual?' (manual)':''}</span></div>)}
      {msg&&<p className="mt-2 text-sm text-mute" role="status">{msg}</p>}</Box></div>)
}
function BillsManager(){
  const h=useContext(Hide),rows:Bill[]=useLiveQuery(()=>db.bills.orderBy('dueDate').toArray(),[])??[]
  const [f,setF]=useState({name:'',amount:'',currency:'IDR',dueDate:today(),every:'month',reminderEvery:'week',reminderDays:'3'}),[msg,setMsg]=useState('')
  const save=async()=>{const amount=parseMinor(f.amount,f.currency as CurrencyCode);if(!f.name.trim()||!f.dueDate||!amount||amount<=0)return setMsg('Nama, tanggal, dan jumlah tagihan wajib diisi dengan benar.')
    await db.bills.add({id:uid(),name:f.name.trim(),amountMinor:amount,currency:f.currency as CurrencyCode,dueDate:f.dueDate,every:f.every as Bill['every'],reminderEvery:f.reminderEvery as Bill['reminderEvery'],reminderDays:Number(f.reminderDays),status:'unpaid'});setF(p=>({...p,name:'',amount:''}));setMsg('Tagihan berhasil ditambahkan.')}
  const paid=async(b:Bill)=>{if(b.every&&b.every!=='none'){await db.bills.update(b.id,{dueDate:shiftDate(b.dueDate,b.every),status:'unpaid',lastReminderDate:undefined})}else await db.bills.update(b.id,{status:'paid'})}
  const dueLabel=(b:Bill)=>b.dueDate<today()?'Terlambat':b.dueDate===today()?'Jatuh tempo hari ini':`Jatuh tempo ${b.dueDate}`
  return <Box t="Pengingat & tagihan"><p className="mb-3 text-xs text-mute">Contoh: listrik, apartemen, babysitter, air, internet, cicilan, dan setoran rutin.</p>
    <div className="grid gap-2 sm:grid-cols-2"><label className="text-xs text-mute">Nama tagihan<input className={inp+' mt-1'} placeholder="Contoh: Listrik" value={f.name} onChange={e=>setF({...f,name:e.target.value})}/></label>
      <label className="text-xs text-mute">Jumlah<input className={inp+' mt-1'} inputMode="decimal" placeholder="Jumlah" value={f.amount} onChange={e=>setF({...f,amount:e.target.value})}/></label>
      <label className="text-xs text-mute">Mata uang<Sel v={f.currency} set={currency=>setF({...f,currency})} o={CC}/></label>
      <label className="text-xs text-mute">Jatuh tempo<input className={inp+' mt-1'} type="date" value={f.dueDate} onChange={e=>setF({...f,dueDate:e.target.value})}/></label>
      <label className="text-xs text-mute">Tagihan berulang<Sel v={f.every} set={every=>setF({...f,every})} o={['none','day','week','month','year']}/></label>
      <label className="text-xs text-mute">Frekuensi pengingat<Sel v={f.reminderEvery} set={reminderEvery=>setF({...f,reminderEvery})} o={['day','week','month']}/></label>
      <label className="text-xs text-mute">Ingatkan sebelum jatuh tempo (hari)<input className={inp+' mt-1'} type="number" min="0" max="30" value={f.reminderDays} onChange={e=>setF({...f,reminderDays:e.target.value})}/></label></div>
    <button className="btn btn-primary mt-3" onClick={save}><Plus size={18}/>Tambah pengingat</button>{msg&&<p className="mt-2 text-xs text-mute" role="status">{msg}</p>}
    <div className="mt-3">{rows.length===0&&<p className="text-sm text-mute">Belum ada tagihan yang disimpan.</p>}{rows.map(b=><div key={b.id} className="border-t border-hair py-3"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><b className="text-sm">{b.name}</b><div className="num text-sm text-mute">{formatMoney(b.amountMinor,b.currency,{hidden:h})} · {dueLabel(b)}</div><div className="text-xs text-mute">Berulang: {!b.every||b.every==='none'?'Tidak':b.every==='day'?'Harian':b.every==='week'?'Mingguan':b.every==='month'?'Bulanan':'Tahunan'} · Pengingat {b.reminderEvery==='day'?'harian':b.reminderEvery==='week'?'mingguan':'bulanan'}</div></div><div className="flex shrink-0 gap-2"><button className="btn btn-ghost h-9 px-3 text-xs" onClick={()=>void paid(b)}>{b.every&&b.every!=='none'?'Sudah dibayar':'Lunas'}</button><button aria-label="Hapus tagihan" className="text-neg" onClick={()=>confirm('Hapus tagihan ini?')&&db.bills.delete(b.id)}><Trash2 size={18}/></button></div></div></div>)}</div>
    <p className="mt-2 text-xs text-mute">Catatan: notifikasi lokal diperiksa saat aplikasi dibuka atau kembali aktif. Browser/HP tidak menjamin pengingat berjalan saat aplikasi benar-benar ditutup.</p>
  </Box>
}

export function Planning(){return (<div className="max-w-xl">
  <Crud title="Anggaran" table={db.budgets} fields={[{k:'categoryId',l:'Kategori',t:'select',o:CATS.expense},{k:'period',l:'Periode',t:'select',o:['month','week','day','year']},{k:'limitMinor',l:'Batas',t:'money'},{k:'start',l:'Mulai',t:'date'}]}/>
  <Crud title="Tabungan & target" table={db.goals} fields={[{k:'name',l:'Nama target',t:'text'},{k:'kind',l:'Jenis',t:'select',o:['Dana darurat','Pendidikan','Rumah','Kendaraan','Liburan','Barang','Khusus']},{k:'targetMinor',l:'Target',t:'money'},{k:'savedMinor',l:'Terkumpul',t:'money'},{k:'deadline',l:'Tenggat',t:'date'}]}
    extra={r=><div className="num text-mute">{pct(r.savedMinor,r.targetMinor,[0,100])}% tercapai</div>}/>
  <BillsManager/>
  <Crud title="Utang & piutang" table={db.debts} fields={[{k:'party',l:'Pihak terkait',t:'text'},{k:'direction',l:'Jenis',t:'select',o:['owe','owed']},{k:'principalMinor',l:'Jumlah pinjaman',t:'money'},{k:'paidMinor',l:'Sudah dibayar',t:'money'},{k:'date',l:'Tanggal',t:'date'},{k:'due',l:'Jatuh tempo',t:'date'}]}/></div>)}
export function Assets(){return (<div className="max-w-xl">
  <Crud title="Aset" table={db.assets} init={{history:[]}} fields={[{k:'name',l:'Nama aset',t:'text'},{k:'kind',l:'Jenis',t:'select',o:['Rumah','Tanah','Properti','Kendaraan','Emas','Deposito','Investasi','Barang berharga']},{k:'valueMinor',l:'Nilai',t:'money'}]}/>
  <Crud title="Investasi (pencatatan)" table={db.investments} init={{lots:[]}} fields={[{k:'name',l:'Nama',t:'text'},{k:'kind',l:'Jenis',t:'select',o:['Saham','Reksa dana','Obligasi','Emas','Deposito','Lainnya']},{k:'costMinor',l:'Modal awal',t:'money'},{k:'valueMinor',l:'Nilai saat ini',t:'money'}]}
    extra={r=><div className="num text-mute">Untung/rugi {formatMoney(r.valueMinor-r.costMinor,r.currency,{sign:true})} ({pct(r.valueMinor-r.costMinor,r.costMinor)}%)</div>}/></div>)}
export function CalendarPage(){
  const ym=ago(0),tx:any[]=useLiveQuery(()=>db.tx.filter(t=>!t.deleted).toArray(),[])??[],bills:any[]=useLiveQuery(()=>db.bills.toArray(),[])??[]
  const ev:Record<string,string[]>={}
  tx.filter(t=>t.date.startsWith(ym)).forEach(t=>(ev[t.date]??=[]).push(`${t.kind==='income'?'Masuk':t.kind==='expense'?'Keluar':'Transfer'}: ${t.categoryId} ${formatMoney(t.amountMinor,t.currency)}`))
  bills.filter(b=>b.dueDate.startsWith(ym)).forEach(b=>(ev[b.dueDate]??=[]).push(`Tagihan: ${b.name} (${b.status})`))
  const days=Object.keys(ev).sort()
  return (<div className="max-w-xl"><p className="mb-3 text-sm text-mute">Bulan {ym}</p>{days.length===0&&<p className="text-sm text-mute">Belum ada kegiatan bulan ini.</p>}
    {days.map(d=><div key={d} className="card mb-2 p-3 text-sm"><div className="num font-medium">{d}</div>{ev[d]!.map((e,i)=><div key={i} className="text-mute">{e}</div>)}</div>)}</div>)
}
export function Analytics(){
  const {base,toBase}=useBase(),fm=(m:number)=>formatMoney(Math.round(m),base)
  const tx:any[]=useLiveQuery(()=>db.tx.filter(t=>!t.deleted&&t.kind!=='transfer').toArray(),[])??[]
  const debts:any[]=useLiveQuery(()=>db.debts.toArray(),[])??[],assets:any[]=useLiveQuery(()=>db.assets.toArray(),[])??[]
  const goals:any[]=useLiveQuery(()=>db.goals.toArray(),[])??[]
  const [period,setPeriod]=useState<'month'|'year'>('month'),[year,setYear]=useState(String(new Date().getFullYear())),[month,setMonth]=useState(ago(0).slice(5))
  const [chart,setChart]=useState<'bar'|'line'|'pie'>('bar')
  const yearOptions=Array.from(new Set([String(new Date().getFullYear()),...tx.map(t=>t.date.slice(0,4))])).sort().reverse()
  const selectedPrefix=period==='month'?`${year}-${month}`:year
  const filtered=tx.filter(t=>t.date.startsWith(selectedPrefix))
  const buckets=period==='year'?Array.from({length:12},(_,i)=>({key:`${year}-${String(i+1).padStart(2,'0')}`,label:new Date(Number(year),i,1).toLocaleDateString('id-ID',{month:'short'} )})):Array.from({length:new Date(Number(year),Number(month),0).getDate()},(_,i)=>({key:`${year}-${month}-${String(i+1).padStart(2,'0')}`,label:String(i+1)}))
  const data=buckets.map(b=>{const list=filtered.filter(t=>t.date.startsWith(b.key));return {label:b.label,Masuk:sum(list.filter(t=>t.kind==='income').map(t=>toBase(t.amountMinor,t.currency))),Keluar:sum(list.filter(t=>t.kind==='expense').map(t=>toBase(t.amountMinor,t.currency)))}})
  const inc=sum(data.map(x=>x.Masuk)),exp=sum(data.map(x=>x.Keluar)),net=inc-exp,rate=inc?Math.round(net/inc*100):0
  const categoryTotals=(kind:'income'|'expense')=>{const out:Record<string,number>={};filtered.filter(t=>t.kind===kind).forEach(t=>{const k=t.categoryId||'Lainnya';out[k]=(out[k]||0)+toBase(t.amountMinor,t.currency)});return Object.entries(out).map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value)}
  const incomeCats=categoryTotals('income'),expenseCats=categoryTotals('expense')
  const debt=sum(debts.filter(x=>x.direction==='owe').map(x=>toBase(x.principalMinor-x.paidMinor,x.currency))),aset=sum(assets.map(a=>toBase(a.valueMinor,a.currency)))
  const savingsRate=inc?Math.max(0,Math.min(100,Math.round(net/inc*100))):0, debtRatio=aset?Math.min(100,Math.round(debt/aset*100)):debt?100:0
  const score=Math.max(0,Math.min(100,Math.round(savingsRate*.7+(100-debtRatio)*.3)))
  const avg3=sum([1,2,3].map(i=>sum(tx.filter(t=>t.kind==='expense'&&t.date.startsWith(ago(i))).map(t=>toBase(t.amountMinor,t.currency)))))/3
  const ef=sum(goals.filter(g=>g.kind==='Dana darurat').map(g=>toBase(g.savedMinor,g.currency)))
  const colors=['var(--accent)','#64748b','#d97706','#0d9488','#8b5cf6','#db2777','#2563eb','#65a30d']
  const chartBody=chart==='bar'?<BarChart data={data}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--hair)"/><XAxis dataKey="label" tickLine={false} axisLine={false}/><YAxis hide/><Tooltip formatter={(v:any)=>fm(Number(v))}/><Legend/><Bar dataKey="Masuk" fill="var(--accent)" radius={[4,4,0,0]}/><Bar dataKey="Keluar" fill="#94a3b8" radius={[4,4,0,0]}/></BarChart>:chart==='line'?<LineChart data={data}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--hair)"/><XAxis dataKey="label" tickLine={false} axisLine={false}/><YAxis hide/><Tooltip formatter={(v:any)=>fm(Number(v))}/><Legend/><Line type="monotone" dataKey="Masuk" stroke="var(--accent)" strokeWidth={2} dot={false}/><Line type="monotone" dataKey="Keluar" stroke="#94a3b8" strokeWidth={2} dot={false}/></LineChart>:<PieChart><Tooltip formatter={(v:any)=>fm(Number(v))}/><Legend/><Pie data={data.flatMap(x=>[{name:`Masuk ${x.label}`,value:x.Masuk},{name:`Keluar ${x.label}`,value:x.Keluar}]).filter(x=>x.value>0)} dataKey="value" nameKey="name" outerRadius={82} label>{data.flatMap(x=>[{name:`Masuk ${x.label}`,value:x.Masuk},{name:`Keluar ${x.label}`,value:x.Keluar}]).filter(x=>x.value>0).map((_,i)=><Cell key={i} fill={colors[i%colors.length]}/>)}</Pie></PieChart>
  return (<div className="max-w-3xl">
    <Box t="Ringkasan periode"><div className="flex gap-2"><button className="btn btn-ghost flex-1" onClick={()=>setPeriod('month')} style={period==='month'?{borderColor:'var(--accent)',color:'var(--accent)'}:undefined}>Bulanan</button><button className="btn btn-ghost flex-1" onClick={()=>setPeriod('year')} style={period==='year'?{borderColor:'var(--accent)',color:'var(--accent)'}:undefined}>Tahunan</button></div>
      <div className="mt-3 grid grid-cols-2 gap-2"><select className={inp} value={year} onChange={e=>setYear(e.target.value)}>{yearOptions.map(y=><option key={y}>{y}</option>)}</select>{period==='month'&&<select className={inp} value={month} onChange={e=>setMonth(e.target.value)}>{Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0')).map(m=><option key={m} value={m}>{new Date(2000,Number(m)-1,1).toLocaleDateString('id-ID',{month:'long'})}</option>)}</select>}</div>
      <div className="mt-4 grid grid-cols-3 gap-2"><div><div className="text-xs text-mute">Pemasukan</div><div className="num text-sm font-semibold">{fm(inc)}</div></div><div><div className="text-xs text-mute">Pengeluaran</div><div className="num text-sm font-semibold">{fm(exp)}</div></div><div><div className="text-xs text-mute">Selisih</div><div className="num text-sm font-semibold" style={{color:net>=0?'var(--pos)':'var(--neg)'}}>{fm(net)}</div></div></div>
    </Box>
    <Box t={`Grafik pemasukan & pengeluaran · ${period==='year'?'per bulan':'per hari'}`}><div className="mb-3 flex gap-2">{(['bar','line','pie'] as const).map(x=><button key={x} className="btn btn-ghost h-9 flex-1 text-xs" onClick={()=>setChart(x)} style={chart===x?{borderColor:'var(--accent)',color:'var(--accent)'}:undefined}>{x==='bar'?'Batang':x==='line'?'Garis':'Lingkaran'}</button>)}</div>
      {filtered.length?<ResponsiveContainer width="100%" height={250}>{chartBody}</ResponsiveContainer>:<p className="text-sm text-mute">Belum ada transaksi pada periode ini.</p>}</Box>
    <Box t="Persentase pemasukan"><p className="mb-2 text-sm text-mute">Persentase pemasukan bersih dari total pemasukan: <b>{rate}%</b></p><div className="h-3 overflow-hidden rounded-full" style={{background:'var(--hair)'}}><div className="h-full rounded-full" style={{width:`${Math.max(0,Math.min(100,rate))}%`,background:'var(--accent)'}}/></div>
      <div className="mt-4 grid grid-cols-2 gap-3"><div><div className="text-xs text-mute">Sisa setelah pengeluaran</div><div className="num font-semibold">{fm(net)}</div></div><div><div className="text-xs text-mute">Rasio pengeluaran</div><div className="num font-semibold">{inc?Math.round(exp/inc*100):0}%</div></div></div></Box>
    <Box t="Komposisi kategori pemasukan"><CategoryPie data={incomeCats} colors={colors} fm={fm}/></Box>
    <Box t="Komposisi kategori pengeluaran"><CategoryPie data={expenseCats} colors={colors} fm={fm}/></Box>
    <Box t="Kesehatan uang"><div className="flex items-end gap-2"><span className="num text-4xl font-semibold">{inc?score:'—'}</span><span className="mb-1 text-sm text-mute">{inc?`/ 100 · ${score>=80?'Sehat':score>=60?'Cukup sehat':score>=40?'Perlu perhatian':'Perlu perbaikan'}`:'Belum cukup data transaksi'}</span></div>
      <p className="mt-2 text-sm text-mute">Skor estimasi berdasarkan rasio tabungan 70% dan rasio utang terhadap aset 30%.</p><Meter l="Rasio tabungan" p={savingsRate} s={`${savingsRate}%`}/><Meter l="Beban utang terhadap aset" p={debtRatio} s={`${debtRatio}%`}/>
      <div className="mt-3 grid grid-cols-2 gap-3 text-sm"><div><div className="text-xs text-mute">Rata-rata pengeluaran 3 bulan</div><b className="num">{fm(avg3)}</b></div><div><div className="text-xs text-mute">Dana darurat</div><b className="num">{avg3?`${(ef/avg3).toFixed(1)} bulan`:'Belum cukup data'}</b></div></div></Box>
  </div>)
}
function CategoryPie({data,colors,fm}:{data:{name:string;value:number}[];colors:string[];fm:(v:number)=>string}){if(!data.length)return <p className="text-sm text-mute">Belum ada data kategori pada periode ini.</p>;const total=sum(data.map(x=>x.value));return <div className="grid items-center gap-3 sm:grid-cols-2"><ResponsiveContainer width="100%" height={190}><PieChart><Pie data={data} dataKey="value" nameKey="name" outerRadius={76} label={({percent}:any)=>`${Math.round(percent*100)}%`}>{data.map((_,i)=><Cell key={i} fill={colors[i%colors.length]}/>)}</Pie><Tooltip formatter={(v:any)=>fm(Number(v))}/></PieChart></ResponsiveContainer><div className="space-y-2">{data.slice(0,7).map((x,i)=><div key={x.name} className="flex items-center justify-between gap-2 text-xs"><span className="flex min-w-0 items-center gap-2"><i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{background:colors[i%colors.length]}}/><span className="truncate">{x.name}</span></span><b className="num">{Math.round(x.value/total*100)}% · {fm(x.value)}</b></div>)}</div></div>}

const dl=(name:string,blob:Blob)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
export function Reports(){
  const [m,setM]=useState(ago(0)),tx:any[]=useLiveQuery(()=>db.tx.filter(t=>!t.deleted&&t.date.startsWith(m)).toArray(),[m])??[]
  const rows=tx.map(t=>({Tanggal:t.date,Jenis:t.kind,Kategori:t.categoryId,Jumlah:t.amountMinor/10**CURRENCIES[t.currency as CurrencyCode].d,'Mata uang':t.currency,Catatan:t.note??''}))
  const csv=()=>dl(`finance-wallet-${m}.csv`,new Blob(['\ufeffTanggal,Jenis,Kategori,Jumlah,Mata uang,Catatan\n'+rows.map(r=>Object.values(r).map(v=>typeof v==='string'?`"${v.replace(/"/g,'""')}"`:v).join(',')).join('\n')],{type:'text/csv'}))
  const xlsx=async()=>{const X=await import('xlsx'),wb=X.utils.book_new();X.utils.book_append_sheet(wb,X.utils.json_to_sheet(rows),'Transaksi');X.writeFile(wb,`finance-wallet-${m}.xlsx`)}
  return (<div className="max-w-xl"><Box t="Laporan bulanan"><div className="mb-3"><TatenLogo size={36} variant="full" tagline/></div>
    <input className={inp} type="month" value={m} onChange={e=>setM(e.target.value)}/><p className="mt-2 text-sm text-mute">{tx.length} transaksi pada periode ini.</p>
    <div className="mt-3 flex flex-wrap gap-2"><button className="btn btn-primary" onClick={csv}><Download size={18} strokeWidth={1.75}/>CSV</button><button className="btn btn-primary" onClick={xlsx}><Download size={18} strokeWidth={1.75}/>Excel</button><button className="btn btn-ghost" onClick={()=>print()}>Cetak / PDF</button></div></Box></div>)
}
const TABLES=['accounts','tx','recurring','budgets','goals','bills','debts','assets','investments','rates','categories','settings','audit']
async function aesKey(p:string,s:Uint8Array){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(p),'PBKDF2',false,['deriveKey'])
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:s as BufferSource,iterations:210000},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
export function Backup(){
  const [pw,setPw]=useState(''),[msg,setMsg]=useState(''),[issues,setIssues]=useState<string[]|null>(null)
  const exp=async()=>{if(pw.length<6)return setMsg('Password minimal 6 karakter.')
    const data:any={};for(const t of TABLES)data[t]=await (db as any)[t].toArray()
    const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12))
    const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},await aesKey(pw,salt),new TextEncoder().encode(JSON.stringify(data)))
    dl(`taten-${today()}.mfwallet`,new Blob([salt,iv,ct]));await db.backups.add({id:uid(),at:Date.now(),target:'local',ok:true,bytes:ct.byteLength});setMsg('Cadangan terenkripsi (AES-256-GCM) diunduh.')}
  const imp=async(f?:File)=>{if(!f)return;if(!pw)return setMsg('Isi password cadangan dulu.')
    try{const b=new Uint8Array(await f.arrayBuffer()),data=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(16,28)},await aesKey(pw,b.slice(0,16)),b.slice(28))))
      if(!confirm('Semua data saat ini akan diganti dengan isi cadangan. Lanjutkan?'))return
      await db.transaction('rw',db.tables,async()=>{for(const t of TABLES)if(Array.isArray(data[t])){await (db as any)[t].clear();await (db as any)[t].bulkAdd(data[t])}});setMsg('Data berhasil dipulihkan.')
    }catch{setMsg('Password salah atau file cadangan rusak. Data Anda tidak diubah.')}}
  const last=useLiveQuery(()=>db.backups.orderBy('at').last(),[])
  return (<div className="max-w-xl"><Box t="Cadangan lokal"><div className="mb-3"><TatenLogo size={36} variant="full"/></div>
    <p className="mb-3 text-sm text-mute">{last?`Cadangan terakhir: ${new Date(last.at).toLocaleString('id-ID')}`:'Belum pernah mencadangkan data.'}</p>
    <input className={inp} type="password" placeholder="Password cadangan" value={pw} onChange={e=>setPw(e.target.value)}/>
    <div className="mt-3 flex flex-wrap gap-2"><button className="btn btn-primary" onClick={exp}><Download size={18} strokeWidth={1.75}/>Cadangkan</button>
      <label className="btn btn-ghost cursor-pointer">Pulihkan<input type="file" accept=".mfwallet" hidden onChange={e=>{void imp(e.target.files?.[0]);e.target.value=''}}/></label></div>
    {msg&&<p className="mt-3 text-sm" role="status">{msg}</p>}</Box>
    <Box t="Cek integritas data"><button className="btn btn-ghost" onClick={async()=>setIssues(await integrityCheck())}>Periksa data</button>
      {issues&&(issues.length?issues.map((s,i)=><Err key={i} m={s}/>):<p className="mt-2 text-sm text-pos">Tidak ada masalah ditemukan.</p>)}</Box></div>)
}
