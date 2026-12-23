'use client';
import {createContext,useContext,useEffect,useRef,useState,useCallback} from 'react';
import {Play,Pause,SkipBack,SkipForward,Volume2,VolumeX,Shuffle,Repeat,Repeat1,ListMusic,Heart,X,ChevronUp,ArrowUp,ArrowDown} from 'lucide-react';
import {empty,type Catalog,type Song,time} from '../lib/types';
type RepeatMode=0|1|2;
type Player={catalog:Catalog;loading:boolean;error:string;current:Song|undefined;playing:boolean;favorites:string[];recent:string[];queue:string[];play:(ids:string[],index?:number,shuffle?:boolean)=>void;toggle:()=>void;favorite:(id:string)=>void;enqueue:(id:string)=>void;refresh:()=>void};
const C=createContext<Player>(null!);
export const usePlayer=()=>useContext(C);
export function Cover({id,large=false}:{id?:string|null;large?:boolean}){return <span className={'cover '+(large?'large':'')} style={id?{backgroundImage:`url("/api/cover/${id}")`}:undefined}>{!id&&<span className="disc"><span/></span>}</span>}
export function PlayerProvider({children}:{children:React.ReactNode}){
 const [catalog,setCatalog]=useState<Catalog>(empty),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const [id,setId]=useState(''),[playing,setPlaying]=useState(false),[buffer,setBuffer]=useState(false),[problem,setProblem]=useState('');
 const [queue,setQueue]=useState<string[]>([]),[favorites,setFavorites]=useState<string[]>([]),[recent,setRecent]=useState<string[]>([]);
 const [volume,setVolume]=useState(.8),[muted,setMuted]=useState(false),[shuffle,setShuffle]=useState(false),[repeat,setRepeat]=useState<RepeatMode>(0);
 const [pos,setPos]=useState(0),[duration,setDuration]=useState(0),[panel,setPanel]=useState(false),[expanded,setExpanded]=useState(false),[ready,setReady]=useState(false);
 const audio=useRef<HTMLAudioElement>(null),restore=useRef(0),intent=useRef(false),listened=useRef(0),lastTick=useRef(0),counted=useRef(false),session=useRef('');
 const current=catalog.songs.find(s=>s.id===id);
 const refresh=useCallback(()=>{
  setLoading(true);
  void (async()=>{let offset:number|null=0;let collected:Catalog=empty;
   while(offset!==null){
    const r=await fetch('/api/catalog?offset='+offset);if(!r.ok)throw Error();
    const d:Catalog & {nextOffset:number|null}=await r.json();
    collected={songs:[...collected.songs,...d.songs],categories:d.categories,playlists:d.playlists};
    setCatalog(collected);offset=d.nextOffset;
   }
   setError('');
  })().catch(()=>setError('The music library is temporarily unavailable.')).finally(()=>setLoading(false));
 },[]);
 useEffect(()=>{const t=setTimeout(()=>{refresh();try{const s=JSON.parse(localStorage.getItem('gym-player')||'{}');setFavorites(s.favorites||[]);setRecent(s.recent||[]);setQueue(s.queue||[]);setId(s.id||'');restore.current=s.pos||0;setVolume(s.volume??.8);setShuffle(!!s.shuffle);setRepeat(s.repeat||0);session.current=localStorage.getItem('gym-session')||crypto.randomUUID();localStorage.setItem('gym-session',session.current)}catch{}setReady(true)},0);return ()=>clearTimeout(t)},[refresh]);
 useEffect(()=>{if(ready)localStorage.setItem('gym-player',JSON.stringify({id,queue,favorites,recent,volume,shuffle,repeat,pos}))},[ready,id,queue,favorites,recent,volume,shuffle,repeat,pos]);
 useEffect(()=>{if(audio.current){audio.current.volume=volume;audio.current.muted=muted}},[volume,muted]);
 const start=useCallback((ids:string[],index=0,random=false)=>{
  let valid=[...new Set(ids)].filter(x=>catalog.songs.some(s=>s.id===x));if(!valid.length)return;
  if(random){for(let i=valid.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[valid[i],valid[j]]=[valid[j],valid[i]]}index=0}
  const next=valid[index]||valid[0];setQueue(valid);intent.current=true;restore.current=0;setProblem('');
  if(next===id&&audio.current){audio.current.currentTime=0;void audio.current.play().catch(()=>setProblem('Playback could not start. Try again.'))}else setId(next);
 },[catalog,id]);
 useEffect(()=>{
  const a=audio.current;if(!a||!current)return;
  a.src='/api/audio/'+current.id;listened.current=0;lastTick.current=0;counted.current=false;setPos(0);setProblem('');
  if(intent.current){intent.current=false;void a.play().catch(()=>setProblem('Playback could not start. Try again.'))}
  return ()=>{a.pause()};
 },[current]);
 function toggle(){const a=audio.current;if(!a||!current)return;if(a.paused)void a.play().catch(()=>setProblem('Playback could not start. Try again.'));else a.pause()}
 function step(dir:number,ended=false){
  if(!queue.length)return;
  const i=queue.indexOf(id);if(ended&&repeat===2){if(audio.current){audio.current.currentTime=0;void audio.current.play()}return}
  let n=i+dir;if(shuffle&&queue.length>1){do{n=Math.floor(Math.random()*queue.length)}while(n===i)}
  if(n<0||n>=queue.length){if(ended&&repeat===0){setPlaying(false);return}n=(n+queue.length)%queue.length}
  if(queue[n]===id){if(audio.current){audio.current.currentTime=0;void audio.current.play()}return}
  intent.current=true;restore.current=0;setId(queue[n]);
 }
 useEffect(()=>{
  if(!('mediaSession' in navigator)||!current)return;
  navigator.mediaSession.metadata=new MediaMetadata({title:current.title,artist:current.artist,album:current.album||'Gym Wale Gaane',artwork:[{src:location.origin+'/api/cover/'+current.id}]});
  const handlers:Partial<Record<MediaSessionAction,()=>void>>={play:()=>{void audio.current?.play()},pause:()=>audio.current?.pause(),previoustrack:()=>step(-1),nexttrack:()=>step(1)};
  for(const [k,v] of Object.entries(handlers))try{navigator.mediaSession.setActionHandler(k as MediaSessionAction,v)}catch{}
  return ()=>{for(const k of Object.keys(handlers))try{navigator.mediaSession.setActionHandler(k as MediaSessionAction,null)}catch{}};
 });
 const favorite=(x:string)=>setFavorites(f=>f.includes(x)?f.filter(v=>v!==x):[x,...f]);
 const enqueue=(x:string)=>setQueue(q=>[...q,x]);
 function seek(n:number){if(audio.current&&Number.isFinite(n)){audio.current.currentTime=n;setPos(n)}}
 const progress=<input aria-label="Playback position" type="range" min="0" max={duration||1} step=".1" value={Math.min(pos,duration||1)} onChange={e=>seek(+e.target.value)}/>;
 const controls=<div className="transport">
  <button aria-label="Shuffle" className={shuffle?'active':''} onClick={()=>setShuffle(!shuffle)}><Shuffle size={18}/></button>
  <button aria-label="Previous" onClick={()=>step(-1)}><SkipBack size={21} fill="currentColor"/></button>
  <button aria-label={playing?'Pause':'Play'} className="round-play" onClick={toggle}>{playing?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}</button>
  <button aria-label="Next" onClick={()=>step(1)}><SkipForward size={21} fill="currentColor"/></button>
  <button aria-label="Repeat" className={repeat?'active':''} onClick={()=>setRepeat(((repeat+1)%3) as RepeatMode)}>{repeat===2?<Repeat1 size={18}/>:<Repeat size={18}/>}</button>
 </div>;
 return <C.Provider value={{catalog,loading,error,current,playing,favorites,recent,queue,play:start,toggle,favorite,enqueue,refresh}}>
 {children}
 <audio ref={audio} preload="metadata" onLoadedMetadata={()=>{const a=audio.current!;setDuration(Number.isFinite(a.duration)?a.duration:0);if(restore.current){a.currentTime=Math.min(restore.current,Math.max(0,a.duration-1));restore.current=0}}}
 onPlay={()=>{setPlaying(true);setBuffer(false);if(id)setRecent(r=>[id,...r.filter(x=>x!==id)].slice(0,200))}} onPause={()=>setPlaying(false)} onWaiting={()=>setBuffer(true)} onCanPlay={()=>setBuffer(false)}
 onTimeUpdate={()=>{const a=audio.current!;setPos(a.currentTime);if(!a.paused){const t=performance.now();if(lastTick.current&&t-lastTick.current<2000)listened.current+=(t-lastTick.current)/1000;lastTick.current=t;if(!counted.current&&a.duration>0&&listened.current>=Math.min(30,a.duration/2)){counted.current=true;void fetch('/api/plays',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({songId:id,session:session.current})})}}}}
 onEnded={()=>step(1,true)} onError={()=>{setBuffer(false);setPlaying(false);setProblem('Unable to play this track. Check storage or try another song.')}}/>
 {current&&<><div className="player-bar">
  <button className="now-track" onClick={()=>setExpanded(true)}><Cover id={current.coverKey?current.id:null}/><span><b>{current.title}</b><small>{buffer?'Buffering…':current.artist}</small></span><ChevronUp className="mobile-only" size={16}/></button>
  <button aria-label="Favorite current song" className={'fav-control '+(favorites.includes(id)?'active':'')} onClick={()=>favorite(id)}><Heart size={19}/></button>
  <div className="player-center">{controls}<div className="progress"><small>{time(pos)}</small>{progress}<small>{time(duration)}</small></div></div>
  <div className="player-tools"><button aria-label="Mute" onClick={()=>setMuted(!muted)}>{muted?<VolumeX size={19}/>:<Volume2 size={19}/>}</button><input aria-label="Volume" type="range" min="0" max="1" step=".01" value={muted?0:volume} onChange={e=>{setVolume(+e.target.value);setMuted(false)}}/><button aria-label="Queue" onClick={()=>setPanel(!panel)}><ListMusic size={21}/></button></div>
  <button className="mini-toggle mobile-only" aria-label={playing?'Pause':'Play'} onClick={toggle}>{playing?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}</button>
 </div>
 {problem&&<div className="player-alert" role="alert">{problem}<button onClick={()=>setProblem('')}><X size={16}/></button></div>}
 {expanded&&<div className="expanded"><button onClick={()=>setExpanded(false)}><X/></button><Cover large id={current.coverKey?current.id:null}/><h2>{current.title}</h2><p>{current.artist}</p><div className="progress"><small>{time(pos)}</small>{progress}<small>{time(duration)}</small></div>{controls}<button onClick={()=>{setExpanded(false);setPanel(true)}}><ListMusic/> Queue</button></div>}
 {panel&&<div className="queue-panel"><header><h3>Playback queue</h3><button onClick={()=>setPanel(false)}><X size={19}/></button></header>{queue.map((x,i)=>{const s=catalog.songs.find(v=>v.id===x);return s&&<div className="queue-row" key={x+i}><button onClick={()=>{intent.current=true;setId(x)}}>{s.title}</button><button aria-label="Move up" onClick={()=>setQueue(q=>{const n=[...q];if(i>0)[n[i-1],n[i]]=[n[i],n[i-1]];return n})}><ArrowUp size={14}/></button><button aria-label="Move down" onClick={()=>setQueue(q=>{const n=[...q];if(i<n.length-1)[n[i+1],n[i]]=[n[i],n[i+1]];return n})}><ArrowDown size={14}/></button><button aria-label="Remove" onClick={()=>setQueue(q=>q.filter((_,j)=>j!==i))}><X size={14}/></button></div>})}</div>}
 </>}
 </C.Provider>
}
