import { describe, expect, it } from "vitest";
import { checkRows, isValidRow, parseCsv } from "./csv";

const EXAMPLE = `name,email,phone,household,exclude
Ama Mensah,ama@example.com,+233241234567,Mensah,
Kofi Mensah,kofi@example.com,0201234567,Mensah,
Jane Doe,jane@example.com,+447700900123,,John Smith
John Smith,,+14155550123,,Jane Doe;Ama Mensah
`;

describe("parseCsv", () => {
  it("parses the spec example", () => {
    const r = parseCsv(EXAMPLE);
    expect(r.ok && r.rows).toHaveLength(4);
    expect(r.ok && r.rows[3]).toMatchObject({ name: "John Smith", exclude: "Jane Doe;Ama Mensah" });
  });

  it("detects semicolon and tab delimiters, strips BOM, skips empty lines, trims headers", () => {
    const semi = parseCsv("﻿ Name ;Email\nAma;ama@example.com\n\n;\nKofi;\n");
    expect(semi.ok && semi.rows.map((r) => r.name)).toEqual(["Ama", "Kofi"]);
    const tab = parseCsv("name\temail\nAma\tama@example.com\n");
    expect(tab.ok && tab.rows[0].email).toBe("ama@example.com");
  });

  it("rejects a file with no name column and lists unknown columns", () => {
    expect(parseCsv("email\na@example.com").ok).toBe(false);
    const r = parseCsv("name,shoe size\nAma,6");
    expect(r.ok && r.unknownHeaders).toEqual(["shoe size"]);
  });
});

describe("checkRows", () => {
  it("validates the example with the admin in Ghana", () => {
    const r = parseCsv(EXAMPLE);
    if (!r.ok) throw new Error();
    const checks = checkRows(r.rows, "GH", []);
    expect(checks.map(isValidRow)).toEqual([true, true, false, true]);
    expect(checks[2].errors.phone).toBe("Invalid phone number"); // Ofcom drama range
  });

  it("flags duplicate names in the file and against existing participants", () => {
    const rows = [
      { name: "Ama Mensah", email: "", phone: "", household: "", exclude: "" },
      { name: "ama  mensah", email: "", phone: "", household: "", exclude: "" },
      { name: "Kofi", email: "", phone: "", household: "", exclude: "" },
    ];
    const c = checkRows(rows, "GH", [{ name: "KOFI", email: null, phoneE164: null }]);
    expect(c[0].errors.name).toMatch(/Duplicate/);
    expect(c[1].errors.name).toMatch(/Duplicate/);
    expect(c[2].errors.name).toMatch(/Already/);
  });

  it("matches exclude names case-insensitively and flags unknown or self", () => {
    const row = (name: string, exclude: string) => ({ name, email: "", phone: "", household: "", exclude });
    const c = checkRows(
      [row("Jane Doe", "john smith"), row("John Smith", "Jane Doe; Existing One"), row("Self", "self"), row("X", "Nobody")],
      "US",
      [{ name: "Existing One", email: null, phoneE164: null }],
    );
    expect(c.map(isValidRow)).toEqual([true, true, false, false]);
    expect(c[3].errors.exclude).toBe("Unknown person: Nobody");
  });

  it("warns on duplicate email/phone but allows them", () => {
    const c = checkRows(
      [
        { name: "A", email: "fam@example.com", phone: "", household: "", exclude: "" },
        { name: "B", email: "FAM@example.com", phone: "", household: "", exclude: "" },
      ],
      "US",
      [],
    );
    expect(c.every(isValidRow)).toBe(true);
    expect(c[1].warnings.email).toBe("Duplicate email");
  });

  it("flags missing and long names", () => {
    const c = checkRows(
      [
        { name: "", email: "", phone: "", household: "", exclude: "" },
        { name: "x".repeat(61), email: "", phone: "", household: "", exclude: "" },
      ],
      "US",
      [],
    );
    expect(c[0].errors.name).toBe("Name is required");
    expect(c[1].errors.name).toMatch(/60/);
  });
});
