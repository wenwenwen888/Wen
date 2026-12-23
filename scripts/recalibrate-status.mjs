#!/usr/bin/env node
// Compatibility entry point. Coverage no longer promotes or demotes archival decisions.
if (process.argv.includes('--apply')) {
  console.error('已停用批量改写审核状态。请运行 npm run audit:data 按档复核。')
  process.exitCode = 1
} else {
  await import('./audit-evidence.mjs')
}
