import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { sha256Base64, sha256Hex, utf8Length } from "../src/core/sha256";

const node = (text: string, encoding: "hex" | "base64") => createHash("sha256").update(text, "utf8").digest(encoding);

describe("sha256", () => {
  it("gives the published digests", () => {
    expect(sha256Hex("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(sha256Hex("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")).toBe(
      "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
    );
  });

  it("agrees with node:crypto at every length around the padding boundaries", () => {
    for (let length = 0; length <= 260; length++) {
      const text = Array.from({ length }, (_, i) => String.fromCharCode(33 + ((i * 7 + length) % 90))).join("");
      expect(sha256Hex(text), `length ${length}`).toBe(node(text, "hex"));
      expect(sha256Base64(text), `length ${length}`).toBe(node(text, "base64"));
    }
  });

  it("agrees on a long text and on text outside ASCII, lone surrogates included", () => {
    for (const text of ["x".repeat(3_000_001), "Київ 東京 🚀".repeat(999), "a\ud800b", "\udc00", "\u0000"]) {
      expect(sha256Hex(text)).toBe(node(text, "hex"));
      expect(utf8Length(text)).toBe(Buffer.byteLength(text, "utf8"));
    }
  });
});
