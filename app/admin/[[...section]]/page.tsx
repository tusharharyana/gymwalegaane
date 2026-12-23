import {authenticated} from '../../../lib/auth';
import {redirect,notFound} from 'next/navigation';
import {Admin} from '../../../components/admin';
export const dynamic='force-dynamic';
export const metadata={title:'Admin studio',robots:{index:false,follow:false}};
export default async function AdminPage({params}:{params:Promise<{section?:string[]}>}){
 const section=(await params).section?.[0]||'dashboard';
 if(!['login','dashboard','songs','categories','playlists','settings'].includes(section))notFound();
 const authed=await authenticated();
 if(section!=='login'&&!authed)redirect('/admin/login');
 if(section==='login'&&authed)redirect('/admin');
 return <Admin section={section}/>;
}
