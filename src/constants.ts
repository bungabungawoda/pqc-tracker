// TLS Supported Groups / NamedGroup 编号（IANA）。
export const PQC_X25519_MLKEM768 = 0x11ec;
export const SECP256R1_MLKEM768 = 0x11eb;
export const X25519 = 0x001d;
export const SECP256R1 = 0x0017;

// RFC 8446 §4.1.3 规定的 HelloRetryRequest 固定 random。
export const HRR_RANDOM_HEX =
  "cf21ad74e59a6111be1d8c021e65b891c2a211167abb8c5e079e09e2c8a8339c";
