export type Source = {id:string;file:File;pages:number;width:number;height:number;thumb:string;rotation:number}
export type PageItem = {index:number;rotation:number}
export type Result = {file:File;pages?:number;width?:number;height?:number;warning?:string;note?:string}
export const defaults={paper:'a4',orientation:'portrait',margin:'small',split:'each',ranges:'1',format:'jpeg',quality:'balanced',raster:false,pdfMax:'',unit:'kb',goal:'size',min:'10',max:'200',exact:'',width:'',height:'',lock:true,reduce:false,crop:'full',offset:'50',bgColor:'white',bgTolerance:'34',idLayout:'vertical',pdfPassword:''}
export type Settings = typeof defaults
export const size=(n:number)=>n<1000?n+' बाइट':n<1e6?Number((n/1000).toFixed(2))+' केबी':Number((n/1e6).toFixed(2))+' एमबी'
export class UserError extends Error{}
export const message=(e:unknown)=>e instanceof UserError?e.message:'यह फ़ाइल खुल नहीं सकी। छोटी या दूसरी फ़ाइल चुनकर फिर कोशिश करें।'
export function safeName(s:string,suffix:string,extension:string){
 const base=s.replace(/\.[^.]*$/,'').replace(/[<>:"/\\|?*\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'-').replace(/^[ .]+|[ .]+$/g,'').slice(0,75)||'फ़ाइल'
 return base+'-'+suffix+'.'+extension
}
export function ranges(s:string,total:number):number[][]{
 const used=new Set<number>()
 return s.replace(/[०-९]/g,c=>String(c.charCodeAt(0)-2406)).split(',').map(part=>{
 const match=part.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/)
 if(!match)throw new UserError('पन्नों की सीमा ऐसे लिखें जैसे 1–3, 5–7।')
 const a=Number(match[1]),b=Number(match[2]??match[1])
 if(a<1||b>total||a>b)throw new UserError('पहले छोटे पन्ने का नंबर लिखें। सभी नंबर 1 से '+total+' के बीच रखें।')
 return Array.from({length:b-a+1},(_,i)=>{const n=a+i;if(used.has(n))throw new UserError('एक पन्ना दो बार चुना गया है। सीमा बदलें।');used.add(n);return n-1})
 })
}
export function positive(s:string,label:string){const n=Number(s);if(!Number.isFinite(n)||n<=0)throw new UserError(label+' शून्य से बड़ा रखें।');return n}
export function bounds(s:Settings){
 const min=positive(s.min,'न्यूनतम आकार')*1000,max=positive(s.max,'अधिकतम आकार')*1000
 if(min>max)throw new UserError('न्यूनतम आकार अधिकतम से बड़ा है। सीमा बदलें।')
 if(s.exact){const n=positive(s.exact,'तय आकार')*1000;if(n<min||n>max)throw new UserError('तय आकार को चुनी हुई सीमा में रखें।');return [n,n] as const}
 return [min,max] as const
}
export async function targetSearch<T extends {size:number}>(encode:(quality:number,scale:number)=>Promise<T>,min:number,max:number,reduce:boolean){
 let best:T|undefined, gap=Infinity
 for(const scale of reduce?[1,.8,.62,.46,.32,.2,.12]:[1]){
 for(const quality of [.96,.88,.79,.69,.58,.47,.36,.25,.15,.07]){
 const candidate=await encode(quality,scale),distance=Math.max(min-candidate.size,candidate.size-max,0)
 if(distance<gap){gap=distance;best=candidate}
 if(!distance)return {candidate,met:true}
 if(candidate.size<min)break
 }}
 return {candidate:best!,met:false}
}
export function moved<T>(items:T[],from:number,to:number){const next=[...items];next.splice(to,0,...next.splice(from,1));return next}
export function rotatedSize(source:Source){return source.rotation%180?{w:source.height,h:source.width}:{w:source.width,h:source.height}}
export function cropRatio(crop:string,w:number,h:number){return crop==='square'?1:crop==='portrait'?3/4:w/h}
export function checkCanvas(w:number,h:number){if(!Number.isInteger(w)||!Number.isInteger(h)||Math.min(w,h)<1||Math.max(w,h)>8192||w*h>16e6)throw new UserError('चौड़ाई और ऊँचाई पूरे पिक्सेल में रखें। अधिकतम 8192 पिक्सेल प्रति किनारा और कुल 160 लाख पिक्सेल चुनें।')}
