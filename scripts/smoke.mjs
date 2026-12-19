// 운영 빌드를 임시 루프백 포트에서 읽기 전용으로 점검한다.
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
const port = 32117,
  base = "http://127.0.0.1:" + port;
const child = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    String(port),
  ],
  { stdio: "inherit" },
);
try {
  await delay(3200);
  assert.equal(child.exitCode, null);
  for (const p of ["/", "/admin", "/signup"]) {
    const r = await fetch(base + p, { headers: { cookie: "demo=owner" } });
    const body = await r.text();
    assert.equal(r.status, 200);
    assert.ok(body.includes("운영 준비 중"));
    assert.ok(
      !body.includes("로컬 미리보기") &&
        !body.includes("운영 대시보드") &&
        !body.includes("가상 관계사"),
    );
    if (p === "/signup") assert.ok(body.includes("가입 신청을 받지 않습니다"));
    console.log("PASS", p);
  }
  const r = await fetch(base + "/api/board", {
    method: "POST",
    headers: {
      origin: base,
      "Content-Type": "application/json",
      "X-Board": "1",
    },
    body: JSON.stringify({ action: "demo", role: "owner" }),
  });
  assert.equal(r.status, 400);
  console.log("PASS 운영 빌드에서 미리보기 역할 요청 차단");
} finally {
  child.kill();
}
