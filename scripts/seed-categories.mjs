import pg from 'pg';
try{process.loadEnvFile('.env.local')}catch{}
if(!process.env.DATABASE_URL)throw Error('DATABASE_URL is required');
const db=new pg.Client({connectionString:process.env.DATABASE_URL});
await db.connect();
try{
 for(const name of ['Beast Mode','Punjabi','Haryanvi','Hindi','English','Phonk','Hip Hop','Rap','Hardstyle','Workout Motivation','Heavy Lifting','Cardio','Warm Up','Cool Down']){
  const slug=name.toLowerCase().replaceAll(' ','-');
  await db.query('INSERT INTO categories(name,slug) VALUES($1,$2) ON CONFLICT(slug) DO NOTHING',[name,slug]);
 }
 console.log('Optional categories installed');
}finally{await db.end()}
