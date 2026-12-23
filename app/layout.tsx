import type {Metadata,Viewport} from 'next';
import './style.css';
import {Pwa} from '../components/pwa';
import {PlayerProvider} from '../components/player';
export const metadata:Metadata={metadataBase:new URL(process.env.NEXT_PUBLIC_APP_URL||'http://localhost:3000'),title:{default:'Gym Wale Gaane',template:'%s | Gym Wale Gaane'},description:'Train Hard. Play Loud. Discover your ultimate workout soundtrack.',icons:{icon:'/mark.svg'},manifest:'/manifest.webmanifest',openGraph:{title:'Gym Wale Gaane',description:'Train Hard. Play Loud.',images:['/hero.svg']}};
export const viewport:Viewport={themeColor:'#080808',width:'device-width',initialScale:1};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body><Pwa/><PlayerProvider>{children}</PlayerProvider></body></html>}
