# Last-Line Deduper: fastest Node 22 dedup

[![make.fun · u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/Mastomy2/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133-entry/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/Mastomy2/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133-entry/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)

Entry for the make.fun bounty above. `main.ts` runs under Node.js 22 with
built-in modules only: it reads the single `/input/<id>.in` file (or
`$MAKEFUN_INPUT_DIR`) and writes `/output/<id>.out` (or
`$MAKEFUN_OUTPUT_DIR`).

It keeps one copy of each distinct line, the copy at its last occurrence,
in the order of those last occurrences, byte-exactly with a single
trailing LF. The input is walked backwards byte by byte; lines already
met live in an open-addressing hash table, every hash hit is confirmed by
comparing all bytes, and kept lines are compacted in place from the end
of the buffer. Long-line files switch to hashing from 4-byte words spread
across each line, still with full byte verification on a hit.
