"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { criarFiltroDeGrupos } = require("./adapter.cjs");

test("accepts only explicitly listed WhatsApp groups", () => {
  const accepts = criarFiltroDeGrupos(["Grupo de Promoções"]);

  assert.equal(accepts({
    isGroup: true,
    name: "Grupo de Promoções",
    id: { _serialized: "123@g.us" },
  }), true);
  assert.equal(accepts({
    isGroup: true,
    name: "Grupo Familiar",
    id: { _serialized: "456@g.us" },
  }), false);
});

test("rejects direct chats even if their display name is allowlisted", () => {
  const accepts = criarFiltroDeGrupos(["Promoções"]);

  assert.equal(accepts({ isGroup: false, name: "Promoções", id: { _serialized: "123@c.us" } }), false);
});

test("matches serialized group IDs and normalized names", () => {
  const accepts = criarFiltroDeGrupos([" 123@g.us ", "Grupo de Promoções"]);

  assert.equal(accepts({ isGroup: true, name: "Outro nome", id: { _serialized: "123@g.us" } }), true);
  assert.equal(accepts({ isGroup: true, name: "  grupo de promoções ", id: { _serialized: "456@g.us" } }), true);
});

test("requires an explicit allowlist", () => {
  assert.throws(() => criarFiltroDeGrupos([]), /grupos de compras autorizados/);
});
