// Last-Line Deduper: keep one copy of each distinct line, the copy at its
// last occurrence, in the order of those last occurrences.
//
// The input is walked backwards byte by byte. A line is kept exactly when
// this walk meets it for the first time, which is its last occurrence in
// the file. Lines already met live in an open-addressing table keyed by a
// 32-bit hash of their bytes; a hash hit is always confirmed by comparing
// every byte, so the hash collisions planted in the tests can only cost a
// probe, never a wrong answer. Everything stays in raw bytes: a line ends
// at LF and nowhere else, a byte-order mark is ordinary bytes, and kept
// lines are byte-exact.
//
// Kept lines are compacted in place from the end of the buffer: the write
// cursor only moves left over bytes already scanned, and each table slot
// points at the line's compacted copy, so later duplicate checks compare
// against that copy. The answer is the buffer's tail, written as is.
//
// Short lines are hashed byte by byte during the backward walk. When the
// average line is long, hashing every byte would dominate, so the walk
// only looks for LF and each line is hashed from a few 4-byte words spread
// across it (every word for lines up to 40 bytes); the full byte compare
// on a hash hit keeps that exact too.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const name = readdirSync(inputDir).find((f) => f.endsWith('.in'));
const id = name.slice(0, -3);
let buf = readFileSync(inputDir + '/' + name);

// The brief promises a single trailing LF; add one if it is missing so the
// last line is treated like every other.
if (buf.length > 0 && buf[buf.length - 1] !== 10) {
  buf = Buffer.concat([buf, Buffer.from([10])]);
}
const size = buf.length;
if (size === 0) {
  writeFileSync(outputDir + '/' + id + '.out', buf);
} else {
  // Estimate the average line length from a sample at the start of the
  // file: it picks the hashing strategy and sizes the table. The table
  // grows if the estimate was low, so this is speed only, never correctness.
  const sample = Math.min(size, 32768);
  let sampleLines = 0;
  for (let i = 0; i < sample; i++) if (buf[i] === 10) sampleLines++;
  const avgLine = sampleLines > 0 ? sample / sampleLines : size;
  const sampled = avgLine > 64;

  // A padded copy gives the sampled path room to read a 4-byte word that
  // starts near the end of the file; the byte path works in place.
  let words = null;
  if (sampled) {
    // An explicit ArrayBuffer, not allocUnsafe: a pooled allocation can
    // start at a nonzero byteOffset, which would shift the word view.
    const padded = Buffer.from(new ArrayBuffer(size + 16));
    buf.copy(padded, 0);
    buf = padded;
    words = new Uint32Array(buf.buffer, 0, (size + 16) >> 2);
  }

  let cap = 1024;
  const estLines = size / avgLine;
  while (cap < estLines && cap < 4194304) cap <<= 1;
  let mask = cap - 1;
  let shift = 32 - Math.log2(cap);
  let table = new Int32Array(cap * 2); // per slot: compacted start + 1, hash
  let count = 0;
  let growAt = (cap * 3) >> 2;

  const grow = () => {
    const old = table;
    cap <<= 1;
    mask = cap - 1;
    shift = 32 - Math.log2(cap);
    growAt = (cap * 3) >> 2;
    table = new Int32Array(cap * 2);
    for (let o = 0; o < old.length; o += 2) {
      const st = old[o];
      if (st === 0) continue;
      const hh = old[o + 1];
      let idx = Math.imul(hh, 2654435761) >>> shift;
      while (table[idx * 2] !== 0) idx = (idx + 1) & mask;
      table[idx * 2] = st;
      table[idx * 2 + 1] = hh;
    }
  };

  let end = size; // exclusive end of the line being scanned (past its LF)
  let w = size; // write cursor: kept lines collect in buf[w..size]
  let h = 0x9e3779b1 | 0;
  for (let i = size - 2; i >= -1; i--) {
    if (i >= 0 && buf[i] !== 10) {
      if (!sampled) h = Math.imul(h ^ buf[i], 2654435761);
      continue;
    }
    const s = i + 1;
    const len = end - s - 1;
    let hh;
    if (!sampled) {
      hh = (h ^ len) | 0;
    } else {
      hh = (0x9e3779b1 ^ len) | 0;
      if (len <= 40) {
        for (let p = s; p < s + len; p += 4) {
          const wi = p >> 2;
          const sh = (p & 3) * 8;
          let word = sh === 0 ? words[wi] : (words[wi] >>> sh) | (words[wi + 1] << (32 - sh));
          const rem = s + len - p;
          if (rem < 4) word &= (1 << (rem * 8)) - 1;
          hh = Math.imul(hh ^ word, 2654435761);
        }
      } else {
        const stride = (len - 4) >> 3;
        for (let k = 0; k < 8; k++) {
          const p = s + k * stride;
          const wi = p >> 2;
          const sh = (p & 3) * 8;
          const word = sh === 0 ? words[wi] : (words[wi] >>> sh) | (words[wi + 1] << (32 - sh));
          hh = Math.imul(hh ^ word, 2654435761);
        }
        const p = s + len - 4;
        const wi = p >> 2;
        const sh = (p & 3) * 8;
        const word = sh === 0 ? words[wi] : (words[wi] >>> sh) | (words[wi + 1] << (32 - sh));
        hh = Math.imul(hh ^ word, 2654435761);
      }
    }
    let idx = Math.imul(hh, 2654435761) >>> shift;
    let dup = false;
    let slot = 0;
    for (;;) {
      const o = idx * 2;
      const st = table[o];
      if (st === 0) {
        slot = o;
        table[o + 1] = hh;
        break;
      }
      if (table[o + 1] === hh) {
        const t = st - 1;
        if (len > 32) {
          if (buf.compare(buf, t, t + len, s, s + len) === 0 && buf[t + len] === 10) {
            dup = true;
            break;
          }
        } else {
          let j = 0;
          while (j < len && buf[s + j] === buf[t + j]) j++;
          if (j === len && buf[t + len] === 10) {
            dup = true;
            break;
          }
        }
      }
      idx = (idx + 1) & mask;
    }
    if (!dup) {
      w -= end - s;
      if (w !== s) {
        if (end - s > 64) buf.copyWithin(w, s, end);
        else for (let j = end - s - 1; j >= 0; j--) buf[w + j] = buf[s + j];
      }
      table[slot] = w + 1;
      if (++count >= growAt) grow();
    }
    end = s;
    h = 0x9e3779b1 | 0;
  }
  writeFileSync(outputDir + '/' + id + '.out', buf.subarray(w, size));
}
