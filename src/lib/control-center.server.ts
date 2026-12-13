import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { contentSchema,settingsSchema } from "./control-center";
export async function readControlCenter(caller:SupabaseClient<Database>,q:string,page:number) {
 const {data:allowed,error}=await caller.rpc("is_super_admin");if(error||!allowed)throw new Error("Super Admin permission required");
 const {supabaseAdmin:db}=await import("@/integrations/supabase/client.server");
 const start=page*50,needle=q.replace(/[%_,().]/g,"");
 const profilesQuery=db.from("profiles").select("*",{count:"exact"}).order("created_at",{ascending:false}).range(start,start+49);
 if(needle)profilesQuery.or(`full_name.ilike.%${needle}%,email.ilike.%${needle}%`);
 const [profiles,controls,accounts,content,settings,audit]=await Promise.all([
 profilesQuery,db.from("account_controls").select("*").range(start,start+49),db.from("brokerage_accounts").select("*").range(start,start+49),db.from("website_content").select("*").eq("id",1).single(),db.from("platform_settings").select("*").eq("id",1).single(),db.from("admin_audit_logs").select("*").order("created_at",{ascending:false}).range(start,start+49)]);
 for(const r of [profiles,controls,accounts,content,settings,audit])if(r.error)throw new Error(r.error.message);
 const [markets,txs,positions,corrections,totals]=await Promise.all([db.from("brokerage_instruments").select("*").order("symbol"),db.from("brokerage_transactions").select("*").order("created_at",{ascending:false}).range(start,start+49),db.from("brokerage_positions").select("*").order("opened_at",{ascending:false}).range(start,start+49),db.from("balance_corrections").select("*").order("created_at",{ascending:false}).range(start,start+49),caller.rpc("super_admin_totals")]);
 for(const r of [markets,txs,positions,corrections,totals])if(r.error)throw new Error(r.error.message);
 return {profiles:profiles.data??[],customerCount:profiles.count??0,controls:controls.data??[],accounts:accounts.data??[],content:{draft:contentSchema.parse(content.data?.draft),published:contentSchema.parse(content.data?.published),revision:content.data?.revision??0},settings:settingsSchema.parse(settings.data?.settings),audit:audit.data??[],markets:markets.data??[],transactions:txs.data??[],positions:positions.data??[],corrections:corrections.data??[],totals:totals.data};
}
