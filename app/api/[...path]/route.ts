import {NextResponse} from 'next/server';
import {randomUUID} from 'node:crypto';
import {eq,and} from 'drizzle-orm';
import {z} from 'zod';
import {database} from '../../../lib/db';
import {songs,categories,playlists,songCategories,playlistSongs} from '../../../db/schema';
import {authenticated,credentials,login,logout,sameOrigin} from '../../../lib/auth';
import {uploadUrl,playbackUrl,inspectObject,removeObject} from '../../../lib/storage';
import {uploadSchema,songSchema,collectionSchema} from '../../../lib/validation';
import {rateLimited} from '../../../lib/rate-limit';
import {catalog,recordPlay} from '../../../lib/catalog';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const attempts=new Map<string,{n:number,until:number}>();
function limited(key:string,max:number){const now=Date.now();if(attempts.size>10000)for(const [k,v] of attempts)if(v.until<now)attempts.delete(k);let a=attempts.get(key);if(!a||a.until<now){a={n:0,until:now+60000};attempts.set(key,a)}return ++a.n>max}
const fail=(message:string,status=400)=>NextResponse.json({error:message},{status});
const ok=(data:unknown)=>NextResponse.json(data,{headers:{'Cache-Control':'no-store'}});
type Context={params:Promise<{path:string[]}>};
export async function GET(req:Request,ctx:Context){try{
 const {path}=await ctx.params; const [area,id]=path;
 if(area==='catalog'){const raw=Number(new URL(req.url).searchParams.get('offset')||0);const offset=Number.isSafeInteger(raw)&&raw>=0?Math.min(raw,1000000):0;return ok(await catalog(false,offset,250));}
 if(area==='admin'){if(!await authenticated())return fail('Unauthorized',401);return ok(await catalog(true))}
 if(area==='audio'||area==='cover'){
  if(!id||!z.string().uuid().safeParse(id).success)return fail('Not found',404);
  const db=database();const [s]=await db.select().from(songs).where(eq(songs.id,id));
  let key=s&&(s.status==='published'||await authenticated())?(area==='audio'?s.audioKey:s.coverKey):null;
  if(area==='cover'&&!key){const [c]=await db.select().from(categories).where(eq(categories.id,id));const [p]=await db.select().from(playlists).where(eq(playlists.id,id));key=c&&(c.isActive||await authenticated())?c.coverKey:p&&(p.status==='published'||await authenticated())?p.coverKey:null}
  if(!key)return fail('Not found',404);
  return NextResponse.redirect(await playbackUrl(key));
 }
 return fail('Not found',404);
 }catch{return fail('Service temporarily unavailable',503)}}
function slug(s:string){return (s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100)||'item')+'-'+randomUUID().slice(0,8)}
export async function POST(req:Request,ctx:Context){return mutate(req,ctx)}
export async function PUT(req:Request,ctx:Context){return mutate(req,ctx)}
export async function DELETE(req:Request,ctx:Context){return mutate(req,ctx)}
async function mutate(req:Request,ctx:Context){try{
 if(!sameOrigin(req))return fail('Invalid origin',403);
 const {path}=await ctx.params;const [area,id]=path;
 const ip=(req.headers.get('x-forwarded-for')||'local').split(',')[0].trim();
 if(limited('api:'+ip,300))return fail('Too many requests',429);
 if(area==='login'&&req.method==='POST'){
  if(limited('login:'+ip,10)||await rateLimited(req,'login',10))return fail('Too many login attempts. Try again in a minute.',429);
  const body=z.object({username:z.string().max(200),password:z.string().max(500)}).parse(await req.json());
  if(!credentials(body.username,body.password))return fail('Invalid credentials',401);
  await login();return ok({success:true});
 }
 if(area==='plays'&&req.method==='POST'){
  if(await rateLimited(req,'plays',120))return fail('Too many requests',429);
  const b=z.object({songId:z.string().uuid(),session:z.string().uuid()}).parse(await req.json());
  await recordPlay(b.songId,b.session);return ok({success:true});
 }
 if(!await authenticated())return fail('Unauthorized',401);
 if(area==='logout'){await logout();return ok({success:true})}
 if(area==='upload'&&req.method==='POST'){
  const b=uploadSchema.parse(await req.json());const key=b.kind+'/'+randomUUID();
  return ok({key,url:await uploadUrl(key,b.type)});
 }
 const db=database();
 if(id&&!z.string().uuid().safeParse(id).success)return fail('Invalid ID');
 if(area==='songs'){
  if(req.method==='DELETE'&&id){
   const [s]=await db.delete(songs).where(eq(songs.id,id)).returning();
   if(s){await Promise.allSettled([removeObject(s.audioKey),...(s.coverKey?[removeObject(s.coverKey)]:[])]);}
   return ok({success:true});
  }
  const b=songSchema.parse(await req.json());
  if(!id){const head=await inspectObject(b.audioKey);if(head.ContentLength!==b.fileSize||head.ContentType!==b.mimeType)return fail('Uploaded file does not match');
   const [dup]=await db.select().from(songs).where(eq(songs.contentHash,b.contentHash));if(dup)return fail('Duplicate audio file',409);
  }
  const {categoryIds,playlistIds,...fields}=b;
  const result=await db.transaction(async tx=>{
   let sid=id;
   if(sid){const [s]=await tx.update(songs).set({...fields,updatedAt:new Date()}).where(eq(songs.id,sid)).returning();if(!s)throw new Error('Missing song');
    await tx.delete(songCategories).where(eq(songCategories.songId,sid));
   }else{const [s]=await tx.insert(songs).values({...fields,slug:slug(b.title)}).returning();sid=s.id}
   if(categoryIds.length)await tx.insert(songCategories).values([...new Set(categoryIds)].map(categoryId=>({songId:sid!,categoryId})));
   if(id){
    const existing=await tx.select().from(playlistSongs).where(eq(playlistSongs.songId,sid!));
    for(const row of existing)if(!playlistIds.includes(row.playlistId))await tx.delete(playlistSongs).where(and(eq(playlistSongs.songId,sid!),eq(playlistSongs.playlistId,row.playlistId)));
   }
   const existingIds=id?(await tx.select().from(playlistSongs).where(eq(playlistSongs.songId,sid!))).map(x=>x.playlistId):[];
   for(const playlistId of [...new Set(playlistIds)].filter(x=>!existingIds.includes(x))){
    await tx.select().from(playlists).where(eq(playlists.id,playlistId)).for('update');
    const rows=await tx.select().from(playlistSongs).where(eq(playlistSongs.playlistId,playlistId));
    await tx.insert(playlistSongs).values({playlistId,songId:sid!,position:rows.length?Math.max(...rows.map(r=>r.position))+1:0});
   }
   return sid;
  });return ok({id:result});
 }
 if(area==='categories'||area==='playlists'){
  if(req.method==='DELETE'&&id){await db.delete(area==='categories'?categories:playlists).where(eq(area==='categories'?categories.id:playlists.id,id));return ok({success:true})}
  const b=collectionSchema.parse(await req.json());
  if(area==='categories'){
   const fields={name:b.name,description:b.description,coverKey:b.coverKey,isActive:b.isActive,updatedAt:new Date()};
   const [row]=id?await db.update(categories).set(fields).where(eq(categories.id,id)).returning():await db.insert(categories).values({...fields,slug:slug(b.name)}).returning();return ok(row);
  }
  const row=await db.transaction(async tx=>{
   const fields={name:b.name,description:b.description,coverKey:b.coverKey,isFeatured:b.isFeatured,status:b.status,updatedAt:new Date()};
   const [p]=id?await tx.update(playlists).set(fields).where(eq(playlists.id,id)).returning():await tx.insert(playlists).values({...fields,slug:slug(b.name)}).returning();
   if(!p)throw new Error('Missing playlist');
   await tx.delete(playlistSongs).where(eq(playlistSongs.playlistId,p.id));
   const ids=[...new Set(b.songIds)];if(ids.length)await tx.insert(playlistSongs).values(ids.map((songId,position)=>({playlistId:p.id,songId,position})));
   return p;
  });return ok(row);
 }
 return fail('Not found',404);
 }catch(e){if(e instanceof z.ZodError)return fail('Invalid input');return fail('Operation failed. Check configuration or try again.',503)}}
