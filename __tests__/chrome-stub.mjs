/**
 * Stands in for Chrome in media.test.ts: enough of the DevTools protocol to
 * get `npm run media` going, then the failure named by `STUB`:
 *
 *   exit     ends at once, as Chrome does as root without --no-sandbox
 *   mute     runs, and never says where it listens
 *   die:N    answers N calls and is gone
 *   close:N  answers N calls and closes the socket, but keeps running
 *   deaf:N   answers N calls and no more
 *
 * It writes its process id to `STUB_PID`, and a file into its profile.
 */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";

const [mode, count] = process.env.STUB.split(":");
const profile = process.argv.find((arg) => arg.startsWith("--user-data-dir=")).slice("--user-data-dir=".length);
writeFileSync(process.env.STUB_PID, String(process.pid));
writeFileSync(join(profile, "Local State"), "{}");

if (mode === "exit") {
  console.error("stub: no usable sandbox");
  process.exit(1);
}

const ANSWERS = {
  "Browser.getVersion": { product: "Stub/1" },
  "Target.createTarget": { targetId: "T" },
  "Target.attachToTarget": { sessionId: "S" },
  "Runtime.evaluate": { result: { value: null } },
};

/** One unmasked text frame; nothing here is longer than 125 bytes. */
const frame = (message) => {
  const text = Buffer.from(JSON.stringify(message));
  return Buffer.concat([Buffer.from([0x81, text.length]), text]);
};

const server = createServer();
server.on("upgrade", (req, socket) => {
  const accept = createHash("sha1").update(`${req.headers["sec-websocket-key"]}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest("base64");
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  socket.on("error", () => {});
  let bytes = Buffer.alloc(0);
  let answered = 0;
  socket.on("data", (chunk) => {
    bytes = Buffer.concat([bytes, chunk]);
    while (bytes.length >= 6) {
      const short = bytes[1] & 0x7f;
      const start = short === 126 ? 8 : 6;
      if (bytes.length < start) return;
      const length = short === 126 ? bytes.readUInt16BE(2) : short;
      if (bytes.length < start + length) return;
      const mask = bytes.subarray(start - 4, start);
      const text = Buffer.from(bytes.subarray(start, start + length).map((byte, i) => byte ^ mask[i % 4]));
      bytes = bytes.subarray(start + length);
      if (answered >= Number(count)) continue;
      const { id, method } = JSON.parse(text.toString());
      answered += 1;
      socket.write(frame({ id, result: ANSWERS[method] ?? {} }), () => {
        if (answered < Number(count)) return;
        if (mode === "die") process.kill(process.pid, "SIGKILL");
        if (mode === "close") socket.destroy();
      });
      if (method === "Page.navigate") socket.write(frame({ method: "Page.loadEventFired", params: {} }));
    }
  });
});
server.listen(0, "127.0.0.1", () => {
  if (mode !== "mute") console.error(`DevTools listening on ws://127.0.0.1:${server.address().port}/`);
});
