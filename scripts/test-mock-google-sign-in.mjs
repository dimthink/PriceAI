#!/usr/bin/env node

// E2E test for the dev-only mock Google sign-in flow through Mockatoo.
// Assumes the app is already running locally with PRICEAI_MOCK_GOOGLE_AUTH=true
// against a local Supabase stack with the provider created by
// scripts/create-mock-google-provider.mjs.

import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const baseUrl = process.env.PRICEAI_E2E_BASE_URL || "http://localhost:3000";
const mockatooHost = "app.mockatoo.globalunderdog.com";

async function main(page) {

  // Test A: reaching the Mockatoo login page proves the OAuth redirect chain.
  await page.goto(`${baseUrl}/login?next=/account`, { timeout: 120000 });
  await page.getByRole("link", { name: "使用 Google 继续" }).click();
  await page.waitForURL((url) => url.host === mockatooHost, { timeout: 120000 });
  await page.getByLabel("Email", { exact: true }).waitFor({ state: "visible", timeout: 60000 });
  assert.equal(new URL(page.url()).host, mockatooHost);
  console.log("mock Google sign-in: reached Mockatoo login page");

  const email = process.env.MOCKATOO_TEST_EMAIL;
  const password = process.env.MOCKATOO_TEST_PASSWORD;
  if (!email || !password) {
    console.log("::notice::MOCKATOO_TEST_EMAIL/MOCKATOO_TEST_PASSWORD not set; skipping full mock Google sign-in");
    return;
  }

  // Test B: full sign-in through Mockatoo.
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in with password" }).click();
  await page.getByRole("button", { name: "Authorize", exact: true }).click();
  await page.waitForURL((url) => url.pathname === "/account", { timeout: 120000 });
  await page.getByText(email).first().waitFor({ state: "visible", timeout: 60000 });
  await page.reload({ timeout: 120000 });
  await page.getByText(email).first().waitFor({ state: "visible", timeout: 60000 });
  assert.ok(await page.getByText(email).first().isVisible(), "email should stay visible after reload");
  console.log("mock Google sign-in: full sign-in passed");
}

const browser = await chromium.launch({
  headless: true,
  ...(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : {}),
});

const page = await browser.newPage();

try {
  await main(page);
} catch (error) {
  console.error(`mock Google sign-in: failed at ${page.url()}`);
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser.close();
}
