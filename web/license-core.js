/*!
 * ClayFolks Pro license core - offline key validation (zero dependencies).
 * Works identically in browser JS, Node.js and React Native (pure ES5-safe JS, no crypto APIs).
 * Key format: CF-<CODE>-<XXXX>-<XXXX>-<CCCC>
 *   CODE  = 3-letter product code (SSL, SCR, NGM, RMD, WRA, DLB, RPA, BSA, DDR, LRL, SSM, OSB) or ALL
 *   XXXX  = random chars from ABCDEFGHJKLMNPQRSTUVWXYZ23456789 (no I, O, 0, 1)
 *   CCCC  = checksum of "CF-<CODE>-<XXXX>-<XXXX>" + "|" + product salt, via 32-bit FNV-1a + murmur3 fmix32 finalizer
 * Issued Pro keys for this app are verified against an embedded list of SHA-256 hashes.
 * All-Access Pass (CF-ALL-) keys keep the shared ClayFolks checksum verification.
 * NOTE: client-side checks deter casual sharing only.
 */
// Made by Farbod Yekta.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(); }
  else { root.ClayFolksLicense = factory(); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  var PRODUCTS = {
    SSL: { slug: 'subscription-slayer', name: 'Subscription Slayer', salt: 'cf-ssl-7Kq2' },
    SCR: { slug: 'scam-radar', name: 'Scam Radar', salt: 'cf-scr-4Xm9' },
    NGM: { slug: 'negotiation-gym', name: 'Negotiation Gym', salt: 'cf-ngm-8Rt3' },
    RMD: { slug: 'rumi-daily', name: 'Rumi Daily', salt: 'cf-rmd-2Wp6' },
    WRA: { slug: 'word-roots-atlas', name: 'Word Roots Atlas', salt: 'cf-wra-5Zn1' },
    DLB: { slug: 'daylight-budget', name: 'Daylight Budget', salt: 'cf-dlb-9Hs4' },
    RPA: { slug: 'real-pay-atlas', name: 'Real Pay Atlas', salt: 'cf-rpa-3Vd8' },
    BSA: { slug: 'bias-arena', name: 'Bias Arena', salt: 'cf-bsa-6Jf2' },
    DDR: { slug: 'door-to-door-race', name: 'Door-to-Door Race', salt: 'cf-ddr-1Lc7' },
    LRL: { slug: 'lease-red-flag-lab', name: 'Lease Red-Flag Lab', salt: 'cf-lrl-4Bq5' },
    SSM: { slug: 'soundscape-mixer', name: 'Soundscape Mixer', salt: 'cf-ssm-8Ny3' },
    OSB: { slug: 'orbit-sandbox', name: 'Orbit Sandbox', salt: 'cf-osb-2Gk6' },
    PFS: { slug: 'promptforge-studio', name: 'PromptForge Studio', salt: 'cf-pfs-5Hw8' },
    CML: { slug: 'cytomorph-lab', name: 'CytoMorph Lab', salt: 'cf-cml-7Qr2' },
    CFL: { slug: 'circuitforge-lab', name: 'CircuitForge Lab', salt: 'cf-cfl-6Mk2' },
    NLX: { slug: 'nutrition-label-xray', name: 'NutritionLabel X-Ray', salt: 'cf-nlx-3Rp7' },
    PPA: { slug: 'persian-proverb-atlas', name: 'Persian Proverb Atlas', salt: 'cf-ppa-6Mx3' },
    HOL: { slug: 'home-offer-lab', name: 'Home Offer Lab', salt: 'cf-hol-3Qn7' },
    WOL: { slug: 'wave-optics-lab', name: 'Wave & Optics Lab', salt: 'cf-wol-8Kp2' },
    CDX: { slug: 'car-deal-xray', name: 'Car Deal X-Ray', salt: 'cf-cdx-5Rv9' },
    PAL: { slug: 'palette-a11y-lab', name: 'Palette A11y Lab', salt: 'cf-pal-4Wt6' },
    HLH: { slug: 'hallucination-hunter', name: 'Hallucination Hunter', salt: 'cf-hlh-7Zb4' },
    SJS: { slug: 'sql-join-studio', name: 'SQL Join Studio', salt: 'cf-sjs-2Vx6' },
    DSA: { slug: 'debt-snowball-arena', name: 'Debt Payoff Arena', salt: 'cf-dsa-8Jm3' },
    ERP: { slug: 'emergency-readiness-planner', name: 'Emergency & Disaster Readiness Planner', salt: 'cf-erp-5Kt8' },
    HCS: { slug: 'harmonic-cymatics-studio', name: 'Harmonic Cymatics Studio', salt: 'cf-hcs-7Qm4' },
    PAO: { slug: 'planispheric-astrolabe-observatory', name: 'Planispheric Astrolabe Observatory', salt: 'cf-pao-3Wn8' },
    SRL: { slug: 'seismic-resonance-lab', name: 'Seismic Waveform & Structural Resonance Lab', salt: 'cf-srl-4Xq7' },
    OTM: { slug: 'orbital-transfer-mission-planner', name: 'Orbital Transfer & Delta-V Mission Planner', salt: 'issued-sha256' },
    ALL: { slug: 'all-access-pass', name: 'ClayFolks All-Access Pass', salt: 'cf-all-9Tz4' }
  };

  var APP_CODES = ['SSL', 'SCR', 'NGM', 'RMD', 'WRA', 'DLB', 'RPA', 'BSA', 'DDR', 'LRL', 'SSM', 'OSB', 'PFS', 'CML', 'CFL', 'NLX', 'PPA', 'HOL', 'WOL', 'CDX', 'PAL', 'HLH', 'SJS', 'DSA', 'ERP', 'HCS', 'PAO', 'SRL'];

  function fnv1a32(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i) & 0xff;
      h = Math.imul(h, 0x01000193) >>> 0;
      // second byte for any non-ASCII (keys are ASCII, this just keeps it defined)
      var hi = str.charCodeAt(i) >>> 8;
      if (hi) { h ^= hi; h = Math.imul(h, 0x01000193) >>> 0; }
    }
    return h >>> 0;
  }

  function fmix32(h) {
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b) >>> 0;
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35) >>> 0;
    h ^= h >>> 16;
    return h >>> 0;
  }

  function checksum(payload, salt) {
    var h = fmix32(fnv1a32(payload + '|' + salt));
    var out = '';
    for (var i = 0; i < 4; i++) {
      out += ALPHABET.charAt(h & 31);
      h = h >>> 5;
    }
    return out;
  }

  /** Normalize user input: uppercase, strip spaces, unify dash variants, add dashes if missing. */
  function normalize(input) {
    if (input == null) return '';
    var s = String(input).toUpperCase().replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\s+/g, '');
    if (s.indexOf('-') === -1 && s.length === 17) {
      s = s.slice(0, 2) + '-' + s.slice(2, 5) + '-' + s.slice(5, 9) + '-' + s.slice(9, 13) + '-' + s.slice(13);
    }
    return s;
  }

  var KEY_RE = /^CF-([A-Z]{3})-([A-Z2-9]{4})-([A-Z2-9]{4})-([A-Z2-9]{4})$/;

  /**
   * Parse + verify a key's structure and checksum (regardless of which app it belongs to).
   * Returns { ok, key, code, reason }.
   */
  function inspect(input) {
    var key = normalize(input);
    var m = KEY_RE.exec(key);
    if (!m) return { ok: false, key: key, code: null, reason: 'malformed' };
    var code = m[1];
    if (!PRODUCTS[code]) return { ok: false, key: key, code: code, reason: 'unknown-code' };
    var body = key.slice(0, -5);
    var parts = m[2] + m[3] + m[4];
    for (var i = 0; i < parts.length; i++) {
      if (ALPHABET.indexOf(parts.charAt(i)) === -1) return { ok: false, key: key, code: code, reason: 'malformed' };
    }
    if (checksum(body, PRODUCTS[code].salt) !== m[4]) return { ok: false, key: key, code: code, reason: 'bad-checksum' };
    return { ok: true, key: key, code: code, reason: 'valid' };
  }

  function codeForSlug(slug) {
    for (var c in PRODUCTS) { if (PRODUCTS[c].slug === slug) return c; }
    return null;
  }

  /**
   * Validate a key for one app. app may be a code ('SSM') or slug ('soundscape-mixer').
   * Accepts that app's own code or ALL.
   * Returns { ok, key, code, scope: 'app'|'all'|null, reason }.
   */
  function validate(input, app) {
    var issuedKey = normalize(input);
    var im = KEY_RE.exec(issuedKey);
    if (im && im[1] === ISSUED_CODE) {
      var appC = String(app || '').toUpperCase();
      if (!PRODUCTS[appC]) appC = codeForSlug(String(app || ''));
      var okHash = ISSUED_HASHES.indexOf(sha256(issuedKey)) !== -1;
      if (!okHash) return { ok: false, key: issuedKey, code: im[1], scope: null, reason: 'bad-checksum' };
      if (appC === ISSUED_CODE) return { ok: true, key: issuedKey, code: im[1], scope: 'app', reason: 'valid-app' };
      return { ok: false, key: issuedKey, code: im[1], scope: null, reason: 'wrong-app' };
    }
    var appCode = String(app || '').toUpperCase();
    if (!PRODUCTS[appCode]) appCode = codeForSlug(String(app || ''));
    var r = inspect(input);
    if (!r.ok) return { ok: false, key: r.key, code: r.code, scope: null, reason: r.reason };
    if (r.code === 'ALL') return { ok: true, key: r.key, code: 'ALL', scope: 'all', reason: 'valid-all' };
    if (appCode && r.code === appCode) return { ok: true, key: r.key, code: r.code, scope: 'app', reason: 'valid-app' };
    return { ok: false, key: r.key, code: r.code, scope: null, reason: 'wrong-app' };
  }

  /** Build a key from a code and 8 body chars (used by the local generator and tests). */

  /* ---- SHA-256 (FIPS 180-4), pure JS, synchronous. Issued Pro keys are verified by
     comparing SHA-256(normalized key) against the embedded hash list; no plaintext key ships. ---- */
  var SHA_K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  function sha256(ascii) {
    var rr = function (x, n) { return (x >>> n) | (x << (32 - n)); };
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var bytes = [];
    for (var i = 0; i < ascii.length; i++) bytes.push(ascii.charCodeAt(i) & 0xff);
    var bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    for (var s = 7; s >= 0; s--) bytes.push(Math.floor(bitLen / Math.pow(2, 8 * s)) & 0xff);
    var W = new Array(64);
    for (var off = 0; off < bytes.length; off += 64) {
      for (var t = 0; t < 16; t++) W[t] = ((bytes[off+4*t] << 24) | (bytes[off+4*t+1] << 16) | (bytes[off+4*t+2] << 8) | bytes[off+4*t+3]) >>> 0;
      for (t = 16; t < 64; t++) {
        var s0 = rr(W[t-15],7) ^ rr(W[t-15],18) ^ (W[t-15] >>> 3);
        var s1 = rr(W[t-2],17) ^ rr(W[t-2],19) ^ (W[t-2] >>> 10);
        W[t] = (W[t-16] + s0 + W[t-7] + s1) >>> 0;
      }
      var a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
      for (t = 0; t < 64; t++) {
        var S1 = rr(e,6) ^ rr(e,11) ^ rr(e,25);
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + SHA_K[t] + W[t]) >>> 0;
        var S0 = rr(a,2) ^ rr(a,13) ^ rr(a,22);
        var mj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + mj) >>> 0;
        h=g; g=f; f=e; e=(d+t1)>>>0; d=c; c=b; b=a; a=(t1+t2)>>>0;
      }
      H[0]=(H[0]+a)>>>0; H[1]=(H[1]+b)>>>0; H[2]=(H[2]+c)>>>0; H[3]=(H[3]+d)>>>0;
      H[4]=(H[4]+e)>>>0; H[5]=(H[5]+f)>>>0; H[6]=(H[6]+g)>>>0; H[7]=(H[7]+h)>>>0;
    }
    var out = '';
    for (i = 0; i < 8; i++) out += ('00000000' + H[i].toString(16)).slice(-8);
    return out;
  }
  var ISSUED_HASHES = ["0142a692813089650c1f6e1d8f0685e6e8e6c1bf07c0a9ab768ae9c3275d958a", "05a5f038f241c8703e2ad153d709bfd3d66bf390ad3f2906d4c60aa45b7e67dd", "05ec00f73a8a229e25658714284320543a5d0903e1e5504f4364f89b4615a6f8", "066baac13033dc6daa574073025c49c4c69509d42430b249e4aec8c62569578a", "06faa223f7a0ba461d67a5952ecda0199f37e2b16983eb1bf3e4a97c8ec39e42", "0b9decc069c957fb42a45a1c7bd478e15003edc4a3cd775ae03916225d502f14", "0da6be61e8513b088bf97d69a71e5b536a63e207ed4633570a2d9a2ffb6ba27b", "0f27ceedd25e248120b07d771f70a533784eba937ea318074c6b9a446d5416c1", "0fa70fb059aa071204403c2f35fcbce1f836afc83e68f360bd763462839f22b2", "10c4ed8b11b53aba88b0c29f97068698b837efd0ccdc6811b88f2d9c9aafbb78", "10f64b2599a236aefabff0f47528a94afbcd5f313cb2188fa5270f0ea6a4ca17", "113d080edfb7388e10e15c4431c0663cfe9161588107224ee506e8024fcb6e5a", "117a812f8870c8f163da157a98e798f9cf42cab623b2a981c99d33847f8b8d97", "11bc1f58c974ee8b48aa237f317835c94d2a6ce98aec5f88f1d28633e2217979", "11f87a6431c3dcbd725a30f4171ccbfe056d1b3c9f9c1e0f359dcf1c7bb47f17", "124b1ba03f6b46e78747c5e48b7427c75d582a92c66dccd191abd8ff5d68dcec", "13e42289b41fb295c54491ad002b97f4d58a5b850e2229ff39c01ef39e9a652b", "15425bd7f6c503550bf90a3c2f37cf2f27c033f25dbd1f02b7e7a144488fcff7", "16e292f5bac0b00a300a0ea2126a1352f52cdbc39617d645d15192bb766ce11e", "1950a33ed82edb5f8cbae2b49d62264b8a558a7815bfc092939c09d2ec68cb1d", "19af47774cef6b4bf8e19e0ef2178874e7a7525491127e59a5ec95f1c41e9639", "1a001868f6a0c5eb295e2f3ad908d0012f8f5151cf2686adb4fe4900e6ed2244", "1b14cbe27bf8ea9aeac2a065c5650d2efca09c1029572c5fcb328709ce9e7d7d", "1d71febde9124b2a21befb7608e41a6cff425f893478fcb86a59be0405bf9051", "1dac51113fa4eadaf487f4960e24c4f195871be2dbc50cc68191b7b74ac03891", "1e68ed2388996ebda4c61b8d8dc02315167537d5dba1c5e0dee3d7c62212fab3", "1ea86ae1ea4b4cd76aa1734c858d78da36e0f806ab1fe340aa5fbbc342e92d37", "1ec12acfff28b159b541215dc64c7e413a3830a8b784fc87ff4970d806881140", "1f42c0776e5534bf269972d340ce75db1bf24d017770ef413a2174b37fe76fa7", "1f456e4329ebfc3e22bf03891497f97391c3fb70425155e4e52461de482b2c9d", "20c061b44ab8514170de7d4b80d249117716a2eb51fd01438f8b83764615743e", "2131391a88f435e5a37069be7f72a3866bef590e44646acabcf022a9694c0df5", "259eb91351bfdd66c40493759c8770b9c8879151a3874e34c1e2ec29794c21cf", "2694dbd96caac4b35564cb2d92aec3c584d58d3758045379f87e417a21f62b04", "27902d4dbd5351437a88eb4596acf4783415284b85c302717d07ef7a5dcf89c4", "28f4a0aad932a88386ec2c7da42cf56f23509a3854debd90c0a8b2fbea0ac9f1", "2a06275c5f1ac0ac030537e576bb776e56c3beeba049fafa0b21ef531ad58932", "2abc0719835ccd4b28d4a1c159e42941f0cab7150fb7a7d7215cbb5fa1044fd7", "2cbd9403129656e29383b7bf68a3df37a19fa5e626e694623fcb96ae814fc4f4", "2ce6b7e7522bbf5e920b0718105c74c63c8d69c3b96d3499dc54891a7b954707", "2ce7ce43ae75f9afcbf2c5d10da6cfda58881eab92c041d71b27ce7368e04109", "2ceb60ad4fc1651923a7847139892bfaf795eaacb28b5e90a42e71c5651ad268", "2e73782067e701f20ef9240bc2a4a5c419f50c7d83b2c789312ab7b3902c7ebd", "2f6260a1f79737dd96d6ca4b80a9d138a39e9096b95928a6acf42c38f749956f", "30fcdfb2b0a275257105200b4bf5ba6337a89c854575506e9dbed48690310449", "31a52089bc1a768b0c6c8a3c797906fffda6a0866d9ea7c3dd7499bc93a77538", "338185aa45a03af0d91b59aac147c32f2456b4040a8b4b38699ec9350ec356e1", "33fe3c25287ba1ba56c2ea4e4d629983f00198ff93feaa503e05cc3bb673fe8c", "341b4676d4cc12b249e3f735c37ccffb7a179b5603733f99ab8b987850c1105b", "34a34b2cece392ba0b6f3c76dedf7d0f7215a8aa2cd28b3906c210d5b20a0d38", "34af658d19dfe9dc8e4265a94270b1103323aa982e35f18cd3d9de3174237220", "396ed04b23a953174f107c2c7bbde79d71fafc6e3ec243c1d3eaf10e79ebb9fd", "3a0c45c6bbb31c1b6ff8d048c01d5ce415e19fc62e0857e27907704e2074ed77", "3bc19b4716f5dcb294d8a00da8f314a6ed9853dd0aec34771aac60e944602fb5", "3c177d248957556a340d90e072dd951c9f8000d5c34aaaa3b2f749f9c3b5e7e5", "3c9001c0cd449cba94107819f8c449f72035058ba163aafcf457c1764d0bfa17", "3c9165bbb2fd9eb2abbba4edc6c2e6e98b3e886a51d090946c65be549b5fcd0c", "3d7de92cca98592edb49f1312f323614007626e7fa3d1d7f6c173bc772659cf4", "3e42af17ec0b69b1586a3f20bc86da299b8937c9e2e5c6c165592d4836011778", "3e442c407dced00e83a575a8cbdd23900aa25536bfb4e40b1646d58014f88c17", "3f1931a173372f1dab53b587d1a00b44f877bcb7cc0981144f5339e5f82eb890", "3f3a86a1ec27126d1c1e1e2f813e20aeb34e06ad0ef58e85b44b80c509041aa5", "3f5bec3857e05df0e8718ee56c8c56ae9f81f4c781ef8ba71761d8fa6ca8ddc9", "3fc5974de932e0621d5fded91410d668059638953f908deb5387309816240bb6", "3fc942fb4855d0038c9a2dfe6747129ceb13c98c27e64a52393ff1ef5fc07b74", "40f75ac59342eba7bcc7f90a2fe75a6b9ce3dd5e10c4e27d05b6afc614d30647", "4156e8afab5d8133d3b5ecc3152ad9350ad4a5dbb30918cb76dd2d38bb5906f3", "43fbd2c3e10705cfeb419bfcae384f51278a5a3486de06ae9c3ddb8a8d0ad941", "443860e3bee0722c8844f41e87735bf7fe7bbd5933740ebf6734eb1a8125351e", "44e6c8ee3cc8759d5f25c4ad3e5c48063839e5dfed39e7ef6410ff362adad504", "45e3bf8cd056af50d89a1650855901f59cbe4cc6302a46fed7c10e4d7ec02d29", "46784bb7784012ee078cecb87051271b3627c825bdb4201bd63e9df10f1463c9", "471f620310d204344a24bf0d8105f913650a1bd9a43f97e8161bad93cd57612f", "490202d94a39cc8db83fc7e3fd8ec117dcd75db45296bd2cf266a28a25867a4b", "4a30929790c0180780e0040e985cf6ed36bcf1ca4885e036214b768bbeee079c", "4abace9725679c1bd4aea7de3f2d93fce421014185d9c9eb2d3fbc3bea70eda8", "4b74b93651783e928e9c8e9bd7c99d48754980a6162969b9b6982372f6f2e474", "4c84df999fcbe7365b25b93d95c686c3bcf6822bfe1deebb636f4c2ffcc9fce7", "4cc46b1bdb1f294575c4d539c6024e025e294a42a85706f6d2c76827ca1cc4dd", "4ea81f2432890a23a7d80cd0743c5950d5a0bc61d6b25e983545e5e674a8b90a", "4ee29659a7a5f11aa9c082de01c6494bd5c3a4a8634e03aca8a222f2490419c2", "50c14a80f47fbb1f9352171655b56aafe8b6ced3dbb690e7ca97b7494167c3e9", "5125b7eec1d22660c9ceb408090606b5995bb6c0c8b6373359787f0236ddfd39", "51278ff294400d92c83ce103b0d1db86e53494038b4d23289458dba9ffdf89dd", "5170c0b65c0ebbe7deb9ac8afaec7d8ea8ea6f3ef50821ebfb7466bf57f9fc6d", "517a63352c5e9e0c41e35e1dadf7b05e950e3fe5868411b3f1239d2caba3177c", "51af1926948dc990c8c19526fef850770a8aec26179380a04ed8b8ecfaf6fc14", "51b46f1b8425b2b53ac8c9f87d6f8268b24a27d05543d9a901f3f048524164fe", "539cf970f7da7d1607819fdf7bf774d2014e09c2f7f2c4166b7a2dddb3cb1c7c", "54ad626d782b9263de42a32a6081764c0d8713b77c6c48540fdb1c84306c0a43", "54b26cc034890749a2d88fac9cc527c8776d9917b5e0d904537a60332d100fbd", "56ac25038f2f381dd7346f0b966c764d6fcec6b537e87a396a9fa919de2ab9b7", "5775d59a2fed3e87289c7eb13d73c74e330b1a2bc9447262cfbd40d1d56c153b", "57810be435d084cd69674c7ab1a7897a7938f0892e9f82250c36138a117ca74f", "5880b4f197538d1d716acfd13d47b2396c266bbb49598612ab6b8a2df9c125b2", "58efa56706e3fecc096c9aeeb414787e6276d5b813377e8bd43ded8064bd477c", "59affd58cc5d3fe54d24e6743afa6158435ff0bb3c610e17d963826395b927f6", "5b93d15fe766fd7a43ed3e8eb029b25130e393d7499fbe1b898d3fed485cc63b", "5bbea6b294e94f254399df861868800858c06174c99b8168c32f69ee094db815", "5e569b692a105ef887c6945da4e8901a9885a7739da1e5586245c74348cb750b", "6135d7fa7c586828330e65a6f58b8602498388a424027c3f4a67e036d6c58389", "614641390d57e307aefff0ccc03aa9136e20d7cf7bd4e33da377c2b71cf4dc95", "62c3de5eb25d12220fa5581bccfe98f7090fc85487e58244d9f8967612d50ca1", "6440899f6513efe42a712501a1cbfd9adcadd7c650991ab14dd676275badf017", "64c9594b3332b70c58ec42c0270ab84d5988be56561c061c69711a17e465b989", "64d249f9af06140cdae5d8843ada2b1be8a6acc6f50152cba6fff4095c8f8fc4", "654d79770b416596b052024fef822ea9f8908925957af06089070565dd2a6472", "664a0f10c552b24c1b5b4af97d2c748a59b3ae2478e8e4d2cef09429b57177f5", "669853b4c2c0d329b43c54e7ef40d0120a673345c56cc3f2700d21e61f73ba46", "6725c9c57a1afa5953105aba786ab2aaee31154e59f2540c7a535bf6765453c3", "68614cb43a00c94cf99f5946532be94c48db630a608e1aaccf6fdfc8d5b7be95", "68bc72658faf62b45bc90eb7dab199a3302a0cae4dfca8956e1c9a0352f02f68", "693feaddbd12c2b75225960b8e15752f52f8fa65105a589d839aba70f497c6b2", "69e48d40348a6354079671bc7d704a4dfb4db567d6eba2843d7073d181937f71", "6aa11fd32692130cff9394dc5c6767a7c4af9d393ebf8565b8ea87d16b090b55", "6aba94526d5b721190b2829dcbdb776879be50358120667ca3a0a8dcb133d6f7", "6b55b67fe5ca2529615b1f7f1ffff9c126498717c0c58f56a0c92053d5b7a21e", "6bb3af34e24d5655f67236cab818840b66f35bd6f1f3a52306d68f2c88f2ad8a", "6be5ebb1c3e9544b9872e252361cba4b803b54e6261e97c89e851b31080ccf65", "6f2569dcc4e501839bb9ca284be7beae461e92ca2f9f27c4cb918daecfcdf752", "6f66ab5a15c09ca40accceec95f4374bdc56a56a1aca22c0a8293362485d10bf", "70ac5e90612834cd7b59f9a6b29f747a984038779f86bdc4352c5e5fc18ca353", "70d13ea24463ceee9f928ace1b315af5b762f2b7d4a5c7e7c26a88a20a279fad", "734b8903269f3d9688ee71a239885a7e59cc1e15fec81b9dd51d925e230ae3d3", "734f2af300b44954b88bb64b095791ae8e00982033c81e8866bf98b5d700250a", "738145119a4b3e596e7b66aaeb3cf5537807f864b652b0891934d77965611953", "7432120a8195ad6e5b2f285679d426b6ecd20f3b8f1568ee1829b0c536e561a8", "75dc9ac517b9eff9c1eb3a91374c7a6776641a3a44147eaf647eb36f725b5646", "76592848ff800f17d47648e70dc74c228138d8884e605e5d09404955465c321c", "772a0b82a2e01838dbdf6ff8c37303b35b0140b37b06d2c5e507a351e0198ef7", "775bb19a8d43fb846bd42b684efa3b9f87ad593f01a8670862a6316dee25ac3e", "799cb875d50a4c5bbab1686541a5b6c95db1be91b0c21264d95b873f09acd7ad", "79f4e4eb17b682ec388d5b671eda867d40cc1ff5921a276fed082f3378599193", "7d08ece7208e5a4e9d9987a552ddcbba45df83763f875e877780fce38c3b91a8", "7e0c83a893fa11e3066d80740548f91cd50c553511553edd46764ed1f8203e56", "7e6f39685a7f93d932174ecfc78d9901fa24c943dcaad7780e43af418880ee9d", "7f8fdf36a7851367fc90a9e8bc12b1957e4c4da6a4664b2d087d8c59dc602301", "80dae8801ba9d871f99c7bb3dee29f973d71659d4d97913bb10de327c3343dbf", "81ccc8daaaae3f001b793c8aeaf159e8b7c5eeb89c693422327d0caa986dafc4", "81dd12de2e041baab7178b7303617f846a2ca1f6270010fc806e2f4c65c8722f", "81ebe7b986c3768f7347c7d73c5a6f5181d4f2283ef37cc4e12e597cadaca3a0", "82342bd7c5ebfe005c1fd9378c91cbc6038c33db4ae99b70e4b31bb985ecdf88", "827773bdaab17c47bc6ca89c091b8a4d35aeb07f64d148a8b8bd21acb2f14d58", "82b78dbbfe318e1025b42ee6df2ea608d6149ed299b69af07a48516fe29bcc76", "846424f8d48397d25abd85c2b2e2778658608c598992f3c6cd924474dac2e460", "8467d5b83de098cb1046673b0933200c2e8061c94ed9a2756ebbddbbd3529c48", "855c305fcc8d506d538fe97a547c07fa28c062a084cc999ddd98d50c5afb13dd", "865a60ff1bd60cf701dbf81fdeb4841c1b7ef08844f5f22d67056f543655f7c9", "868fbc3f878fbdb22ea340320612da8d652bcfb0c6ab1b25901b579a3b498311", "8864919794a925b425747f9ad76c799fafc51e5c5ae0bfb6309e743b224f5bb4", "8abdeb055db8c70725256a7f9865d7ca7a717b8fe90b6f2afbfd65b6dc02f5c1", "8bec320ac9e19f72fe7fcd605c3a6f96f138bc9018291bcac939081dc41c00e3", "8c07eab7eef9876f8708803a45fdb13eec47b80c705405cd99aabbc61af51a68", "8c08ba271df09e6a9223c181e03369d4506d66c699c8e150a0829a080f3b505b", "8dd4aff217cfe5eee4b062c6862408d32c4cc3579c8051f58b440d40c8bfb147", "901a84215bda283c6dd1b775639f3fdcd15a63edc7370bbe1b6f068bc516ac00", "9120bcccc10f7a8a60d94f1a63d149f26bfdbfa1aa92c2d11e5ad8bc24c8d3f4", "91c2d38070a0335942e3404785e6692f9514dbd8bf3b16c5fa5cdfd65427dd8b", "933e1c9b3dba2d81526a96a030dcbaaa8d7860512faa2d4161ddebff7c3cdd2f", "94b270c8cf5ced5c6540ed783b5d33d87082382ca011c49d61ff3dd7ff2b6c83", "962c69650105df1082e7f61d058eaa78ad3bcfe892c651beee19801643f6e288", "96953e42b3322c83d8bd0fc8aae6736105912733b711abf33f0c6818a30ed968", "98232bc4b2917fefb8835b8975d3953a4cade9195624f103ff61a8ec33b66570", "98ad8632e7ffe1f4343250f2961cebc46becfca2df9a33206f290d33c7d5e2ce", "98fc526cdbebd34ee710060d57d906d5be23c341dca198f00d0c3e0e26f7eebb", "990d4aba4a07a9aad06ef494b3ee9b57130d0281655275b227100127a2acaf02", "994a37edc7d9663768f24573e24ad2421c31e2a33d5ffdb321f02645b88a722f", "9973c092eb1dcdbfc03764e8008f639b8623429efa4017500f9ce3791cc030af", "9a3de9c7856b7eb2c5eb6d1892363b2f6ae186518a4045e4790d35113efe8176", "9b793616f1ddab78c95f8d7b572d74c7ddffa231c66314b85163442a4882d658", "9d3ca6f92cc102afc02c4d8e939edb3431b0c471680cddbe0ffaa3fca11fcb8e", "9eedab5c0a02eb78d0b1d39a6f4e449e286c8d6716f5cfca180f8ba7dab3c10a", "a8dead35f7c9b587f8739f80d9a86a5541cf04bee98347ad1db479cbb11ee23f", "aab30710dfd6c6b6df6a6980c9485d4041ca6811772f5808b53d1f3036c39415", "ad814fa64666fbe7ff90c8d3119567bd537548dc4118148a43014de538fbd048", "adccaff05a0d92cd4359c280ab0624dcccbeb9a39f8c8de2c6d68ef5cb210733", "ade86d5d2ea31fd5d298f57ee5ac01853245641b561aba1ae3404eec73e57167", "b057eb95b3ef34983db93dbc36386794a153b16748bb9d4198ca859830e5cfb2", "b183d2b63174d40a062d214843d4f97533a6f586e1ccb0713f50dde5606730ba", "b1863c25f57685d81c492c3ec53b15687bf5e3281dff2ad1fab7ef0b5e8e608e", "b1ce84e97de38b3eda66c525635e7582b7bf5c752f738878305a16062eea9a06", "b40e89c82707f4f13f8cb383e6cac8c37d0030f88b4e49d003ea6f2defc1372f", "b61ffaf579530e481e3c565dd6524fb3184feac1eb85fc318de546258d00ec88", "b6478cd2eea2ef1bb83adbe0a30a8bee2503f606acbac5b5f2a5a283351922c0", "b66ba4de90bb45bb0582086233b6cd0b1ff41d88cfcfb4111fd63b30eb6e042f", "b6c53a5133bb6f8e6adaceb35cc42ebc993e6272ec63ea6487bf7a2cb09a8ac3", "b6f237ba6d1e9e06463563ef610cba8a6d51ff18478e34a5d33a4c3938196161", "b8b20b727228d089b49d7b32fc785f743e6a8f676e39890150f974e3e52c7c47", "ba975b56f40de1af0d3fb1f857e6fb9a34dcd5be6f6067453bc03e2c49596626", "be26d9425a089870b67a283da3b0a266cb12eb7ae5ccab15d550a74355e6bab7", "be69eb42bb6e651162153c303cf639b649968db9942df56de7bdab02e10eb6c8", "bfba695a1cdf4ad9f0adfd681cca18b816e8b2e423a04b00ffb7d11919228361", "c006ac575f1aac15462dc04e51bde4a9ffe39c841331ccedf10500248e70d569", "c0d0e53800d9742fc17484e9f2e5d624a394e1482dcb717912b7740aae9680f3", "c1ff88d035904263009e4360bb84cc9754155f6631c83abb793e00d9d4340789", "c6663f336356f9c94ab8a27bb68138d30274f8bf3c65a70e84cc33d8fded9d13", "c699c1d7bbcdda59265617a6a305df8488e2e7c53c6936856f1e7707288ff7e7", "c752898578d7c23489218c5884942cce77afac670dda1d6f5dc73c84aee9ef82", "c889940b2dc62df2b2c08c274f18b76454f7943e238213df3947956100fd56db", "ca00256d8152b2fd3dcd25e2a6173efa38993e3e80e48f81e61838e6c81972b9", "cabd9368821c5dfb0ac2febac2215c740c6fc90f189b17493e5acb41e6a0b542", "cb667bd5e000085e2fbfef0e7634fc8168b30401791cf368531a65b59596e093", "cb8eadd358949f4a7bbffd9c45aebf2c2cb795fd51370a5ecb67e586f1384001", "cbd795823cb57d1d15f67daad4cbe6e93fdf56b9b7b6d43bc03186a9e25506d6", "cbdde6bd2a54272f0de4c8d754ffd51cd6ce0a40c1f6000764757d5819dad9a4", "cc58e7adab8477101b326e70f1fb1c029b3d34c0998cace535de30eb1af52a8b", "ce77bbdfdc3d270b465c9e36e8e86959a2b37943094d4d2726c698bf528dc9cc", "ce87730def01421f67458897a1e77438f9d947f154c69b75248e883820386a94", "cf84c1b6ef8a76ff43b26533233e7c2d7ff36081b9441b2a37d4b8cce63ae9bc", "d1534392325cc26adf0dbd318417404c3bedbff9cc38eaa1efc2d800014dd887", "d1a4d1dce8c7cf9c51590fbb4dae676fef0bd013a325b48be173fa23685f49d9", "d49d6ca9421bb2fecc542a2a6fa7b1ffdca8d3090ee0ab5fa9c0e1cc032ba52d", "d574c820f72bc43eb4dbf7f6e4f7d97ebc35dbc7d037dd6b0ef03c48aef1e87e", "d593ccc629579f7baab4357111c39879bff8cf838cf5b03d7007e29a4aedb355", "d5c01a52c5f83839b90ccd9c896133ecf2ff5a042b2fb152437efc1baf63e806", "d618abf410fcba5a66a3eff2ee2d76202e8d8d72e9001d47087c229fd333c30e", "d859724083a48bdc319dc6cf1d6061e60d60b586d6135bbfa15814040eca563b", "da4c8b8a8a60a0ce0f40d158d486769dbb893b01aabdfe4504d573c579fb061c", "dcde06014e1dd602f26e4762e4d1f835d5861e5026a173cb8796d7f582949f22", "dcee779d39e0c7fcc691d8bf24404065fa4441a0a3b34d7f6018572b3a3db11e", "ddde3a9c78955febdc7b8423ca45c06c2a5732b7bf096b0b9f38ba8fac7b7b23", "de2574234a4684824b233398ecabc6691ad90507c3cb55af541321cefae47667", "dec2f213895bc8a8bbd3e1f291a721c1efdc8f26c787f23af7253f6d0d60bc0a", "ded3b08844bbf1e6a63905b5251980800a917db3bf7b4f974a95a62fed4b2266", "dfed569e38d068c82c8ec992a41d9060bd0e69e359005f707793f9a1169b4316", "e02d67c50d8ad53a2efc7ed77899396ce393ff0ee6aa03a8445541fae8d4895a", "e0a23eb2492172e7087e10f6d6dd6b4146745597c4bd543a8c7209298e118a5b", "e0d5039e24870703662cbd761e39010e0fd2f12ae2a67637de74776085de334e", "e243475238949c03b48b4f0b243b5d76c6ac5b5648b9bf2b0e42f19a6be11559", "e3f91fb8e496aa40fcbbed7ea2c9922fbf4eea441c406643aaefb4da3919609b", "e451c91e18c7b55013a5826280617f392995f1a983037aaf223efd192ab96576", "e591b6b71aa8f4af2c9905be98d17f9ae8108987f18647083c281abf5968fb81", "e63e6a093775440a9088aa21cc91b728355753278e7515f65c9c690e07e0ba03", "e650d38b1f34b0b3829acc90f1399be5fd3afa9ed519cff59eb88450e0d8b567", "e6743c6396b47944ecb7ac252b99aedd99da8914bc1f38b38feeaf72e4c8e65f", "e9050558c1a1adeb1e79f3da644f19eceb28f6b9b68155de55e2d022778db3ca", "e944b62dd80e828c4764bf348c72d49ecf321f56adae576e2caf4129847845a0", "e975653c9b299b29844f028f7d690455d8da061e4a4f651dd1c74a5b07451c4f", "eb92cec06a1ff360b9302608a4d40d23bfb1d52f92faac65e93b4076815dd630", "ef67ff21f3f0478ccb676ee21432676af64fd11f67a203e194afba82c04239de", "efca033345df69253e745c72da7177c536909d96cb76ad9ac53ac85a44f9ccd1", "f01bc2d6f44cbb31c1e725750c579f4ce0cfd355d9da4c413eee8832c070d2ef", "f2c848be68e25663e8e1301d7796f4fcbc113a5cf4ae693bc831956a2feddf21", "f40ab231dc607b753e20db5d4796d0a53e8f733d08395c89e75a0188a150ab62", "f6373d01d69e10eee45db27466eb55aa30f632c007e2700b415329619264aa8b", "f65a84cf328cd7f803eace5fbcb8284b39590ca9ebbeed1ba233ff47b1593fdb", "f6dc62633a8e6d6737b1f969f86440d29b1882e671652f8060fef6e37028b08a", "f72fe661a54b6deaa29e66eed7811eda74357e091ac46f5ada6ad3709968d39f", "fbbb05d6959a4cda1b53f93c8e34b4888f62087ff9527c1bae3188a8f1629e01", "ffb819f9dd989554297f5cff27cbc5320b44d5dab57410bb78c272388778d90c"];
  var ISSUED_CODE = 'OTM';

  function buildKey(code, body8) {
    code = String(code).toUpperCase();
    if (!PRODUCTS[code]) throw new Error('Unknown code ' + code);
    body8 = String(body8).toUpperCase();
    if (body8.length !== 8) throw new Error('Body must be 8 chars');
    for (var i = 0; i < 8; i++) if (ALPHABET.indexOf(body8.charAt(i)) === -1) throw new Error('Bad char in body');
    var payload = 'CF-' + code + '-' + body8.slice(0, 4) + '-' + body8.slice(4);
    return payload + '-' + checksum(payload, PRODUCTS[code].salt);
  }

  return {
    ALPHABET: ALPHABET,
    PRODUCTS: PRODUCTS,
    APP_CODES: APP_CODES,
    fnv1a32: fnv1a32,
    checksum: checksum,
    normalize: normalize,
    inspect: inspect,
    validate: validate,
    sha256: sha256,
    buildKey: buildKey,
    codeForSlug: codeForSlug
  };
});
