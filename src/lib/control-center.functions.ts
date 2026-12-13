import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { controlActionSchema } from "./control-center";
export const getControlCenter=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator(z.object({q:z.string().max(100),page:z.number().int().min(0).max(100000)})).handler(async({context,data})=>{
 const {readControlCenter}=await import("./control-center.server");return readControlCenter(context.supabase,data.q,data.page);
});
export const saveControlAction=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator(z.object({operation:controlActionSchema,reason:z.string().trim().min(5).max(2000),confirmed:z.literal(true)})).handler(async({context,data})=>{
 const {data:allowed,error}=await context.supabase.rpc("is_super_admin");if(error||!allowed)throw new Error("Super Admin permission required");
 const {data:result,error:err}=await context.supabase.rpc("super_admin_action",{_action:data.operation.action,_data:data.operation.data,_reason:data.reason});if(err)throw new Error(err.message);return result;
});
export const checkLiveProvider=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const {data:allowed,error}=await context.supabase.rpc("is_super_admin");if(error||!allowed)throw new Error("Super Admin permission required");
 const {readMarket}=await import("./live-market.server");return readMarket();
});
