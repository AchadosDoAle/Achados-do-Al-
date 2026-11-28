"use strict";

// The desktop robot owns the WhatsApp client and its authenticated session.
// This entry point intentionally does not create another Client or LocalAuth.
module.exports = require("../adapter.cjs");
