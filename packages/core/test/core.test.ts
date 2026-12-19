import { describe, expect, it } from "vitest";
import { blankDocument, reverseComplement } from "../src/index";

describe("reverseComplement", () => {
  it("reverses and complements", () => {
    expect(reverseComplement("GAATTC")).toBe("GAATTC"); // EcoRI site is palindromic
    expect(reverseComplement("ATGCCG")).toBe("CGGCAT");
  });
  it("keeps case and ambiguity codes", () => {
    expect(reverseComplement("acgtRYN")).toBe("NRYacgt");
  });
  it("rejects non-nucleotides", () => {
    expect(() => reverseComplement("ATZ")).toThrow(/position 3/);
  });
});

describe("blankDocument", () => {
  it("defaults to circular", () => {
    expect(blankDocument("pNew")).toEqual({ name: "pNew", bases: "", topology: "circular" });
  });
});
