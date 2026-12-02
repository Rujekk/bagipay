// Stub for optional packages pulled in transitively by wagmi's Base-account
// connector (Coinbase CDP SDK / x402 payments). BagiPay never offers that
// wallet, so these modules are replaced with an empty module at bundle time
// (see next.config.mjs). Nothing in BagiPay imports them directly.
module.exports = {};
module.exports.default = {};
