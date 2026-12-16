import { expect, it } from "vitest";
import { csvCell } from "@/utils/csv";

it("keeps quotes, commas and line breaks inside a single CSV field", () => {
  expect(csvCell('Filial "A",\nToshkent')).toBe('"Filial ""A"",\nToshkent"');
  expect([0, null, "A"].map(csvCell).join(",")).toBe('0,"","A"');
});
