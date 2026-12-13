import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { defaultWebsite, publicWebsiteSchema } from "./control-center";
export async function readWebsite() {
 const key=process.env["SUPABASE_PUBLISHABLE_KEY"]!,url=process.env["SUPABASE_URL"]!;
 const db=createClient<Database>(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>{const h=new Headers(init?.headers);if(key.startsWith("sb_")&&h.get("Authorization")===`Bearer ${key}`)h.delete("Authorization");h.set("apikey",key);return fetch(input,{...init,headers:h});}}});
 const {data,error}=await db.rpc("public_website");
 if(error) {console.error("Website settings unavailable",error.message);return defaultWebsite;}
 return publicWebsiteSchema.parse(data);
}
