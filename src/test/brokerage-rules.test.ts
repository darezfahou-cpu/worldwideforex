import { describe, expect, it } from "vitest";
import { fundInput, orderInput, requiredMargin, riskError, withdrawalLimit } from "@/lib/brokerage";
describe("independent Real account rules", () => {
 it("uses USD notional and leverage for margin", () => { expect(requiredMargin("EUR/USD", 0.1, 1.1, 100)).toBe(110); expect(requiredMargin("USD/JPY", 0.1, 160, 100)).toBe(100); });
 it("accepts only 0.01 to 10 lots in hundredth steps", () => { expect(orderInput.safeParse({symbol:"EUR/USD",side:"buy",lots:0.01,sl:null,tp:null}).success).toBe(true); for(const lots of [0,10.01,0.015,Infinity]) expect(orderInput.safeParse({symbol:"EUR/USD",side:"buy",lots,sl:null,tp:null}).success).toBe(false); });
 it("buy risk levels protect the loss side and target the profit side", () => { expect(riskError("buy",1.1,1.0998,1.099,1.101)).toBeNull(); expect(riskError("buy",1.1,1.0998,1.0999,1.101)).not.toBeNull(); expect(riskError("buy",1.1,1.0998,null,1.1)).not.toBeNull(); });
 it("sell risk levels reverse the buy direction", () => { expect(riskError("sell",1.1,1.1002,1.101,1.099)).toBeNull(); expect(riskError("sell",1.1,1.1002,1.1,null)).not.toBeNull(); expect(riskError("sell",1.1,1.1002,null,1.101)).not.toBeNull(); });
 it("withdrawals cannot exceed settled balance or free margin", () => { expect(withdrawalLimit(1000,900,200)).toBe(700); expect(withdrawalLimit(1000,1200,0)).toBe(1000); expect(withdrawalLimit(100,50,100)).toBe(0); });
 it("simulated funding requires positive finite cent amounts", () => { expect(fundInput.safeParse({type:"deposit",amount:500}).success).toBe(true); for(const amount of [0,-1,0.001,Infinity,1000001]) expect(fundInput.safeParse({type:"deposit",amount}).success).toBe(false); });
});
