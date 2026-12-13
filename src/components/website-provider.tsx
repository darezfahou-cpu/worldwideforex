import { createContext, useContext, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { WebsiteContent } from "@/lib/control-center";
import { defaultWebsite } from "@/lib/control-center";
import { getWebsite } from "@/lib/website.functions";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable-client";
export const WebsiteContext=createContext(defaultWebsite);
export const useWebsite=()=>useContext(WebsiteContext);
export function WebsiteProvider({children}:{children:ReactNode}) {
 const {data=defaultWebsite}=useQuery({queryKey:["website"],queryFn:()=>getWebsite(),staleTime:30000,refetchInterval:60000});
 const path=useRouterState({select:s=>s.location.pathname});
 const [owner,setOwner]=useState(false);
 const {data:session}=lovable.auth.useSession();const uid=session?.user.id;
 useEffect(()=>{if(!uid){setOwner(false);return;}void supabase.rpc("is_super_admin").then(r=>setOwner(r.data===true));},[path,uid]);
 useEffect(()=>{if(!data.content.logo_url)return;const icon=document.querySelector<HTMLLinkElement>('link[rel="icon"]');if(icon){icon.href=data.content.logo_url;icon.removeAttribute("type")}},[data.content.logo_url]);
 const blocked=data.maintenance&&!owner&&!path.startsWith("/auth");
 return <WebsiteContext.Provider value={data}>{blocked?<main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 p-6 text-center"><h1 className="text-3xl font-semibold">Scheduled maintenance</h1><p className="text-muted-foreground">{data.maintenance_message}</p><a href="/auth" className="text-primary underline">Administrator sign in</a></main>:children}</WebsiteContext.Provider>;
}
export function WebsitePreview({content,children}:{content:WebsiteContent;children:ReactNode}) {return <WebsiteContext.Provider value={{...defaultWebsite,content}}>{children}</WebsiteContext.Provider>}
