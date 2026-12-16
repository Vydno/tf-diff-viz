/**
 * Reading a `modules.json` from disk for the CLI and the report action. A
 * file given explicitly that cannot be read, is too large or is not a
 * `modules.json` fails the run with a `ModulesFileError` that says why.
 */
import { constants } from "node:fs";
import { open } from "node:fs/promises";
import { MODULES_FILE_BYTES, ModulesFileError, parseManifest, type Manifest } from "./modules";

/**
 * Read and check one file. `what` names where the path came from (a flag or
 * an input) in errors. The path is used as given, relative to the working
 * directory like the plan's; nothing it names is followed further.
 */
export async function readManifest(path: string, what: string): Promise<Manifest> {
  // Non-blocking, so a FIFO in the file's place is refused below rather than waited on.
  const handle = await open(path, constants.O_RDONLY | (constants.O_NONBLOCK ?? 0)).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") throw new ModulesFileError(`${what}: file not found: ${path}`);
    if (error.code === "EACCES") throw new ModulesFileError(`${what}: cannot read ${path} (permission denied).`);
    throw new ModulesFileError(`${what}: cannot open ${path}: ${error.message}`);
  });
  try {
    const stat = await handle.stat();
    if (!stat.isFile()) throw new ModulesFileError(`${what}: ${path} is not a file.`);
    if (stat.size > MODULES_FILE_BYTES) {
      throw new ModulesFileError(`${what}: ${path} is ${stat.size} bytes; a modules.json is read only up to ${MODULES_FILE_BYTES} bytes (4 MiB).`);
    }
    // Read no more than the cap and one byte, so a file that grows meanwhile is refused too.
    const buffer = Buffer.alloc(MODULES_FILE_BYTES + 1);
    let length = 0;
    for (;;) {
      const { bytesRead } = await handle.read(buffer, length, buffer.length - length, length);
      if (bytesRead === 0) break;
      length += bytesRead;
      if (length > MODULES_FILE_BYTES) {
        throw new ModulesFileError(`${what}: ${path} is larger than ${MODULES_FILE_BYTES} bytes (4 MiB), the most a modules.json is read up to.`);
      }
    }
    return parseManifest(buffer.toString("utf8", 0, length), `${what} (${path})`);
  } catch (error) {
    if (error instanceof ModulesFileError) throw error;
    throw new ModulesFileError(`${what}: cannot read ${path}: ${(error as Error).message}`);
  } finally {
    await handle.close();
  }
}
