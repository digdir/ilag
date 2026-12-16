// Formats the file Claude just edited. Uses the Prettier of the checkout the
// file is in, which can be another worktree than the session's.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const file = JSON.parse(fs.readFileSync(0, 'utf8')).tool_input?.file_path
if (!file) process.exit(0)

let root = path.dirname(file)
while (!fs.existsSync(path.join(root, '.prettierrc.json'))) {
  if (root === path.dirname(root)) process.exit(0)
  root = path.dirname(root)
}

const prettier = path.join(root, 'node_modules/prettier/bin/prettier.cjs')
if (!fs.existsSync(prettier)) process.exit(0)
// A file that can't be parsed yet is left as it is; CI checks the result.
spawnSync(process.execPath, [prettier, '--write', '--ignore-unknown', file], { cwd: root })
