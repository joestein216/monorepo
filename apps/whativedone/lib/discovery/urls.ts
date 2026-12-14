import { isIP } from "node:net";
import type { DiscoveryInputs } from "./types";

// External pages are retrieved only by Google's hosted public-web tools. Our
// server fetches fixed GitHub API/raw hosts; it never fetches arbitrary URLs.
export function publicUrl(input: string): string | undefined {
  try {
    const u = new URL(input);
    const host = u.hostname.toLowerCase();
    if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443") ||
      !host.includes(".") || isIP(host) || host.startsWith("[") ||
      /(?:^|\.)(?:localhost|local|internal|test|invalid|example|onion)$/.test(host) ||
      /^(?:127\.|0\.|10\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(host)) return;
    u.hash = "";
    return u.href;
  } catch { return; }
}
export function githubLogin(input: string): string | undefined {
  try {
    const u = new URL(input);
    if (u.hostname !== "github.com" || u.protocol !== "https:" || u.username || u.password || u.port) return;
    const parts = u.pathname.split("/").filter(Boolean);
    const login = parts[0];
    if (parts.length !== 1 || !login || !/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(login)) return;
    if (["settings", "login", "signup", "explore", "topics", "marketplace", "features", "orgs", "users", "search"].includes(login.toLowerCase())) return;
    return login;
  } catch { return; }
}
export function validateInputs(inputs: DiscoveryInputs): DiscoveryInputs {
  if (!inputs.github && !inputs.linkedin) throw new Error("Enter a GitHub or LinkedIn profile URL, or both.");
  let github = "", linkedin = "";
  if (inputs.github) {
    const login = githubLogin(inputs.github);
    if (!login) throw new Error("Use a GitHub profile URL such as https://github.com/username.");
    github = `https://github.com/${login}`;
  }
  if (inputs.linkedin) {
    const value = publicUrl(inputs.linkedin);
    const u = value ? new URL(value) : undefined;
    if (!u || (!/^(?:[a-z]{2,3}\.)?linkedin\.com$/.test(u.hostname) && u.hostname !== "www.linkedin.com") || !/^\/in\/[^/]+\/?$/.test(u.pathname)) {
      throw new Error("Use a LinkedIn profile URL such as https://www.linkedin.com/in/username.");
    }
    linkedin = `https://www.linkedin.com${u.pathname.replace(/\/$/, "")}`;
  }
  return { github, linkedin };
}
