import { z } from "zod";
const text = z.string().max(4000);
const image = z.string().refine(v => !v || /^https:\/\//.test(v), "Use a secure HTTPS image URL");
const depositImagePath = z.string().regex(/^current\.(?:png|jpg|webp)$/, "Upload a supported deposit image");
export const contentSchema = z.object({
  brand: z.string().max(80).optional(), tagline: z.string().max(80).optional(), logo_url: image.optional(), hero_image: image.optional(), deposit_image_path: depositImagePath.optional(), announcement: text.optional(), hero_eyebrow: text.optional(), hero_title: text.optional(), hero_text: text.optional(), cta_title: text.optional(), cta_text: text.optional(), footer_text: text.optional(), support_email: z.string().email().or(z.literal("")).optional(), support_whatsapp: z.string().regex(/^[+\d ()-]*$/).max(30).optional(),
  nav_services: text.optional(), nav_markets: text.optional(), nav_why: text.optional(), nav_faq: text.optional(), services_title: text.optional(), markets_title: text.optional(), why_title: text.optional(), faq_title: text.optional(),
  services: z.array(z.object({title:text,text})).max(6).optional(), reasons: z.array(z.object({title:text,text})).max(4).optional(), insights: z.array(z.object({tag:text,title:text,text})).max(3).optional(), faqs: z.array(z.object({q:text,a:text})).max(30).optional(),
}).strict();
export type WebsiteContent = z.infer<typeof contentSchema>;
export const settingsSchema = z.object({ maintenance:z.boolean(), maintenance_message:z.string().min(3).max(300), deposit_min:z.number().finite().positive(), deposit_max:z.number().finite().max(1000000), withdrawal_min:z.number().finite().positive(), withdrawal_max:z.number().finite().max(1000000), notifications:z.boolean(),live_enabled:z.boolean() }).refine(s=>s.deposit_max>=s.deposit_min&&s.withdrawal_max>=s.withdrawal_min,"Maximum limits cannot be below minimum limits");
export type PlatformSettings = z.infer<typeof settingsSchema>;
export const controlActionSchema = z.discriminatedUnion("action",[
 z.object({action:z.literal("save_content"),data:contentSchema}),z.object({action:z.literal("publish_content"),data:z.object({})}),z.object({action:z.literal("save_settings"),data:settingsSchema}),
 z.object({action:z.literal("customer"),data:z.object({user_id:z.string().uuid(),status:z.enum(["active","suspended"]),trading_restricted:z.boolean(),funding_restricted:z.boolean(),admin_note:z.string().max(2000)})}),
 z.object({action:z.literal("market"),data:z.object({symbol:z.string().min(3).max(12),enabled:z.boolean(),spread_pips:z.number().finite().min(0.1).max(50),commission_per_lot:z.number().finite().min(0).max(100)})}),
 z.object({action:z.literal("correction"),data:z.object({user_id:z.string().uuid(),account_type:z.enum(["demo","brokerage"]),amount:z.number().finite().min(-1000000).max(1000000).refine(n=>n!==0&&Math.abs(n*100-Math.round(n*100))<1e-8),reference:z.string().min(3).max(200)})}),
 z.object({action:z.literal("transaction_note"),data:z.object({id:z.string().uuid(),note:z.string().max(2000)})}),
]);
export type ControlAction = z.infer<typeof controlActionSchema>;
export const publicWebsiteSchema = z.object({content:contentSchema,revision:z.number(),maintenance:z.boolean(),maintenance_message:z.string(),notifications:z.boolean()});
export const defaultWebsite: z.infer<typeof publicWebsiteSchema> = {content:{},revision:0,maintenance:false,maintenance_message:"Scheduled maintenance. Please check back soon.",notifications:true};
export const settingsDefaults: PlatformSettings = {maintenance:false,maintenance_message:"Scheduled maintenance. Please check back soon.",deposit_min:0.01,deposit_max:1000000,withdrawal_min:0.01,withdrawal_max:1000000,notifications:true,live_enabled:true};
