/**
 * Pricing engine unit tests — no DB required.
 * Covers: size-based unit price resolution, zone surcharge lookup,
 * quote totals aggregation, payment provider mapping.
 */
import { describe, expect, it } from "vitest";
import {
  parseSizePrices,
  quoteTotals,
  resolveUnitPrice,
  zoneSurcharge,
  paymentProviderFor,
  type SellerQuote,
} from "../pricing";

describe("parseSizePrices", () => {
  it("parses valid S/M/L JSON", () => {
    const result = parseSizePrices('{"S":80,"M":100,"L":130}');
    expect(result).toEqual({ S: 80, M: 100, L: 130 });
  });

  it("returns null for missing fields", () => {
    expect(parseSizePrices('{"S":80,"M":100}')).toBeNull();
    expect(parseSizePrices(null)).toBeNull();
    expect(parseSizePrices(undefined)).toBeNull();
    expect(parseSizePrices("not-json")).toBeNull();
  });

  it("returns null when any value is not a non-negative integer", () => {
    expect(parseSizePrices('{"S":80,"M":100,"L":"big"}')).toBeNull();
    expect(parseSizePrices('{"S":80,"M":100,"L":-1}')).toBeNull();
  });
});

describe("resolveUnitPrice — explicit size map", () => {
  const product = { price: 100, sizePrices: '{"S":80,"M":100,"L":130}' };

  it("returns the mapped size price", () => {
    expect(resolveUnitPrice(product, "S", null)).toBe(80);
    expect(resolveUnitPrice(product, "M", null)).toBe(100);
    expect(resolveUnitPrice(product, "L", null)).toBe(130);
  });

  it("falls back to M when size is null", () => {
    expect(resolveUnitPrice(product, null, null)).toBe(100);
  });

  it("ignores malformed size maps and falls back to category delta rules", () => {
    // A map missing a size key parses to null, so pricing falls back to base price + deltas.
    const malformed = { price: 100, sizePrices: '{"S":80,"M":100}' };
    expect(resolveUnitPrice(malformed, null, "Burgers")).toBe(100);
  });
});

describe("resolveUnitPrice — no size map (category-based delta)", () => {
  const juiceProduct = { price: 100, sizePrices: null };

  it("applies −20 for S and +30 for L in sized categories", () => {
    expect(resolveUnitPrice(juiceProduct, "S", "Juices")).toBe(80);
    expect(resolveUnitPrice(juiceProduct, "M", "Juices")).toBe(100);
    expect(resolveUnitPrice(juiceProduct, "L", "Juices")).toBe(130);

    expect(resolveUnitPrice(juiceProduct, "S", "Drinks")).toBe(80);
    expect(resolveUnitPrice(juiceProduct, "S", "Coffee")).toBe(80);
  });

  it("returns base price when size is null or M", () => {
    expect(resolveUnitPrice(juiceProduct, null, "Juices")).toBe(100);
    expect(resolveUnitPrice(juiceProduct, "M", "Juices")).toBe(100);
    // Non-sized category, no size
    expect(resolveUnitPrice(juiceProduct, null, "Burgers")).toBe(100);
  });

  it("throws for S/L on a non-sized category product", () => {
    expect(() => resolveUnitPrice(juiceProduct, "S", "Burgers")).toThrow(/not available in the selected size/i);
    expect(() => resolveUnitPrice(juiceProduct, "L", "Main")).toThrow(/not available in the selected size/i);
  });
});

describe("zoneSurcharge", () => {
  it("returns fee=0, minutes=0 for Bole", () => {
    const area = zoneSurcharge("Bole");
    expect(area.fee).toBe(0);
    expect(area.minutes).toBe(0);
  });

  it("returns positive fee and minutes for other zones", () => {
    expect(zoneSurcharge("CMC").fee).toBe(25);
    expect(zoneSurcharge("CMC").minutes).toBe(5);
    expect(zoneSurcharge("Kazanchis").fee).toBe(10);
    expect(zoneSurcharge("Sarbet").fee).toBe(15);
    expect(zoneSurcharge("Piassa").fee).toBe(15);
  });

  it("is case-insensitive", () => {
    expect(zoneSurcharge("bole").fee).toBe(0);
    expect(zoneSurcharge("CMC").fee).toBe(25);
  });

  it("throws for an unrecognised zone", () => {
    expect(() => zoneSurcharge("Moon")).toThrow(/supported delivery zones/i);
    expect(() => zoneSurcharge("")).toThrow();
  });
});

describe("quoteTotals", () => {
  it("aggregates seller quotes correctly", () => {
    const groups: SellerQuote[] = [
      { businessId: "b1", businessName: "Shop A", subtotal: 600, deliveryFee: 40, discount: 50, serviceFee: 10, total: 600, deliveryMinutes: 25, items: [] },
      { businessId: "b2", businessName: "Shop B", subtotal: 150, deliveryFee: 50, discount: 0, serviceFee: 10, total: 210, deliveryMinutes: 30, items: [] },
    ];
    const totals = quoteTotals(groups);
    expect(totals.subtotal).toBe(750);
    expect(totals.deliveryFee).toBe(90);
    expect(totals.discount).toBe(50);
    expect(totals.serviceFee).toBe(20);
    expect(totals.total).toBe(750 + 90 + 20 - 50); // 810
    expect(totals.deliveryMinutes).toBe(30); // max of 25 and 30
  });

  it("handles single seller with zero discount and service fee", () => {
    const groups: SellerQuote[] = [
      { businessId: "b1", businessName: "One Shop", subtotal: 300, deliveryFee: 40, discount: 0, serviceFee: 0, total: 340, deliveryMinutes: 20, items: [] },
    ];
    const totals = quoteTotals(groups);
    expect(totals.subtotal).toBe(300);
    expect(totals.total).toBe(340);
    expect(totals.discount).toBe(0);
  });
});

describe("paymentProviderFor", () => {
  it("maps known methods to provider identifiers", () => {
    expect(paymentProviderFor("Direct Bank Transfer")).toBe("bank_transfer");
    expect(paymentProviderFor("Chapa")).toBe("chapa");
    expect(paymentProviderFor("Telebirr")).toBe("telebirr");
    expect(paymentProviderFor("CBE Birr")).toBe("cbe_birr");
    expect(paymentProviderFor("Cash on delivery")).toBe("cash");
  });

  it("falls back to 'cash' for unrecognised methods", () => {
    expect(paymentProviderFor("Unknown Method")).toBe("cash");
  });
});
