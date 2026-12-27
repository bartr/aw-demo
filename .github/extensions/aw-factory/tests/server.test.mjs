import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { startServer } from "../server.mjs";
import fixture from "./fixtures/parallel-stack.mjs";

test("same-process callers share a server until the last handle closes", async (t) => {
    const first = await startServer({ repo: "owner/repo", port: 0 });
    t.after(() => first.close());
    const port = Number(new URL(first.url).port);
    const second = await startServer({ repo: "OWNER/REPO", port });
    t.after(() => second.close());
    assert.equal(second.url, first.url);
    assert.equal(second.reused, true);
    await assert.rejects(startServer({ repo: "owner/other", port }), /incompatible/);
    await first.close();
    assert.equal((await fetch(`${second.url}api/instance`)).status, 200);
    await second.close();
    await assert.rejects(fetch(`${second.url}api/instance`));
});

test("reuses a compatible server owned by another process without stopping it", { timeout: 10000 }, async (t) => {
    const preview = fileURLToPath(new URL("../preview.mjs", import.meta.url));
    const child = spawn(process.execPath, [preview, "--repo", "owner/repo", "--port", "0"], { stdio: ["ignore", "pipe", "pipe"] });
    t.after(async () => {
        if (child.exitCode === null && child.signalCode === null) {
            const exited = once(child, "exit");
            child.kill("SIGTERM");
            await exited;
        }
    });
    const [output] = await once(child.stdout, "data");
    const url = output.toString().match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
    assert.ok(url, "preview prints its listening URL");
    const port = Number(new URL(url).port);
    const borrowed = await startServer({ repo: "owner/repo", port });
    assert.equal(borrowed.reused, true);
    await assert.rejects(startServer({ repo: "owner/other", port }), /incompatible/);
    const duplicate = await promisify(execFile)(process.execPath, [preview, "--repo", "owner/repo", "--port", String(port)], { timeout: 5000 });
    assert.match(duplicate.stdout, /Using an existing server/);
    await borrowed.close();
    assert.equal((await fetch(`${url}api/instance`)).status, 200);
});

test("rejects fixture and unrecognized services on the requested port", async (t) => {
    const fixtureServer = await startServer({ repo: "owner/repo", port: 0, fixture });
    t.after(() => fixtureServer.close());
    const fixturePort = Number(new URL(fixtureServer.url).port);
    await assert.rejects(startServer({ repo: "owner/repo", port: fixturePort }), /incompatible/);
    await assert.rejects(startServer({ repo: "owner/repo", port: fixturePort, fixture }), /incompatible/);

    const other = createServer((req, res) => res.writeHead(404).end());
    await new Promise((resolve) => other.listen(0, "127.0.0.1", resolve));
    t.after(() => new Promise((resolve) => other.close(resolve)));
    await assert.rejects(startServer({ repo: "owner/repo", port: other.address().port }), /unrecognized service/);
});
