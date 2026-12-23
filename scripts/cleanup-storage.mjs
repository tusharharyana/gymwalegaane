import {S3Client,ListObjectsV2Command,DeleteObjectCommand} from '@aws-sdk/client-s3';
import pg from 'pg';
try{process.loadEnvFile('.env.local')}catch{}
const {DATABASE_URL,R2_ACCOUNT_ID,R2_ENDPOINT,R2_BUCKET_NAME,R2_ACCESS_KEY_ID,R2_SECRET_ACCESS_KEY}=process.env;
if(!DATABASE_URL||!R2_BUCKET_NAME||!R2_ACCESS_KEY_ID||!R2_SECRET_ACCESS_KEY||(!R2_ENDPOINT&&!R2_ACCOUNT_ID))throw Error('Database and R2 configuration required');
const s3=new S3Client({region:'auto',endpoint:R2_ENDPOINT||`https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,credentials:{accessKeyId:R2_ACCESS_KEY_ID,secretAccessKey:R2_SECRET_ACCESS_KEY}});
const db=new pg.Client({connectionString:DATABASE_URL});await db.connect();
try{
 const refs=await db.query('SELECT audio_key AS key FROM songs UNION SELECT cover_key FROM songs UNION SELECT cover_key FROM categories UNION SELECT cover_key FROM playlists');
 const used=new Set(refs.rows.map(r=>r.key));let token;
 do{
  const page=await s3.send(new ListObjectsV2Command({Bucket:R2_BUCKET_NAME,ContinuationToken:token}));
  for(const obj of page.Contents||[]){
   if(!obj.Key||! /^(audio|image)\/[a-f0-9-]{36}$/.test(obj.Key)||used.has(obj.Key)||!obj.LastModified||Date.now()-obj.LastModified.getTime()<86400000)continue;
   console.log(process.argv.includes('--delete')?'Deleting':'Would delete',obj.Key);
   if(process.argv.includes('--delete')){
    // Recheck references immediately before deletion.
    const r=await db.query('SELECT 1 FROM songs WHERE audio_key=$1 OR cover_key=$1 UNION ALL SELECT 1 FROM categories WHERE cover_key=$1 UNION ALL SELECT 1 FROM playlists WHERE cover_key=$1 LIMIT 1',[obj.Key]);
    if(!r.rowCount)await s3.send(new DeleteObjectCommand({Bucket:R2_BUCKET_NAME,Key:obj.Key}));
   }
  }
  token=page.NextContinuationToken;
 }while(token);
}finally{await db.end()}
