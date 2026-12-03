import { describe, expect, it } from "vitest";
import { csvCell, slugify, toCsv } from "./csv-export";

describe("CSV export", () => {
  it("quotes per RFC 4180 and guards formulas", () => {
    expect(csvCell("Ama")).toBe("Ama");
    expect(csvCell('Say "hi", ok')).toBe('"Say ""hi"", ok"');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell("-x")).toBe("'-x");
    expect(csvCell("@sum")).toBe("'@sum");
    expect(csvCell("=a,b")).toBe(`"'=a,b"`);
  });
  it("starts with a BOM and uses CRLF", () => {
    expect(toCsv(["giver", "receiver"], [["A", "B"]])).toBe("﻿giver,receiver\r\nA,B\r\n");
  });
  it("slugifies group names", () => {
    expect(slugify("Office Party 2026!")).toBe("office-party-2026");
    expect(slugify("Crème brûlée")).toBe("creme-brulee");
    expect(slugify("🎄")).toBe("group");
  });
});
