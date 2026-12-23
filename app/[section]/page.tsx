import {Discovery} from '../../components/discovery';
import {notFound} from 'next/navigation';
export default async function Section({params}:{params:Promise<{section:string}>}){const {section}=await params;if(!['explore','songs','playlists','favorites','recent'].includes(section))notFound();return <Discovery section={section}/>}
