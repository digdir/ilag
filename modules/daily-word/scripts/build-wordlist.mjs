#!/usr/bin/env node
// Builds the lists of words a guess may be, from the sources in the README:
//   node scripts/build-wordlist.mjs <fullformsliste.txt> <enable1.txt>
// Writes data/nb.txt and data/en.txt: lowercase, 5–8 letters a–z æøå, sorted.

import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const [ordbank, enable] = process.argv.slice(2)
if (!ordbank || !enable) {
  console.error('Usage: node scripts/build-wordlist.mjs <fullformsliste.txt> <enable1.txt>')
  process.exit(1)
}

const data = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data')
const word = /^[a-zæøå]{5,8}$/

const write = (name, words) => {
  const sorted = [...new Set(words)].sort()
  writeFileSync(path.join(data, name), `${sorted.join('\n')}\n`)
  console.log(`${name}: ${sorted.length} words`)
}

// Norsk ordbank is Latin-1 and tab-separated, with the form in the third column.
const nb = readFileSync(ordbank, 'latin1')
  .split(/\r?\n/)
  .slice(1)
  .map((line) => line.split('\t')[2]?.toLowerCase())
  .filter((w) => w && word.test(w))
write('nb.txt', nb)

const en = readFileSync(enable, 'utf8')
  .split(/\r?\n/)
  .map((w) => w.trim().toLowerCase())
  .filter((w) => word.test(w))
write('en.txt', en)
