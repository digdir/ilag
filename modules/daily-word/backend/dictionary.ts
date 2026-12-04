import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

// The words a guess may be: Norwegian bokmål and English, from data/ (see the
// README). Read once, the first time a guess is checked. The CMS bundles this
// file, and Turbopack takes `new URL(…, import.meta.url)` for an asset to
// bundle, so the folder is found from the working directory: src/cms, or the
// repository's root.

const candidates = () => [
  path.resolve(process.cwd(), '../../modules/daily-word/data'),
  path.resolve(process.cwd(), 'modules/daily-word/data'),
]

let words: Set<string> | undefined

export function dictionary(): Set<string> {
  if (words) return words
  const dir = candidates().find((d) => existsSync(path.join(d, 'nb.txt')))
  if (!dir) throw new Error('Dagens ord: finds no word lists (modules/daily-word/data)')
  words = new Set<string>()
  for (const file of ['nb.txt', 'en.txt'])
    for (const word of readFileSync(path.join(dir, file), 'utf8').split('\n')) if (word) words.add(word.toLocaleUpperCase('nb-NO'))
  return words
}
