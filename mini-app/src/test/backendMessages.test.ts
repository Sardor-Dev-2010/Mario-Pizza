/**Backend validation errors must reach the user in Uzbek.*/

import { describe, expect, it } from "vitest";

import { errorMessage } from "@/services/api/client";
import { ApiError } from "@/types/api";
import { localizeBackendMessage } from "@/utils/backendMessages";

describe("localizeBackendMessage", () => {
  it("translates known backend validation messages", () => {
    expect(localizeBackendMessage("Complete all required checklist items before submitting.")).toBe(
      "Yuborishdan oldin barcha majburiy tekshiruv bandlarini bajaring.",
    );
    expect(localizeBackendMessage("Ensure that there are no more than 6 decimal places.")).toBe(
      "Koordinata 6 ta kasr xonasidan oshmasligi kerak.",
    );
  });

  it("keeps unknown messages untouched", () => {
    expect(localizeBackendMessage("Something unexpected happened.")).toBe(
      "Something unexpected happened.",
    );
  });
});

describe("errorMessage", () => {
  it("localizes a detail string from a 400 response", () => {
    const error = new ApiError(400, {
      detail: "Complete all required checklist items before submitting.",
    });
    expect(errorMessage(error)).toBe(
      "Yuborishdan oldin barcha majburiy tekshiruv bandlarini bajaring.",
    );
  });

  it("localizes a field validation error", () => {
    const error = new ApiError(400, {
      latitude: ["Ensure that there are no more than 6 decimal places."],
    });
    expect(errorMessage(error)).toBe("Koordinata 6 ta kasr xonasidan oshmasligi kerak.");
  });

  it("falls back to the original detail when no translation exists", () => {
    const error = new ApiError(409, { detail: "Conflict in another domain." });
    expect(errorMessage(error)).toBe("Conflict in another domain.");
  });
});
