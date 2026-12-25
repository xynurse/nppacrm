import { describe, expect, it } from "vitest";
import {
  docToPlainText,
  isEmptyDoc,
  plainTextToDoc,
  prepareDocForStorage,
  safeHref,
} from "@/lib/tiptap/serialize";

describe("plain text round trip", () => {
  it.each([
    "one line",
    "two\nlines",
    "para one\n\npara two",
    "- looks like a list\n- but is text\n\nend",
  ])("is lossless for %j", (text) => {
    expect(docToPlainText(plainTextToDoc(text))).toBe(text);
  });

  it("normalizes CRLF", () => {
    expect(docToPlainText(plainTextToDoc("a\r\nb"))).toBe("a\nb");
  });
});

describe("empty docs", () => {
  it("stores nothing for blank input", () => {
    expect(isEmptyDoc(plainTextToDoc("  \n "))).toBe(true);
    expect(prepareDocForStorage(plainTextToDoc(""))).toEqual({
      doc: null,
      text: null,
    });
  });
});

describe("lists", () => {
  it("numbers ordered items", () => {
    const item = (text: string) => ({
      type: "listItem",
      content: [{ type: "paragraph", content: [{ type: "text", text }] }],
    });
    expect(
      docToPlainText({
        type: "doc",
        content: [{ type: "orderedList", content: [item("a"), item("b")] }],
      }),
    ).toBe("1. a\n2. b");
  });
});

describe("safeHref", () => {
  it("allows web links and blocks scripts", () => {
    expect(safeHref("https://example.com")).toBe("https://example.com");
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref(" JavaScript:alert(1)")).toBeNull();
  });
});
