/**The workbook must be a real ZIP/XLSX that Excel can open, not renamed CSV.*/

import { describe, expect, it } from "vitest";

import { buildXlsx } from "@/utils/xlsx";

/**jsdom's Blob has no arrayBuffer(); FileReader exists everywhere. */
function blobBytes(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

async function blobText(blob: Blob): Promise<string> {
  return new TextDecoder("latin1").decode(await blobBytes(blob));
}

describe("xlsx export", () => {
  it("builds a ZIP container with the required spreadsheet parts", async () => {
    const blob = buildXlsx({
      name: "Davomat",
      headers: ["Sana", "Kelgan"],
      rows: [["2026-12-20", 12]],
    });
    expect(blob.type).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    const bytes = await blobBytes(blob);
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe("PK\x03\x04");
    const text = await blobText(blob);
    for (const part of [
      "[Content_Types].xml",
      "_rels/.rels",
      "xl/workbook.xml",
      "xl/_rels/workbook.xml.rels",
      "xl/worksheets/sheet1.xml",
      "xl/styles.xml",
    ]) {
      expect(text).toContain(part);
    }
  });

  it("writes inline strings, numbers and escapes XML", async () => {
    const blob = buildXlsx({
      name: "Hisobot",
      headers: ["Xodim", "Summa"],
      rows: [["Ali & <Vali>", 42]],
    });
    const text = await blobText(blob);
    expect(text).toContain("Ali &amp; &lt;Vali&gt;");
    expect(text).toContain("<v>42</v>");
    expect(text).toContain('t="inlineStr"');
    // The header row is styled bold, data rows are not.
    expect(text).toContain('<c r="A1" s="1" t="inlineStr">');
    expect(text).toContain('<c r="A2" t="inlineStr">');
  });

  it("caps the sheet name at Excel's 31-character limit", async () => {
    const blob = buildXlsx({
      name: "A".repeat(40),
      headers: ["B"],
      rows: [],
    });
    const text = await blobText(blob);
    expect(text).toContain(`name="${"A".repeat(31)}"`);
    expect(text).not.toContain("A".repeat(32));
  });
});
