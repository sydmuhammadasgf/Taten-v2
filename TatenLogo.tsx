type P={size?:number;variant?:'mark'|'full'|'icon';tagline?:boolean}
export function TatenLogo({size=40,variant='mark',tagline=false}:P){
  const mark=<img src="icon-192.png" width={size} height={size} alt="TATEN" style={{borderRadius:size*0.225,display:'block'}}/>
  if(variant!=='full') return mark
  return (<div className="flex items-center gap-3">{mark}<div><div className="text-xl font-semibold leading-none tracking-tight">TATEN</div>
    {tagline&&<div className="mt-1 text-[10px] tracking-wide text-mute">PERSONAL FINANCIAL CONTROL CENTER</div>}</div></div>)
}
export function Splash({show}:{show:boolean}){
  return (<div aria-hidden={!show} className="fixed inset-0 z-[100] grid place-items-center bg-canvas transition-opacity duration-500 ease-spring"
    style={{opacity:show?1:0,pointerEvents:show?'auto':'none'}}><TatenLogo size={88} variant="full" tagline/></div>)
}
