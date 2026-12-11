#!/usr/bin/env node

// Creates the dev-only "custom:mockatoo-google" OIDC provider on the local
// Supabase stack via the Auth admin API. Never prints the secret key.

const body = JSON.stringify({
  identifier: "custom:mockatoo-google",
  name: "Mockatoo (Google)",
  provider_type: "oidc",
  client_id: "mockatoo",
  client_secret: "mockatoo-secret",
  issuer: "https://app.mockatoo.globalunderdog.com/google",
  scopes: ["openid", "email", "profile"],
});

async function resolveStack() {
  const envUrl = process.env.SUPABASE_API_URL;
  const envKey = process.env.SUPABASE_SECRET_KEY;
  if (envUrl && envKey) return { apiUrl: envUrl, secretKey: envKey };

  const { execFileSync } = await import("node:child_process");
  const stdout = execFileSync("npx", ["--yes", "supabase@2.122.1", "status", "-o", "json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  const status = JSON.parse(stdout);
  const apiUrl = envUrl || status.API_URL;
  const secretKey = envKey || status.SECRET_KEY || status.SERVICE_ROLE_KEY;
  if (!apiUrl || !secretKey) {
    console.error("mock Google provider: could not resolve local Supabase API_URL and secret key");
    process.exit(1);
  }
  return { apiUrl, secretKey };
}

const { apiUrl, secretKey } = await resolveStack();
const response = await fetch(`${apiUrl}/auth/v1/admin/custom-providers`, {
  method: "POST",
  headers: {
    apikey: secretKey,
    Authorization: `Bearer ${secretKey}`,
    "Content-Type": "application/json",
  },
  body,
});

const text = await response.text();
if (response.status === 200 || response.status === 201) {
  console.log("mock Google provider: created custom:mockatoo-google");
} else if (response.status === 400 && text.includes('"error_code":"conflict"')) {
  console.log("mock Google provider: custom:mockatoo-google already exists");
} else {
  console.error(`mock Google provider: unexpected response ${response.status}`);
  console.error(text);
  process.exit(1);
}
