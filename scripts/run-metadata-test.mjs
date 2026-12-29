import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
const dir = mkdtempSync(path.join(tmpdir(), "toon-metadata-"));
try {
  const out = path.join(dir, "metadata.cjs");
  const compiler = process.platform === "win32" ? "node_modules/.bin/esbuild.cmd" : "node_modules/.bin/esbuild";
  const bundled = spawnSync(compiler, ["tests/metadata-audit.test.ts","--bundle","--platform=node","--format=cjs","--outfile="+out], {stdio:"inherit", shell:process.platform==="win32"});
  if (bundled.status !== 0) process.exitCode = bundled.status ?? 1;
  else { const result=spawnSync(process.execPath,["--test",out],{stdio:"inherit"}); process.exitCode=result.status??1; }
} finally { rmSync(dir,{recursive:true,force:true}); }
