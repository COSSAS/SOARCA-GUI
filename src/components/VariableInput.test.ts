import { describe, expect, it } from "vitest";

import { validateVariableValue } from "./VariableInput";

describe("validateVariableValue", () => {
  it("treats empty values as valid unless required", () => {
    expect(validateVariableValue("string", "")).toBeUndefined();
    expect(validateVariableValue("integer", "")).toBeUndefined();
    expect(validateVariableValue("bool", "", false)).toBeUndefined();
    expect(validateVariableValue("bool", "", true)).toBe("Value is required.");
  });

  it("requires dictionaries to be JSON objects rather than arrays or primitives", () => {
    expect(validateVariableValue("dictionary", '{"a": 1}')).toBeUndefined();
    expect(validateVariableValue("dictionary", "{}")).toBeUndefined();
    expect(validateVariableValue("dictionary", "[1, 2]")).toBeTruthy();
    expect(validateVariableValue("dictionary", "null")).toBeTruthy();
    expect(validateVariableValue("dictionary", '"hello"')).toBeTruthy();
    expect(validateVariableValue("dictionary", "{bad json")).toBeTruthy();
  });

  it("validates numeric, boolean, and URI values", () => {
    expect(validateVariableValue("integer", "-42")).toBeUndefined();
    expect(validateVariableValue("integer", "3.14")).toBeTruthy();
    expect(validateVariableValue("long", "9001")).toBeUndefined();
    expect(validateVariableValue("float", "-3.14")).toBeUndefined();
    expect(validateVariableValue("float", "1e5")).toBeUndefined();
    expect(validateVariableValue("float", "   ")).toBeTruthy();
    expect(validateVariableValue("bool", "true")).toBeUndefined();
    expect(validateVariableValue("bool", "false")).toBeUndefined();
    expect(validateVariableValue("bool", "maybe")).toBeTruthy();
    expect(
      validateVariableValue("uri", "https://example.com/a"),
    ).toBeUndefined();
    expect(validateVariableValue("uri", "not a uri")).toBeTruthy();
  });

  it("validates simple regex formats", () => {
    expect(validateVariableValue("hexstring", "4a6f686e")).toBeUndefined();
    expect(validateVariableValue("hexstring", "0x4a6f")).toBeTruthy();
    expect(
      validateVariableValue("mac-addr", "00:1A:2B:3C:4D:5E"),
    ).toBeUndefined();
    expect(validateVariableValue("mac-addr", "invalid")).toBeTruthy();
    expect(
      validateVariableValue("uuid", "550e8400-e29b-41d4-a716-446655440000"),
    ).toBeUndefined();
    expect(validateVariableValue("uuid", "not-a-uuid")).toBeTruthy();
    expect(validateVariableValue("hash", "deadbeef")).toBeUndefined();
    expect(validateVariableValue("hash", "xyz")).toBeTruthy();
    expect(validateVariableValue("md5-hash", "a".repeat(32))).toBeUndefined();
    expect(validateVariableValue("md5-hash", "a".repeat(31))).toBeTruthy();
    expect(
      validateVariableValue("sha256-hash", "f".repeat(64)),
    ).toBeUndefined();
    expect(validateVariableValue("sha256-hash", "f".repeat(63))).toBeTruthy();
  });

  it("validates IPv4 and IPv6 addresses with optional CIDR prefixes", () => {
    expect(validateVariableValue("ipv4-addr", "192.168.1.1")).toBeUndefined();
    expect(validateVariableValue("ipv4-addr", "10.0.0.0/24")).toBeUndefined();
    expect(validateVariableValue("ipv4-addr", "999.168.1.1")).toBeTruthy();
    expect(validateVariableValue("ipv4-addr", "192.168.1.1/33")).toBeTruthy();
    expect(
      validateVariableValue("ipv6-addr", "2001:0db8:85a3::8a2e:0370:7334"),
    ).toBeUndefined();
    expect(validateVariableValue("ipv6-addr", "::1")).toBeUndefined();
    expect(validateVariableValue("ipv6-addr", "fe80::1/64")).toBeUndefined();
    expect(validateVariableValue("ipv6-addr", "not-an-ip")).toBeTruthy();
    expect(validateVariableValue("ipv6-addr", "192.168.1.1")).toBeTruthy();
    expect(validateVariableValue("ipv6-addr", "fe80::1/129")).toBeTruthy();
    expect(validateVariableValue("ipv6-addr", "1:::2")).toBeTruthy();
    expect(
      validateVariableValue("ipv6-addr", "1:2:3:4:5:6:7:8:9"),
    ).toBeTruthy();
    expect(
      validateVariableValue("ipv6-addr", "::ffff:10.0.0.1"),
    ).toBeUndefined();
  });

  it("requires whole bytes in hex strings and one separator in MAC addresses", () => {
    expect(validateVariableValue("hexstring", "abc")).toBeTruthy();
    expect(
      validateVariableValue("mac-addr", "00-1A-2B-3C-4D-5E"),
    ).toBeUndefined();
    expect(validateVariableValue("mac-addr", "00:1A-2B:3C-4D:5E")).toBeTruthy();
  });
});
