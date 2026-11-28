"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");

const dir = __dirname;
const manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));

test("extension limits page access to WhatsApp Web and exact optional API hosts", () => {
  assert.deepEqual(manifest.host_permissions, ["https://web.whatsapp.com/*"]);
  assert.deepEqual(manifest.optional_host_permissions, [
    "https://achadosdoale.com/*",
    "https://www.achadosdoale.com/*",
  ]);
  assert.equal(manifest.permissions.includes("cookies"), false);
  assert.equal(manifest.permissions.includes("history"), false);
  assert.equal(manifest.permissions.includes("tabs"), false);
});

test("extension scripts are valid JavaScript", () => {
  for (const file of ["popup.js", "worker.js", "content.js"]) {
    const source = fs.readFileSync(path.join(dir, file), "utf8");
    assert.doesNotThrow(() => new vm.Script(source, { filename: file }));
  }
});
