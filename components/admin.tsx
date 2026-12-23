'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {Brand} from './discovery';
import {empty,type Catalog,type Song} from '../lib/types';
import {metadata} from '../lib/metadata';
import {audioTypes} from '../lib/validation';
import {ArrowUp,ArrowDown,Upload,Trash2,LogOut} from 'lucide-react';
async function api(path:string,method='GET',body?:unknown){
 const r=await fetch('/api/'+path,{method,headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});
 const d=await r.json();if(!r.ok)throw new Error(d.error||'Request failed');return d;
}
async function put(file:Blob,kind:'audio'|'image',progress?:(n:number)=>void){
 const type=file.type;if(!type)throw Error('File type is missing');
 const {url,key}=await api('upload','POST',{type,size:file.size,kind});
 await new Promise<void>((resolve,reject)=>{const x=new XMLHttpRequest();x.open('PUT',url);x.setRequestHeader('Content-Type',type);x.upload.onprogress=e=>{if(e.lengthComputable)progress?.(Math.round(100*e.loaded/e.total))};x.onload=()=>x.status>=200&&x.status<300?resolve():reject(Error('Storage upload failed'));x.onerror=()=>reject(Error('Network upload failed'));x.send(file)});return key as string;
}
type Item={file:File;title:string;artist:string;album:string;duration:number;image?:Blob;hash:string;state:string;progress:number;error?:string};
export function Admin({section}:{section:string}){
 const router=useRouter();const [data,setData]=useState<Catalog>(empty),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[username,setUsername]=useState('admin'),[password,setPassword]=useState('');
 const load=()=>api('admin').then(setData).catch(e=>setMessage(e.message));
 useEffect(()=>{if(section!=='login')void load()},[section]);
 const run=async(fn:()=>Promise<void>)=>{setBusy(true);setMessage('');try{await fn()}catch(e){setMessage(e instanceof Error?e.message:'Operation failed')}finally{setBusy(false)}};
 if(section==='login')return <div className="admin-wrap"><Link href="/"><Brand/></Link><h1 className="page-title">Admin studio</h1><form className="admin-form" onSubmit={e=>{e.preventDefault();void run(async()=>{await api('login','POST',{username,password});router.push('/admin');router.refresh()})}}><label>Username<input value={username} onChange={e=>setUsername(e.target.value)} autoComplete="username" required/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password" required/></label><button className="primary" disabled={busy}>Sign in</button>{message&&<p role="alert">{message}</p>}</form></div>;
 return <div className="admin-wrap"><header className="admin-nav"><Link href="/"><Brand/></Link>{[['Dashboard','/admin'],['Songs','/admin/songs'],['Categories','/admin/categories'],['Playlists','/admin/playlists'],['Settings','/admin/settings']].map(([n,h])=><Link key={h} href={h}>{n}</Link>)}<button onClick={()=>void run(async()=>{await api('logout','POST');router.push('/admin/login');router.refresh()})}><LogOut size={16}/> Logout</button></header>
 {message&&<p role="alert">{message}</p>}
 {section==='dashboard'&&<><div className="eyebrow">ADMIN STUDIO</div><h1 className="page-title">Library overview</h1><div className="stat-grid">{[['Total songs',data.songs.length],['Published',data.songs.filter(s=>s.status==='published').length],['Drafts',data.songs.filter(s=>s.status==='draft').length],['Categories',data.categories.length],['Playlists',data.playlists.length],['Recorded plays',data.songs.reduce((n,s)=>n+s.playCount,0)]].map(([n,v])=><div className="stat" key={n}><b>{v}</b>{n}</div>)}</div><div className="admin-actions"><Link href="/admin/songs">Upload / manage songs</Link><Link href="/admin/categories">Create category</Link><Link href="/admin/playlists">Create playlist</Link></div><h2>Recently uploaded</h2>{data.songs.slice(0,5).map(s=><p key={s.id}>{s.title} · {s.artist}</p>)}<h2>Most played</h2>{[...data.songs].sort((a,b)=>b.playCount-a.playCount).slice(0,5).map(s=><p key={s.id}>{s.title} · {s.playCount} plays</p>)}</>}
 {section==='songs'&&<Songs data={data} reload={load} run={run} busy={busy}/>}
 {(section==='categories'||section==='playlists')&&<Collections key={section} kind={section} data={data} reload={load} run={run}/>}
 {section==='settings'&&<><h1 className="page-title">Settings</h1><p className="muted">Admin credentials, database and storage are configured through server environment variables. See the deployment guide in README.md.</p></>}
 </div>
}
type Run=(fn:()=>Promise<void>)=>Promise<void>;
function Songs({data,reload,run,busy}:{data:Catalog;reload:()=>Promise<void>;run:Run;busy:boolean}){
 const [items,setItems]=useState<Item[]>([]),[cats,setCats]=useState<string[]>([]),[publish,setPublish]=useState(false),[editing,setEditing]=useState<Song|null>(null),[editPlaylists,setEditPlaylists]=useState<string[]>([]),[filter,setFilter]=useState('');
 async function add(files:FileList|File[]){await run(async()=>{const next:Item[]=[];for(const file of Array.from(files)){if(!audioTypes.includes(file.type)||file.size>200*1024*1024)continue;const m=await metadata(file);const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))).map(x=>x.toString(16).padStart(2,'0')).join('');next.push({file,...m,artist:m.artist||'Unknown artist',hash,state:'Ready',progress:0})}setItems(v=>[...v,...next]);if(!next.length)throw Error('No supported files selected. Use MP3, WAV, M4A, OGG or AAC under 200 MB.')})}
 function patch(i:number,p:Partial<Item>){setItems(v=>v.map((x,j)=>i===j?{...x,...p}:x))}
 async function upload(){await run(async()=>{let cursor=0;async function worker(){while(cursor<items.length){const i=cursor++,it=items[i];if(it.state==='Uploaded')continue;patch(i,{state:'Uploading',progress:0,error:undefined});try{
 if(!it.duration)throw Error('Audio duration could not be read');
 if(data.songs.some(s=>s.contentHash===it.hash))throw Error('Duplicate file');
 const key=await put(it.file,'audio',n=>patch(i,{progress:n}));const coverKey=it.image?await put(it.image,'image'):null;
 await api('songs','POST',{title:it.title,artist:it.artist,album:it.album,duration:it.duration,fileSize:it.file.size,mimeType:it.file.type,contentHash:it.hash,audioKey:key,coverKey,categoryIds:cats,status:publish?'published':'draft'});patch(i,{state:'Uploaded',progress:100});
 }catch(e){patch(i,{state:'Failed',error:e instanceof Error?e.message:'Upload failed'})}}}
 await Promise.all(Array.from({length:3},worker));await reload();
 })} 
 async function save(){if(!editing)return;await run(async()=>{await api('songs/'+editing.id,'PUT',{...editing,playlistIds:editPlaylists});setEditing(null);await reload()})}
 return <><h1 className="page-title">Songs</h1><div className="dropzone" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void add(e.dataTransfer.files)}}><Upload/><p>Drop audio files here or select multiple files</p><input type="file" multiple accept=".mp3,.wav,.m4a,.ogg,.aac,audio/*" disabled={busy} onChange={e=>{if(e.target.files)void add(e.target.files);e.target.value=''}}/></div>
 {items.length>0&&<div className="admin-form"><h3>Upload review</h3>{items.map((it,i)=><div className="admin-item" key={i}><div><input className="admin-input" aria-label="Title" value={it.title} onChange={e=>patch(i,{title:e.target.value})}/><input className="admin-input" aria-label="Artist" value={it.artist} onChange={e=>patch(i,{artist:e.target.value})}/><input className="admin-input" aria-label="Album" value={it.album} onChange={e=>patch(i,{album:e.target.value})}/><p>{it.state} {it.progress}% {it.error}</p><progress value={it.progress} max={100}/></div><button disabled={busy} onClick={()=>setItems(v=>v.filter((_,j)=>j!==i))}><Trash2 size={16}/></button></div>)}
 <div>Assign categories</div>{data.categories.map(c=><label key={c.id}><input type="checkbox" checked={cats.includes(c.id)} onChange={()=>setCats(v=>v.includes(c.id)?v.filter(x=>x!==c.id):[...v,c.id])}/>{c.name}</label>)}
 <label><input type="checkbox" checked={publish} onChange={e=>setPublish(e.target.checked)}/> Publish immediately</label><button className="primary" disabled={busy} onClick={()=>void upload()}>Upload / retry failed</button></div>}
 {editing&&<div className="admin-form"><h3>Edit song</h3>{(['title','artist','album','description'] as const).map(k=><label key={k}>{k}<input value={editing[k]||''} onChange={e=>setEditing({...editing,[k]:e.target.value})}/></label>)}
 <label>Status<select value={editing.status} onChange={e=>setEditing({...editing,status:e.target.value})}><option>draft</option><option>published</option></select></label>
 <label><input type="checkbox" checked={editing.isFeatured} onChange={e=>setEditing({...editing,isFeatured:e.target.checked})}/> Featured</label>
 {data.categories.map(c=><label key={c.id}><input type="checkbox" checked={editing.categoryIds.includes(c.id)} onChange={()=>setEditing({...editing,categoryIds:editing.categoryIds.includes(c.id)?editing.categoryIds.filter(x=>x!==c.id):[...editing.categoryIds,c.id]})}/>{c.name}</label>)}
 <div>Playlists</div>{data.playlists.map(p=><label key={p.id}><input type="checkbox" checked={editPlaylists.includes(p.id)} onChange={()=>setEditPlaylists(v=>v.includes(p.id)?v.filter(x=>x!==p.id):[...v,p.id])}/>{p.name}</label>)}
 <label>Change cover<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)void run(async()=>{const key=await put(f,'image');setEditing(s=>s?{...s,coverKey:key}:s)})}}/></label>
 <div className="admin-actions"><button className="primary" onClick={()=>void save()}>Save</button><button onClick={()=>setEditing(null)}>Cancel</button></div></div>}
 <input className="admin-input" placeholder="Filter songs" value={filter} onChange={e=>setFilter(e.target.value)}/>
 <div className="admin-list">{data.songs.filter(s=>(s.title+' '+s.artist).toLowerCase().includes(filter.toLowerCase())).map(s=><div className="admin-item" key={s.id}><span>{s.title} · {s.artist} · {s.status}<audio controls preload="none" src={'/api/audio/'+s.id}/></span><div className="admin-actions"><button onClick={()=>{setEditing(s);setEditPlaylists(data.playlists.filter(p=>p.songIds.includes(s.id)).map(p=>p.id))}}>Edit</button><button onClick={()=>{if(confirm('Permanently delete this song?'))void run(async()=>{await api('songs/'+s.id,'DELETE');await reload()})}}>Delete</button></div></div>)}</div></>
}
function Collections({kind,data,reload,run}:{kind:'categories'|'playlists';data:Catalog;reload:()=>Promise<void>;run:Run}){
 const blank={id:'',name:'',description:'',coverKey:null as string|null,isActive:true,isFeatured:false,status:'draft',songIds:[] as string[]};
 const [form,setForm]=useState(blank),[selected,setSelected]=useState('');
 const rows=kind==='categories'?data.categories:data.playlists;
 function edit(id:string){const r=rows.find(x=>x.id===id);if(!r)return;setForm({...blank,...r,description:r.description||'',...('songIds'in r?{songIds:r.songIds}:{})})}
 function move(i:number,d:number){const a=[...form.songIds];if(i+d<0||i+d>=a.length)return;[a[i],a[i+d]]=[a[i+d],a[i]];setForm({...form,songIds:a})}
 return <><h1 className="page-title">{kind}</h1><form className="admin-form" onSubmit={e=>{e.preventDefault();void run(async()=>{await api(kind+(form.id?'/'+form.id:''),form.id?'PUT':'POST',form);setForm(blank);await reload()})}}>
 <label>Name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label>Description<textarea value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
 <label>Cover<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)void run(async()=>{const key=await put(f,'image');setForm(s=>({...s,coverKey:key}))})}}/></label>
 {kind==='categories'?<label><input type="checkbox" checked={form.isActive} onChange={e=>setForm({...form,isActive:e.target.checked})}/> Active</label>:<>
 <label>Status<select value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option>draft</option><option>published</option></select></label><label><input type="checkbox" checked={form.isFeatured} onChange={e=>setForm({...form,isFeatured:e.target.checked})}/> Featured</label>
 <label>Add song<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Select song</option>{data.songs.filter(s=>!form.songIds.includes(s.id)).map(s=><option key={s.id} value={s.id}>{s.title} · {s.artist}</option>)}</select></label><button type="button" onClick={()=>{if(selected&&!form.songIds.includes(selected))setForm({...form,songIds:[...form.songIds,selected]});setSelected('')}}>Add</button>
 {form.songIds.map((id,i)=><div className="admin-item" key={id} draggable onDragStart={e=>e.dataTransfer.setData('text/plain',String(i))} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const from=Number(e.dataTransfer.getData('text/plain'));if(Number.isInteger(from)&&from>=0&&from<form.songIds.length)move(from,i-from)}}>{data.songs.find(s=>s.id===id)?.title}<div><button type="button" onClick={()=>move(i,-1)}><ArrowUp size={15}/></button><button type="button" onClick={()=>move(i,1)}><ArrowDown size={15}/></button><button type="button" onClick={()=>setForm({...form,songIds:form.songIds.filter(x=>x!==id)})}>Remove</button></div></div>)}</>}
 <div className="admin-actions"><button className="primary">Save</button><button type="button" onClick={()=>setForm(blank)}>Clear</button></div></form>
 {rows.map(r=><div className="admin-item" key={r.id}>{r.name}<div className="admin-actions"><button onClick={()=>edit(r.id)}>Edit</button><button onClick={()=>{if(confirm('Delete this collection?'))void run(async()=>{await api(kind+'/'+r.id,'DELETE');await reload()})}}>Delete</button></div></div>)}</>
}
