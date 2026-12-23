import fs from "node:fs";
import { spawnSync } from "node:child_process";

const envText = fs.readFileSync(".env", "utf8");
const match = envText.match(/^DATABASE_URL=\s*"?([^\r\n"]+)/m);
if (!match) {
  console.error("GUARD_FAIL: DATABASE_URL missing in .env");
  process.exit(1);
}

const sourceUrl = match[1];
const testUrl = sourceUrl.replace(/\/([^/?]+)(\?.*)?$/, "/siirt_fistigi_test$2");

let parsedTestUrl;
try {
  parsedTestUrl = new URL(testUrl);
} catch {
  console.error("GUARD_FAIL: Invalid test DATABASE_URL");
  process.exit(1);
}

const dbName = parsedTestUrl.pathname.replace(/^\/+/, "");
if (dbName !== "siirt_fistigi_test") {
  console.error(`GUARD_FAIL: Refusing to run outside siirt_fistigi_test (resolved: ${dbName})`);
  process.exit(1);
}

const safeHost = `${parsedTestUrl.hostname}${parsedTestUrl.port ? `:${parsedTestUrl.port}` : ""}`;
console.log(`TARGET_DB_GUARD: OK (database=${dbName}, host=${safeHost})`);

const childEnv = {
  ...process.env,
  DATABASE_URL: testUrl,
  TEST_DB_ONLY: "1",
};

const files = ["tests/integration.test.ts", "tests/finance-rbac.test.ts"];
let finalExitCode = 0;

for (const file of files) {
  console.log(`\n=== Running ${file} (db=${dbName}) ===`);
  const res = spawnSync("npx", ["tsx", file], {
    stdio: "inherit",
    env: childEnv,
    shell: process.platform === "win32",
  });

  if (res.error) {
    console.error(`TEST_RESULT: file=${file} status=FAIL error=${res.error.message}`);
    finalExitCode = 1;
    break;
  }

  const code = res.status ?? 1;
  if (code !== 0) {
    console.error(`TEST_RESULT: file=${file} status=FAIL exitCode=${code}`);
    finalExitCode = code;
    break;
  }

  console.log(`TEST_RESULT: file=${file} status=PASS exitCode=0`);
}

console.log(`\nFINAL_EXIT_CODE=${finalExitCode}`);
process.exit(finalExitCode);