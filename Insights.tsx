import {useMemo,useState,type ReactNode} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {db} from './db'
import {CURRENCIES,type CurrencyCode,formatMoney} from './money'
import {TatenLogo} from './TatenLogo'
const sum=(a:number[])=>a.reduce((x,y)=>x+y,0)
const monthNow=new Date().toLocaleDateString('sv-SE').slice(0,7)
const Box=({title,children}:{title:string;children:ReactNode})=><section className="card mb-4 p-5"><h2 className="mb-3 text-sm font-semibold">{title}</h2>{children}</section>
export function SmartInsights(){
 const tx:any[]=useLiveQuery(()=>db.tx.filter(t=>!t.deleted&&t.kind!=='transfer'&&t.currency==='IDR').toArray(),[])??[]
 const goals:any[]=useLiveQuery(()=>db.goals.toArray(),[])??[]
 const bills:any[]=useLiveQuery(()=>db.bills.toArray(),[])??[]
 const [period,setPeriod]=useState(monthNow)
 const list=tx.filter(t=>t.date.startsWith(period)),prevDate=new Date(Number(period.slice(0,4)),Number(period.slice(5,7))-2,1).toLocaleDateString('sv-SE').slice(0,7)
 const previous=tx.filter(t=>t.date.startsWith(prevDate))
 const calc=(xs:any[],kind:string)=>sum(xs.filter(t=>t.kind===kind).map(t=>t.amountMinor))
 const income=calc(list,'income'),expense=calc(list,'expense'),prevExpense=calc(previous,'expense'),daily=Math.round(expense/Math.max(1,new Date(Number(period.slice(0,4)),Number(period.slice(5,7)),0).getDate()))
 const category=Object.entries(list.filter(t=>t.kind==='expense').reduce((o:any,t:any)=>{const k=t.categoryId||'Lainnya';o[k]=(o[k]||0)+t.amountMinor;return o},{})).sort((a:any,b:any)=>b[1]-a[1])[0]
 const noSpendDays=useMemo(()=>{const days=new Set(list.filter(t=>t.kind==='expense').map(t=>t.date));return new Date(Number(period.slice(0,4)),Number(period.slice(5,7)),0).getDate()-days.size},[list,period])
 const insights:string[]=[]
 if(income||expense){insights.push(`Arus kas bulan ini ${income-expense>=0?'positif':'negatif'} sebesar ${formatMoney(income-expense,'IDR')}.`);insights.push(`Rata-rata pengeluaran per hari: ${formatMoney(daily,'IDR')}.`);if(category)insights.push(`Kategori pengeluaran terbesar: ${category[0]} (${formatMoney(Number(category[1]),'IDR')}).`);if(prevExpense>0)insights.push(`Pengeluaran ${expense>prevExpense?'naik':'turun'} ${Math.round(Math.abs(expense-prevExpense)/prevExpense*100)}% dibanding bulan sebelumnya.`);insights.push(`${noSpendDays} hari tanpa transaksi pengeluaran tercatat.`)}
 const unusual=list.filter(t=>t.kind==='expense'&&t.amountMinor>Math.max(0,expense/Math.max(1,list.filter(x=>x.kind==='expense').length)*2.5))
 const upcoming=bills.filter(b=>b.status!=='paid').sort((a,b)=>a.dueDate.localeCompare(b.dueDate)).slice(0,4)
 return <div className="max-w-2xl"><Box title="TATEN · Smart Insights"><div className="mb-3"><TatenLogo size={38} variant="full" tagline/></div><p className="text-sm text-mute">Analisis lokal dari transaksi IDR tersimpan. Transaksi mata uang lain tidak dicampur agar perhitungan tidak menyesatkan. Tidak membutuhkan koneksi internet.</p><input aria-label="Pilih bulan" className="mt-3 h-11 w-full rounded-ctl border border-hair bg-canvas px-3" type="month" value={period} onChange={e=>setPeriod(e.target.value)}/><div className="mt-4 grid grid-cols-2 gap-3"><div><div className="text-xs text-mute">Pemasukan</div><b className="num">{formatMoney(income,'IDR')}</b></div><div><div className="text-xs text-mute">Pengeluaran</div><b className="num">{formatMoney(expense,'IDR')}</b></div><div><div className="text-xs text-mute">Perkiraan harian</div><b className="num">{formatMoney(daily,'IDR')}</b></div><div><div className="text-xs text-mute">Hari tanpa belanja tercatat</div><b className="num">{noSpendDays} hari</b></div></div></Box>
 <Box title="Temuan otomatis">{insights.length?insights.map((s,i)=><p key={i} className="border-b border-hair py-2 text-sm">{s}</p>):<p className="text-sm text-mute">Tambahkan transaksi untuk mulai mendapatkan analisis.</p>}</Box>
 <Box title="Transaksi yang perlu diperiksa"><p className="mb-2 text-xs text-mute">Deteksi sederhana untuk transaksi pengeluaran yang jauh lebih besar dari rata-rata. Periksa manual sebelum mengambil keputusan.</p>{unusual.length?unusual.map(t=><div key={t.id} className="flex justify-between border-t border-hair py-2 text-sm"><span>{t.date} · {t.categoryId||'Lainnya'}</span><b className="num">{formatMoney(t.amountMinor,t.currency as CurrencyCode)}</b></div>):<p className="text-sm text-mute">Belum ada transaksi tidak biasa yang terdeteksi.</p>}</Box>
 <Box title="Target dan tagihan dekat">{goals.slice(0,3).map(g=><p key={g.id} className="py-1 text-sm">Target {g.name}: {Math.round(g.savedMinor/Math.max(1,g.targetMinor)*100)}% tercapai</p>)}{upcoming.map(b=><p key={b.id} className="py-1 text-sm">Tagihan {b.name}: {b.dueDate} · {formatMoney(b.amountMinor,b.currency)}</p>)}{!goals.length&&!upcoming.length&&<p className="text-sm text-mute">Belum ada target atau tagihan mendatang.</p>}</Box></div>
}
const CODES=Object.keys(CURRENCIES) as CurrencyCode[]
export function ExchangeRates(){
 const rates:any[]=useLiveQuery(()=>db.rates.toArray(),[])??[]
 const [base,setBase]=useState<CurrencyCode>('IDR'),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false),[last,setLast]=useState<number|null>(null)
 const refresh=async()=>{setBusy(true);setMsg('Mengambil kurs terbaru…');try{const r=await fetch(`https://open.er-api.com/v6/latest/${base}`,{cache:'no-store'});if(!r.ok)throw new Error('Koneksi kurs gagal');const data=await r.json();if(data.result!=='success')throw new Error('Penyedia kurs tidak mengembalikan data valid');const at=Date.now();const rows=CODES.filter(c=>c!==base&&Number(data.rates?.[c])>0).map(c=>({id:`${base}-${c}`,base,quote:c,rate:Number(data.rates[c]),at,manual:false}));await db.rates.bulkPut(rows);setLast(at);setMsg(`Kurs ${base} berhasil diperbarui (${rows.length} mata uang).`)}catch(e){setMsg('Tidak dapat memperbarui kurs. Kurs tersimpan tetap tersedia saat offline.')}finally{setBusy(false)}}
 const visible=rates.filter(r=>r.base===base).sort((a,b)=>a.quote.localeCompare(b.quote))
 return <div className="max-w-2xl"><Box title="Live Exchange Rate"><p className="mb-3 text-sm text-mute">Kurs indikatif dari layanan publik. Bukan kurs transaksi bank atau penawaran valas. Saat offline, gunakan nilai terakhir tersimpan.</p><label className="block text-xs text-mute">Mata uang dasar<select className="mt-1 h-11 w-full rounded-ctl border border-hair bg-canvas px-3" value={base} onChange={e=>setBase(e.target.value as CurrencyCode)}>{CODES.map(c=><option key={c} value={c}>{c} · {CURRENCIES[c].name}</option>)}</select></label><button disabled={busy} className="btn btn-primary mt-3" onClick={()=>void refresh()}>{busy?'Memperbarui…':'Perbarui kurs sekarang'}</button>{last&&<p className="mt-2 text-xs text-mute">Diperbarui: {new Date(last).toLocaleString('id-ID')}</p>}{msg&&<p role="status" className="mt-2 text-sm text-mute">{msg}</p>}</Box><Box title={`Kurs tersimpan · ${base}`}>
 {visible.length?visible.map(r=><div key={r.id} className="flex justify-between border-b border-hair py-2 text-sm"><span>1 {base} → {r.quote}</span><b className="num">{r.rate.toLocaleString('id-ID',{maximumFractionDigits:6})} {r.manual?'· manual':''}</b></div>):<p className="text-sm text-mute">Belum ada kurs untuk mata uang ini. Sambungkan ke internet lalu perbarui.</p>}</Box></div>
}
