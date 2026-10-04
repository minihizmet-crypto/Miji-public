import { describe, expect, it } from "vitest";
import {
  canonicalSurgeUrl,
  isIpv4Address,
  shouldRedirectToCanonical,
} from "@/lib/securityGuard";

describe("securityGuard host checks", () => {
  it("recognizes IPv4 hosts", () => {
    expect(isIpv4Address("127.0.0.1")).toBe(true);
    expect(isIpv4Address("miniai-eta.vercel.app")).toBe(false);
  });

  it("redirects insecure Surge hosts but not HTTPS", () => {
    expect(shouldRedirectToCanonical("miniaii.surge.sh", "http:")).toBe(true);
    expect(shouldRedirectToCanonical("miniaii.surge.sh", "https:")).toBe(false);
  });

  it("does not redirect unrelated HTTP hosts", () => {
    expect(shouldRedirectToCanonical("example.com", "http:")).toBe(false);
  });

  it("preserves route, query and hash in canonical URL", () => {
    expect(canonicalSurgeUrl("/chat", "?x=1", "#top"))
      .toBe("https://miniaii.surge.sh/chat?x=1#top");
  });
});
