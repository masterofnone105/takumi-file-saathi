import {lazy,Suspense,useCallback,useEffect,useRef,useState} from 'react'
import {House,LayoutGrid,FolderOpen,BookOpen,ShieldCheck,ArrowRight,ChevronRight,ChevronDown,Menu,X,Sun,LockKeyhole,CircleHelp,PanelLeft,Image as ImageIcon,FileText} from 'lucide-react'
import {tools,steps,guide,privacy,discard,type Tool} from './catalog'
const Wizard=lazy(()=>import('./features/Wizard'))
const getRoute=()=>location.hash.slice(1).replace(/^\//,'')||'home'
export default function App(){
 const [route,setRoute]=useState(getRoute),[menu,setMenu]=useState(false),[filter,setFilter]=useState('सभी'),[extra,setExtra]=useState(false)
 const dirty=useRef(false),active=useRef(route),main=useRef<HTMLElement>(null),menuButton=useRef<HTMLButtonElement>(null),drawer=useRef<HTMLElement>(null)
 const mark=useCallback((value:boolean)=>{dirty.current=value},[])
 const go=useCallback((next:string)=>{
 if(next!==active.current&&dirty.current&&!confirm(discard))return
 dirty.current=false;setMenu(false);if(next===active.current)return
 location.hash=next==='home'?'/':'/'+next
 },[])
 useEffect(()=>{
 const update=()=>{const next=getRoute();if(next===active.current)return
 if(dirty.current&&!confirm(discard)){history.pushState(null,'','#/'+active.current);return}
 dirty.current=false;active.current=next;setRoute(next);setMenu(false);window.scrollTo(0,0);main.current?.focus()}
 const leave=(e:BeforeUnloadEvent)=>{if(dirty.current){e.preventDefault();e.returnValue=''}}
 window.addEventListener('hashchange',update);window.addEventListener('beforeunload',leave);return()=>{window.removeEventListener('hashchange',update);window.removeEventListener('beforeunload',leave)}},[])
 useEffect(()=>{if(!menu)return;drawer.current?.querySelector('button')?.focus()
 const trap=(e:KeyboardEvent)=>{if(e.key==='Escape'){setMenu(false);menuButton.current?.focus()}if(e.key==='Tab'){const buttons=Array.from(drawer.current!.querySelectorAll('button')).filter(b=>b.offsetParent);if(e.shiftKey&&document.activeElement===buttons[0]){e.preventDefault();buttons.at(-1)?.focus()}else if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0]?.focus()}}}
 document.addEventListener('keydown',trap);return()=>document.removeEventListener('keydown',trap)},[menu])
 const tool=tools.find(t=>t.id===route),info=route==='guide'||route==='privacy',home=!tool&&!info&&route!=='more'
 const heading=tool?.title??(home?'मुख्य पृष्ठ':route==='guide'?'कैसे इस्तेमाल करें':route==='privacy'?'गोपनीयता':'अतिरिक्त औज़ार')
 useEffect(()=>{document.title=heading+' · तक़ुमी'},[heading])
 function card(t:Tool){return <button key={t.id} className={'toolcard '+t.color} onClick={()=>go(t.id)}><span className="cardtop"><span className="tileicon"><t.icon/></span><span className="category">{t.group}</span></span><strong>{t.title}</strong><span className="carddesc">{t.desc}</span><span className="cardaction">शुरू करें <ArrowRight size={16}/></span></button>}
 const navigation=(target:string,label:string,Icon:typeof House)=><button key={target} className={'navitem '+(route===target?'active':'')} onClick={()=>go(target)} aria-current={route===target?'page':undefined}><Icon size={19}/>{label}</button>
 return <div className="app"><a className="skip" href="#main" onClick={e=>{e.preventDefault();main.current?.focus()}}>मुख्य सामग्री पर जाएँ</a>
 {menu&&<button className="scrim" aria-label="मेन्यू बंद करें" onClick={()=>setMenu(false)}/>}
 <aside ref={drawer} className={'sidebar '+(menu?'open':'')} aria-label="मुख्य मेन्यू">
 <button className="brand" onClick={()=>go('home')}><span className="brandmark"><FolderOpen size={27}/></span><span>तक़ुमी</span></button><button className="mobileclose" aria-label="मेन्यू बंद करें" onClick={()=>{setMenu(false);menuButton.current?.focus()}}><X/></button>
 <nav><div className="navgroup">{navigation('home','मुख्य पृष्ठ',House)}</div><div className="navtitle">मुख्य औज़ार</div>{tools.slice(0,5).map(t=>navigation(t.id,t.short,t.icon))}
 {navigation('more','अतिरिक्त औज़ार',LayoutGrid)}
 <div className="navsplit"/><div className="navtitle">सहायता</div>{navigation('guide','कैसे इस्तेमाल करें',BookOpen)}{navigation('privacy','गोपनीयता',ShieldCheck)}</nav>
 <div className="sidefoot"><span className="statusdot"/> शशि जी के डिवाइस पर सुरक्षित</div></aside>
 <div className="workspace"><header><div className="crumb"><button ref={menuButton} className="menubtn" aria-label="मेन्यू खोलें" aria-expanded={menu} onClick={()=>setMenu(true)}><Menu/></button><PanelLeft size={18} className="desktoponly"/><span className="crumbroot">कार्यस्थल</span><ChevronRight size={14}/><b>{heading}</b></div><button className="helpbtn" onClick={()=>go('guide')}><CircleHelp size={16}/> मदद</button></header>
 <main id="main" tabIndex={-1} ref={main}>
 {home?<><section className="hero"><div className="herocopy"><div className="greeting"><span aria-hidden="true">🙏</span> नमस्ते, शशि भूषण पाठक जी!</div><h1>आप क्या करना चाहते हैं?</h1><p>तक़ुमी (匠) — आपके फ़ोटो और पीडीएफ़ की शांत कारीगरी, अब आसानी से।</p><span className="heropriv"><ShieldCheck size={15}/> आपकी फ़ाइलें आपके डिवाइस पर ही रहती हैं</span></div><img className="heroart" src="/folder.webp" alt=""/></section>
 <div className="sectionbar"><h2>आपके औज़ार</h2><div className="filters" aria-label="औज़ार छाँटें">{['सभी','फ़ोटो','पीडीएफ़'].map((s,i)=>{const I=[LayoutGrid,ImageIcon,FileText][i];return <button aria-pressed={filter===s} className={filter===s?'selected':''} key={s} onClick={()=>setFilter(s)}><I size={14}/>{s}</button>})}</div></div>
 <div className="cards">{tools.slice(0,5).filter(t=>filter==='सभी'||filter===t.group).map(card)}{filter==='सभी'&&<button className="toolcard morecard" onClick={()=>go('more')}><span className="cardtop"><span className="tileicon"><LayoutGrid/></span></span><strong>अतिरिक्त औज़ार</strong><span className="carddesc">पन्ने चुनें, क्रम बदलें या पीडीएफ़ से फ़ोटो निकालें।</span><span className="cardaction">सभी देखें <ArrowRight size={16}/></span></button>}</div>
 <div className="homedetails"><button className="guidebar" aria-expanded={extra} onClick={()=>setExtra(!extra)}><BookOpen size={21}/><b>कैसे इस्तेमाल करें</b><ChevronDown size={18} className={extra?'flipped':''}/></button>{extra&&<ol>{guide.map(x=><li key={x}>{x}</li>)}</ol>}</div></>
 :tool?<Suspense fallback={<p role="status">औज़ार खुल रहा है…</p>}><Wizard key={tool.id} tool={tool} mark={mark} home={()=>go('home')}/></Suspense>
 :route==='more'?<><div className="pagetitle"><LayoutGrid/><h1>अतिरिक्त औज़ार</h1><p>अपनी पीडीएफ़ के पन्नों पर काम करें।</p></div><div className="cards">{tools.slice(5).map(card)}</div></>
 :<section className="infopage"><div className="pagetitle">{route==='guide'?<BookOpen/>:<LockKeyhole/>}<h1>{heading}</h1></div>{route==='guide'?<><ol className="guidesteps">{guide.map((s,i)=><li key={s}><strong>{steps[i]}</strong><p>{s}</p></li>)}</ol><h2>डाउनलोड की हुई फ़ाइल कहाँ मिलेगी?</h2><p>ब्राउज़र की डाउनलोड सूची खोलें या फ़ोन के फ़ाइल ऐप में हाल की फ़ाइलें देखें। जगह आपके ब्राउज़र की सेटिंग पर निर्भर है।</p><h2>केबी और पिक्सेल में क्या अंतर है?</h2><p>केबी फ़ाइल की जगह बताते हैं। पिक्सेल तस्वीर की चौड़ाई और ऊँचाई बताते हैं। यहाँ 1 केबी = 1,000 बाइट है। कुछ फ़ॉर्म 1 केबी = 1,024 बाइट मानते हैं। जाँच के समय बाइट की संख्या भी देखें।</p></>:<><p>{privacy}</p><h2>काम पूरा होने पर</h2><p>मुख्य पृष्ठ पर लौटने से इस काम की फ़ाइलें ऐप की अस्थायी मेमोरी से हट जाती हैं। आपकी मूल और डाउनलोड की हुई प्रतियाँ आपके पास रहती हैं।</p><h2>बिना इंटरनेट इस्तेमाल करें</h2><p>पहली बार इंटरनेट पर पूरा ऐप सहेजे जाने के बाद इसी ब्राउज़र से इसे बिना इंटरनेट खोल सकते हैं। इसमें केवल ऐप के औज़ार सहेजे जाते हैं।</p></>}<button className="primary" onClick={()=>go('home')}>मुख्य पृष्ठ <ArrowRight size={16}/></button></section>}
 </main></div></div>
}
