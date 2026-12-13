import { createServerFn } from "@tanstack/react-start";
export const getWebsite=createServerFn({method:"GET"}).handler(async()=>{const {readWebsite}=await import("./website.server");return readWebsite()});
