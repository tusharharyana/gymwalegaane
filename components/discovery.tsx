'use client';
import Link from 'next/link';
import {motion} from 'framer-motion';
import {usePathname,useRouter} from 'next/navigation';
import {useEffect,useMemo,useState} from 'react';
import {Home,Compass,Music2,ListMusic,Heart,History,Search,Play,ArrowRight,AudioLines,Disc3,Plus,SlidersHorizontal,Headphones,Menu,X,Settings,Radio,Layers} from 'lucide-react';
import {usePlayer,Cover} from './player';
import {time,type Song,type Playlist} from '../lib/types';
const nav=[['Home','/',Home],['Explore','/explore',Compass],['All Songs','/songs',Music2],['Playlists','/playlists',ListMusic],['Favorites','/favorites',Heart],['Recently Played','/recent',History]] as const;
export function Brand(){return <span className="brand"><span className="brand-mark"><AudioLines size={25} strokeWidth={2.8}/></span><span>GYM WALE<br/><strong>GAANE</strong></span></span>}
export function Shell({children,search,setSearch}:{children:React.ReactNode;search:string;setSearch:(v:string)=>void}){
 const path=usePathname(),router=useRouter();const [menu,setMenu]=useState(false);const p=usePlayer();const [focused,setFocused]=useState(false);
 return <div className="app-shell"><aside className={'sidebar '+(menu?'open':'')}><Link href="/" className="brand-link" onClick={()=>setMenu(false)}><Brand/></Link>
 <div className="side-label">LIBRARY</div><nav>{nav.map(([label,url,Icon])=><Link key={url} href={url} onClick={()=>setMenu(false)} className={path===url?'selected':''}><Icon size={20}/>{label}{path===url&&<span className="nav-dot"/>}</Link>)}</nav>
 <div className="side-bottom"><div className="side-label">WORKSPACE</div><Link href="/admin"><Settings size={18}/> Admin studio <ArrowRight size={15}/></Link></div>
 </aside><div className="main-column"><header className="topbar"><button className="menu-button" aria-label="Menu" onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button><div className="top-crumb"><span className="tiny-line"/> MUSIC SPACE</div>
 <div className="search-wrap" onFocus={()=>setFocused(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocused(false)}}><form className="search-box" onSubmit={e=>{e.preventDefault();setFocused(false);router.push('/explore?q='+encodeURIComponent(search))}}><Search size={19}/><input aria-label="Search music" placeholder="Search songs, artists, playlists..." value={search} onChange={e=>setSearch(e.target.value)}/>{search&&<button type="button" onClick={()=>setSearch('')} aria-label="Clear search"><X size={16}/></button>}</form>{focused&&search.trim()&&<div className="suggestions">{[...p.catalog.songs.filter(s=>(s.title+' '+s.artist+' '+(s.album||'')).toLowerCase().includes(search.toLowerCase())).map(s=>({name:s.title,type:'Song'})),...p.catalog.categories.filter(c=>c.name.toLowerCase().includes(search.toLowerCase())).map(c=>({name:c.name,type:'Category'})),...p.catalog.playlists.filter(c=>c.name.toLowerCase().includes(search.toLowerCase())).map(c=>({name:c.name,type:'Playlist'}))].slice(0,6).map((s,i)=><button key={i} type="button" onClick={()=>{setSearch(s.name);setFocused(false);router.push('/explore?q='+encodeURIComponent(s.name))}}>{s.name}<small>{s.type}</small></button>)}</div>}</div>
 </header><main>{children}</main></div>
 <nav className="mobile-nav">{nav.filter(([label])=>['Home','Explore','Playlists','Favorites'].includes(label)).map(([label,url,Icon])=><Link key={url} href={url} className={path===url?'selected':''}><Icon size={20}/>{label}</Link>)}</nav></div>
}
function SongCard({song,index}:{song:Song;index:number}){const p=usePlayer();const active=p.current?.id===song.id;
 return <div className="song-row"><span className="row-number">{active&&p.playing?<span className="equalizer"><i/><i/><i/></span>:String(index+1).padStart(2,'0')}</span>
 <button className="row-main" onClick={()=>p.play([song.id])}><Cover id={song.coverKey?song.id:null}/><span><b>{song.title}</b><small>{song.artist}</small></span></button>
 <button className={p.favorites.includes(song.id)?'active':''} aria-label="Favorite" onClick={()=>p.favorite(song.id)}><Heart size={18}/></button>
 <span className="row-time">{time(song.duration)}</span><button aria-label="Add to queue" onClick={()=>p.enqueue(song.id)}><Plus size={18}/></button>
 <button aria-label="Play song" onClick={()=>p.play([song.id])}><Play size={18} fill="currentColor"/></button></div>
}
function PlaylistCard({playlist}:{playlist:Playlist}){const p=usePlayer();return <div className="playlist-card"><Cover large id={playlist.coverKey?playlist.id:null}/><h3>{playlist.name}</h3><p>{playlist.description||'Workout playlist'}</p><small>{playlist.songIds.length} tracks · {time(playlist.songIds.reduce((n,id)=>n+(p.catalog.songs.find(s=>s.id===id)?.duration||0),0))}</small><div className="card-actions"><button onClick={()=>p.play(playlist.songIds)}><Play size={16}/> Play all</button><button onClick={()=>p.play(playlist.songIds,0,true)}>Shuffle</button></div><details><summary>Track list</summary>{playlist.songIds.map(id=><p key={id}>{p.catalog.songs.find(s=>s.id===id)?.title}</p>)}</details></div>}
export function Discovery({section}:{section:string}){
 const p=usePlayer();const [search,setSearch]=useState(''),[query,setQuery]=useState(''),[category,setCategory]=useState(''),[sort,setSort]=useState('recent'),[limit,setLimit]=useState(40);
 useEffect(()=>{const t=setTimeout(()=>{const params=new URLSearchParams(location.search);setCategory(params.get('category')||'');setSearch(params.get('q')||'')},0);return ()=>clearTimeout(t)},[section]);
 useEffect(()=>{const t=setTimeout(()=>setQuery(search.trim().toLowerCase()),200);return ()=>clearTimeout(t)},[search]);
 const songs=useMemo(()=>{
 let list=p.catalog.songs.filter(s=>(!category||s.categoryIds.includes(category))&&(!query||[s.title,s.artist,s.album,...p.catalog.categories.filter(c=>s.categoryIds.includes(c.id)).map(c=>c.name)].some(v=>v?.toLowerCase().includes(query))));
 if(section==='favorites')list=list.filter(s=>p.favorites.includes(s.id));
 if(section==='recent')list=p.recent.flatMap(id=>list.filter(s=>s.id===id));
 if(sort==='popular')list.sort((a,b)=>b.playCount-a.playCount);
 if(sort==='alpha')list.sort((a,b)=>a.title.localeCompare(b.title));
 return list;
 },[p.catalog,category,query,section,p.favorites,p.recent,sort]);
 const playlists=p.catalog.playlists.filter(x=>!query||x.name.toLowerCase().includes(query));
 const home=section==='home';const title:Record<string,string>={explore:'Explore music',songs:'All songs',playlists:'Playlists',favorites:'Favorites',recent:'Recently played'};
 const featured=p.catalog.playlists.find(x=>x.isFeatured);
 const trending=[...p.catalog.songs].filter(s=>s.playCount>0).sort((a,b)=>b.playCount-a.playCount).slice(0,5);
 const sections=[['Trending tracks',trending],['Recently added',p.catalog.songs.slice(0,5)],['Beast Mode',p.catalog.songs.filter(s=>s.categoryIds.some(id=>p.catalog.categories.find(c=>c.id===id)?.name.toLowerCase()==='beast mode')).slice(0,5)]] as const;
 return <Shell search={search} setSearch={v=>{setSearch(v);setLimit(40)}}>
 {home&&!query?<>
 <div className="eyebrow"><span className="signal"/> YOUR WORKOUT SOUNDTRACK</div>
 <motion.section className="hero" initial={false} animate={{opacity:1}}><div className="hero-art"/><div className="hero-copy"><div className="hero-tag"><AudioLines size={15}/> GYM WALE GAANE</div><h1>Train Hard.<br/><em>Play Loud.</em></h1><p>Your ultimate workout soundtrack.</p>
 <button className="primary" disabled={!p.catalog.songs.length} onClick={()=>p.play(p.catalog.songs.map(s=>s.id))}><Play size={18} fill="currentColor"/> Play Now</button></div><div className="hero-index">01 / 01</div></motion.section>
 {featured&&<section className="content-section"><div className="section-heading"><h2>Featured playlist</h2></div><PlaylistCard playlist={featured}/></section>}
 {sections.map(([label,list])=>list.length>0&&<section className="content-section" key={label}><div className="section-heading"><h2>{label}</h2><Link href="/songs">View all <ArrowRight size={16}/></Link></div><div className="rows">{list.map((s,i)=><SongCard key={s.id} song={s} index={i}/>)}</div></section>)}
 {!p.loading&&!p.catalog.songs.length&&<section className="content-section"><div className="section-heading"><div><div className="eyebrow muted-label">DISCOVERY</div><h2>Music library</h2></div><span className="section-icon"><Radio size={21}/></span></div>
 <div className="empty-state"><div className="empty-icon"><Disc3 size={32}/></div><div><h3>Your music library is quiet</h3><p>Published tracks will appear here as listeners play them.</p></div><Link href="/admin" className="text-link">Admin studio <ArrowRight size={16}/></Link></div></section>}
 {p.catalog.playlists.length>0&&<section className="content-section"><div className="section-heading"><h2>Workout playlists</h2><Link href="/playlists">View all <ArrowRight size={16}/></Link></div><div className="card-grid">{p.catalog.playlists.slice(0,6).map(x=><PlaylistCard key={x.id} playlist={x}/>)}</div></section>}
 </>:<>
 <div className="eyebrow"><span className="signal"/> MUSIC LIBRARY</div><h1 className="page-title">{query?'Search results':title[section]||'Explore music'}</h1>
 {section==='playlists'&&!query?<div className="card-grid">{playlists.map(x=><PlaylistCard key={x.id} playlist={x}/>)}{!playlists.length&&<p className="muted">No playlists available yet.</p>}</div>:<>
 <div className="filter-bar"><SlidersHorizontal size={18}/><select aria-label="Category" value={category} onChange={e=>{setCategory(e.target.value);setLimit(40)}}><option value="">All categories</option>{p.catalog.categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
 <select aria-label="Sort" value={sort} onChange={e=>setSort(e.target.value)}><option value="recent">Recently added</option><option value="popular">Popularity</option><option value="alpha">Alphabetical</option></select><button onClick={()=>{setCategory('');setSort('recent');setSearch('')}}>Clear filters</button></div>
 {songs.length>0&&<button className="primary" onClick={()=>p.play(songs.map(s=>s.id))}><Play size={16}/> Play all</button>}
 <div className="rows">{songs.slice(0,limit).map((s,i)=><SongCard key={s.id} song={s} index={i}/>)}</div>
 {!songs.length&&<div className="empty-state"><div className="empty-icon"><Headphones/></div><div><h3>No tracks found</h3><p>Try another search or check back when music is published.</p></div></div>}
 {songs.length>limit&&<button onClick={()=>setLimit(limit+40)}>Load more</button>}
 {query&&playlists.length>0&&<div className="content-section"><h2>Matching playlists</h2><div className="card-grid">{playlists.map(x=><PlaylistCard key={x.id} playlist={x}/>)}</div></div>}</>}
 </>}
 {p.loading&&<div className="skeleton" aria-label="Loading library"/>}
 {p.error&&<div className="service-message" role="status"><span>{p.error} Connect the database to load your library.</span><button onClick={p.refresh}>Retry</button></div>}
 {p.catalog.categories.length>0&&<section className="content-section"><div className="section-heading"><div><div className="eyebrow muted-label">FIND YOUR ENERGY</div><h2>Browse by category</h2></div><span className="section-icon"><Layers size={21}/></span></div>
 {p.catalog.categories.length?<div className="category-grid">{p.catalog.categories.map(c=><button key={c.id} onClick={()=>{setCategory(c.id);setSearch('');if(home)location.href='/explore?category='+c.id}}><Disc3 size={20}/>{c.name}<ArrowRight size={16}/></button>)}</div>:<div className="category-empty"><Compass size={19}/> Categories will appear when your library is organized.</div>}</section>}
 </Shell>
}
