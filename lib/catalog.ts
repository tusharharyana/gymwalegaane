import {database} from './db';
import {songs,categories,playlists,songCategories,playlistSongs,playbackEvents} from '../db/schema';
import {eq,and,desc,asc,sql,inArray} from 'drizzle-orm';
export async function catalog(admin=false,offset=0,limit=10000){
 const db=database();
 const [ss,cc,pp,ps]=await Promise.all([
 db.select().from(songs).where(admin?undefined:eq(songs.status,'published')).orderBy(desc(songs.createdAt),desc(songs.id)).limit(limit).offset(offset),
 db.select().from(categories).where(admin?undefined:eq(categories.isActive,true)).orderBy(asc(categories.name)),
 db.select().from(playlists).where(admin?undefined:eq(playlists.status,'published')).orderBy(desc(playlists.createdAt)),
 db.select({playlistId:playlistSongs.playlistId,songId:playlistSongs.songId,position:playlistSongs.position}).from(playlistSongs).innerJoin(songs,eq(playlistSongs.songId,songs.id)).where(admin?undefined:eq(songs.status,'published')).orderBy(asc(playlistSongs.position))
 ]);
 const sc=ss.length?await db.select().from(songCategories).where(inArray(songCategories.songId,ss.map(s=>s.id))):[];
 const cats=new Map<string,string[]>(),tracks=new Map<string,string[]>();
 for(const x of sc){const a=cats.get(x.songId)||[];a.push(x.categoryId);cats.set(x.songId,a)}
 for(const x of ps){const a=tracks.get(x.playlistId)||[];a.push(x.songId);tracks.set(x.playlistId,a)}
 return {songs:ss.map(s=>({...s,categoryIds:cats.get(s.id)||[]})),categories:cc,playlists:pp.map(p=>({...p,songIds:tracks.get(p.id)||[]})),nextOffset:ss.length===limit?offset+limit:null};
}
export async function recordPlay(songId:string,session:string){
 const db=database();
 await db.transaction(async tx=>{
  const [song]=await tx.select().from(songs).where(and(eq(songs.id,songId),eq(songs.status,'published'))).for('update');
  if(!song)return;
  const [recent]=await tx.select().from(playbackEvents).where(and(eq(playbackEvents.songId,songId),eq(playbackEvents.anonymousSessionId,session),sql`played_at > now() - interval '30 seconds'`)).limit(1);
  if(recent)return;
  await tx.insert(playbackEvents).values({songId,anonymousSessionId:session});
  await tx.update(songs).set({playCount:sql`${songs.playCount}+1`}).where(eq(songs.id,songId));
 });
}
