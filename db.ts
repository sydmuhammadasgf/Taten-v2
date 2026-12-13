import Dexie,{type Table} from 'dexie'
import type {CurrencyCode,Minor} from './money'
export type ID=string
export interface Account{id:ID;name:string;type:'bank'|'cash'|'ewallet'|'savings'|'business'|'debit'|'credit';currency:CurrencyCode;openingMinor:Minor;archived:boolean;createdAt:number}
export interface Category{id:ID;kind:'income'|'expense';name:string;parentId?:ID;custom:boolean;favorite:boolean}
export interface Tx{id:ID;kind:'income'|'expense'|'transfer';accountId:ID;toAccountId?:ID;categoryId?:ID;amountMinor:Minor;currency:CurrencyCode;date:string;note?:string;method?:string;receipt?:Blob;recurringId?:ID;hash:string;createdAt:number;updatedAt:number;deleted?:boolean}
export interface Recurring{id:ID;template:Omit<Tx,'id'|'date'|'hash'|'createdAt'|'updatedAt'>;every:'day'|'week'|'month'|'year';next:string;active:boolean}
export interface Budget{id:ID;categoryId?:ID;period:'day'|'week'|'month'|'year';limitMinor:Minor;currency:CurrencyCode;start:string}
export interface Goal{id:ID;name:string;kind:string;targetMinor:Minor;savedMinor:Minor;currency:CurrencyCode;deadline?:string}
export interface Bill{id:ID;name:string;amountMinor:Minor;currency:CurrencyCode;dueDate:string;every?:'none'|'day'|'week'|'month'|'year';reminderEvery?:'day'|'week'|'month';reminderDays?:number;lastReminderDate?:string;status:'unpaid'|'paid'|'late'}
export interface Debt{id:ID;direction:'owe'|'owed';party:string;principalMinor:Minor;paidMinor:Minor;currency:CurrencyCode;date:string;due?:string}
export interface Asset{id:ID;name:string;kind:string;valueMinor:Minor;currency:CurrencyCode;history:{t:number;v:Minor}[]}
export interface Investment{id:ID;name:string;kind:string;costMinor:Minor;valueMinor:Minor;currency:CurrencyCode;lots:{t:number;side:'buy'|'sell';minor:Minor}[]}
export interface Rate{id:string;base:CurrencyCode;quote:CurrencyCode;rate:number;at:number;manual:boolean}
export interface Setting{key:string;value:unknown}
export interface AuditLog{id?:number;at:number;action:string;entity:string;ref?:string}
export interface BackupMeta{id:ID;at:number;target:'local'|'cloud';ok:boolean;bytes:number}
class TatenDB extends Dexie{
  accounts!:Table<Account,ID>;categories!:Table<Category,ID>;tx!:Table<Tx,ID>;recurring!:Table<Recurring,ID>
  budgets!:Table<Budget,ID>;goals!:Table<Goal,ID>;bills!:Table<Bill,ID>;debts!:Table<Debt,ID>
  assets!:Table<Asset,ID>;investments!:Table<Investment,ID>;rates!:Table<Rate,string>
  settings!:Table<Setting,string>;audit!:Table<AuditLog,number>;backups!:Table<BackupMeta,ID>
  constructor(){super('taten')
    this.version(1).stores({
      accounts:'id,type,currency,archived',categories:'id,kind,parentId',
      tx:'id,accountId,categoryId,date,kind,hash,[accountId+date],updatedAt',recurring:'id,next,active',
      budgets:'id,categoryId,period',goals:'id,deadline',bills:'id,dueDate,status',debts:'id,direction,due',
      assets:'id,kind',investments:'id,kind',rates:'id,[base+quote],at',settings:'key',audit:'++id,at,entity',backups:'id,at'})
    this.version(2).stores({
      accounts:'id,type,currency,archived',categories:'id,kind,parentId',
      tx:'id,accountId,categoryId,date,kind,hash,[accountId+date],updatedAt',recurring:'id,next,active',
      budgets:'id,categoryId,period',goals:'id,deadline',bills:'id,dueDate,status,every',debts:'id,direction,due',
      assets:'id,kind',investments:'id,kind',rates:'id,[base+quote],at',settings:'key',audit:'++id,at,entity',backups:'id,at'})
  }
}
export const db=new TatenDB()
export const uid=()=>crypto.randomUUID()
/** Kunci deteksi transaksi ganda: akun+tanggal+jumlah+catatan ternormalisasi. */
export const txHash=(t:Pick<Tx,'accountId'|'date'|'amountMinor'|'note'|'kind'>)=>[t.kind,t.accountId,t.date,t.amountMinor,(t.note??'').trim().toLowerCase()].join('|')
export async function getSetting<T>(k:string,d:T):Promise<T>{const r=await db.settings.get(k);return (r?.value as T)??d}
export const setSetting=(k:string,value:unknown)=>db.settings.put({key:k,value})
/** Saldo = saldo awal + masuk − keluar ± transfer; dihitung dari integer, tidak disimpan. */
export async function accountBalance(a:Account):Promise<Minor>{
  let b=a.openingMinor
  await db.tx.where('accountId').equals(a.id).filter(t=>!t.deleted).each(t=>{b+=t.kind==='income'?t.amountMinor:-t.amountMinor})
  await db.tx.where('kind').equals('transfer').filter(t=>!t.deleted&&t.toAccountId===a.id).each(t=>{b+=t.amountMinor})
  return b
}
/** Data Integrity Check dasar: transaksi yatim & jumlah non-integer. */
export async function integrityCheck(){
  const ids=new Set((await db.accounts.toArray()).map(a=>a.id)),issues:string[]=[]
  await db.tx.each(t=>{if(!ids.has(t.accountId))issues.push(`Transaksi ${t.id} tanpa rekening`);if(!Number.isSafeInteger(t.amountMinor))issues.push(`Transaksi ${t.id} jumlah tidak valid`)})
  return issues
}
