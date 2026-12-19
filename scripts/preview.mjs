import { database, seed, ids, asUser, rpc } from "./database.mjs";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
if (process.env.VERCEL || process.env.NODE_ENV === "production")
  throw Error("로컬 개발 전용");
const key = randomUUID();
const db = await database();
await seed(db);
const files = new Map();
const server = createServer(async (req, res) => {
  if (req.headers.authorization !== key || req.method !== "POST") {
    res.writeHead(403).end();
    return;
  }
  try {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const { role, fn, c, d } = JSON.parse(raw);
    const uid =
      ids[{ student: 0, other: 1, staff: 31, owner: 30, pending: 28 }[role]];
    let data;
    if (fn === "download" || fn === "upload") {
      await asUser(db, uid, async (tx) => {
        if (fn === "upload") {
          await tx.query(
            "insert into storage.objects values('course-files',$1)",
            [d.path],
          );
          files.set(d.path, d.bytes);
          data = true;
        } else {
          const a = await tx.query(
            "select name from storage.objects where name=$1",
            [d.path],
          );
          if (!a.rows.length) throw Error();
          data = files.get(d.path);
        }
      });
    } else if (fn === "signup") {
      const id = randomUUID();
      await db.query(
        "insert into auth.users(id,raw_user_meta_data) values($1,$2::jsonb)",
        [id, JSON.stringify(d)],
      );
      data = true;
    } else data = await rpc(db, uid, fn, c, d);
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(data));
  } catch {
    res.writeHead(403).end();
  }
});
server.listen(0, "127.0.0.1", () => {
  const child = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "dev",
      "--hostname",
      "127.0.0.1",
      "--port",
      process.env.PORT || "3000",
    ],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        NEXT_TELEMETRY_DISABLED: "1",
        LOCAL_BOARD: key,
        LOCAL_PORT: String(server.address().port),
      },
    },
  );
  child.on("exit", (code) => process.exit(code ?? 1));
  process.on("exit", () => child.kill());
});
