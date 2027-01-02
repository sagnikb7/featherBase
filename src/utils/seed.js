// The daily picks are seeded with SHA-256. Browsers only offer it asynchronously and on secure
// origins, so this small synchronous version lets the same code run there and in Node.
const primes = [];
for (let n = 2; primes.length < 64; n += 1) {
  if (primes.every((prime) => n % prime)) primes.push(n);
}

const fractionBits = (value) => Math.floor((value - Math.floor(value)) * 2 ** 32) | 0;
const ROUND_CONSTANTS = primes.map((prime) => fractionBits(Math.cbrt(prime)));
const INITIAL_STATE = primes.slice(0, 8).map((prime) => fractionBits(Math.sqrt(prime)));
const rotate = (x, n) => (x >>> n) | (x << (32 - n));

function padMessage(text) {
  const input = new TextEncoder().encode(text);
  const padded = new Uint8Array(Math.ceil((input.length + 9) / 64) * 64);
  padded.set(input);
  padded[input.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 4, input.length * 8);
  return view;
}

function expandBlock(view, offset) {
  const words = Array.from({ length: 16 }, (_, i) => view.getInt32(offset + i * 4));
  for (let i = 16; i < 64; i += 1) {
    const s0 = rotate(words[i - 15], 7) ^ rotate(words[i - 15], 18) ^ (words[i - 15] >>> 3);
    const s1 = rotate(words[i - 2], 17) ^ rotate(words[i - 2], 19) ^ (words[i - 2] >>> 10);
    words.push((words[i - 16] + s0 + words[i - 7] + s1) | 0);
  }
  return words;
}

function compress(state, words) {
  let [a, b, c, d, e, f, g, h] = state;
  for (let i = 0; i < 64; i += 1) {
    const s1 = rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25);
    const t1 = (h + s1 + ((e & f) ^ (~e & g)) + ROUND_CONSTANTS[i] + words[i]) | 0;
    const s0 = rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22);
    const t2 = (s0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    [h, g, f, e, d, c, b, a] = [g, f, e, (d + t1) | 0, c, b, a, (t1 + t2) | 0];
  }
  return [a, b, c, d, e, f, g, h].map((value, i) => (state[i] + value) | 0);
}

/** First four bytes of SHA-256(key) as an unsigned integer. */
export function seedFromKey(key) {
  const view = padMessage(key);
  let state = INITIAL_STATE;
  for (let offset = 0; offset < view.byteLength; offset += 64) {
    state = compress(state, expandBlock(view, offset));
  }
  return state[0] >>> 0;
}
