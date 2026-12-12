#!/usr/bin/env node

import * as NodeChildProcess from "node:child_process";
import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Schedule from "effect/Schedule";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import { Command, Flag } from "effect/cli";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

const database = "statev2.sqlite";
const settingsFiles = [
  "settings.json",
  "client-settings.json",
  "desktop-settings.json",
  "keybindings.json",
  "keybindings-migrations",
];
const assets = ["attachments", "themes"];
const antigravity = "providers/antigravity";
const antigravityProfileEntries = new Set(["GEMINI.md", "config", "antigravity-acp"]);
const antigravityAcpEntries = new Set([
  "annotations",
  "brain",
  "conversation_summaries.db",
  "conversations",
  "implicit",
  "jetbox_summaries_proto.pb",
  "jetski_state.pbtxt",
  "settings.json",
]);
const antigravityConfigEntries = new Set([".migrated", "config.json", "projects", "skills"]);

type MigrationOptions = {
  readonly source: string;
  readonly target: string;
  readonly dryRun: boolean;
  readonly snapshotOnly: boolean;
  readonly offlineSource: boolean;
  readonly offlineAntigravity: boolean;
};
type Entry = {
  readonly relative: string;
  readonly bytes: number;
} & (
  | { readonly kind: "directory" }
  | { readonly kind: "sqlite"; readonly identity: string }
  | { readonly kind: "file"; readonly stamp: string }
);
type Skipped = {
  readonly relative: string;
  readonly reason: string;
  readonly files: number | null;
  readonly bytes: number | null;
};

class MigrationError extends Schema.TaggedError<MigrationError>()("MigrationError", {
  message: Schema.String,
  retryable: Schema.optionalKey(Schema.Boolean),
}) {}

const stop = (message: string) => new MigrationError({ message });

const collect = <E>(stream: Stream.Stream<Uint8Array, E>) =>
  stream.pipe(
    Stream.decodeText(),
    Stream.runFold(
      () => "",
      (output, chunk) => output + chunk,
    ),
  );

const run = Effect.fn("SquadTakeover.run")(function* (executable: string, args: string[]) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const child = yield* spawner.spawn(
    ChildProcess.make(executable, args, {
      env: { PATH: "/usr/bin:/bin", LC_ALL: "C" },
      extendEnv: false,
      stdin: "ignore",
    }),
  );
  const [out, err, exit] = yield* Effect.all(
    [collect(child.stdout), collect(child.stderr), child.exitCode],
    { concurrency: "unbounded" },
  );
  return { out, err, exit: Number(exit) };
}, Effect.scoped);

const lstat = Effect.fn("SquadTakeover.lstat")(function* (name: string) {
  const fs = yield* FileSystem.FileSystem;
  return yield* fs.lstat(name).pipe(
    Effect.catchIf(
      (error) => error.reason._tag === "NotFound",
      () => Effect.succeed(undefined),
    ),
  );
});

const verifyClosed = Effect.fn("SquadTakeover.verifyClosed")(function* (databasePath: string) {
  const result = yield* run("/usr/sbin/lsof", ["-t", databasePath]);
  if (result.exit !== 1 || result.out.trim() || result.err.trim()) {
    return yield* stop(
      `Could not verify that ${databasePath} is closed. Stop its owning app first.`,
    );
  }
});

const sqliteIdentity = (info: FileSystem.File.Info | undefined) =>
  info && `${info.dev}:${Option.getOrUndefined(info.ino)}`;

const fileStamp = (info: FileSystem.File.Info | undefined) =>
  info &&
  `${info.dev}:${Option.getOrUndefined(info.ino)}:${info.size}:${Option.getOrUndefined(info.mtime)?.getTime()}`;

const isAntigravitySkillFile = (relative: string) =>
  /^providers\/antigravity\/[a-f0-9]{64}\/config\/skills\//.test(relative);

function antigravitySkip(relative: string): string | undefined {
  const [instance, root, name] = relative.slice(antigravity.length + 1).split("/");
  if (!/^[a-f0-9]{64}$/.test(instance ?? "")) return "not an Antigravity instance directory";
  if (!root) return;
  if (!antigravityProfileEntries.has(root)) return "outside the Antigravity profile allowlist";
  if (root === "config" && name && !antigravityConfigEntries.has(name)) {
    return "Antigravity runtime, connections or unlisted configuration";
  }
  if (root !== "antigravity-acp" || !name || antigravityAcpEntries.has(name)) return;
  if (["cache", "acp_token.json", "installation_id"].includes(name)) {
    return "Antigravity authentication, identity or cache";
  }
  if (["bin", "builtin", "crashes", "log", "mcp", "tmp"].includes(name)) {
    return "generated Antigravity runtime, connections or diagnostics";
  }
  return "outside the Antigravity history and settings allowlist";
}

const buildPlan = Effect.fn("SquadTakeover.buildPlan")(function* (
  source: string,
  snapshotOnly: boolean,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const entries: Entry[] = [];
  const skipped: Skipped[] = [];
  const skip = (relative: string, reason: string, info?: FileSystem.File.Info) => {
    skipped.push({
      relative,
      reason,
      files: info?.type === "Directory" ? null : info?.type === "File" ? 1 : 0,
      bytes: info?.type === "Directory" ? null : info?.type === "File" ? Number(info.size) : 0,
    });
  };

  const visit = Effect.fn("SquadTakeover.visit")(function* (
    relative: string,
    providerData: boolean,
  ): Effect.fn.Return<void, FileSystemError, FileSystem.FileSystem> {
    const from = path.join(source, relative);
    const info = yield* lstat(from);
    if (!info) {
      skip(relative, "missing at inventory time");
      return;
    }
    if (
      (settingsFiles.includes(relative) && info.type !== "File") ||
      ((assets.includes(relative) || relative === antigravity) && info.type !== "Directory")
    ) {
      skip(relative, "unexpected type for allowlisted entry", info);
      return;
    }
    if (providerData && relative !== antigravity) {
      const reason = antigravitySkip(relative);
      const base = path.basename(relative);
      if (reason) {
        skip(relative, reason, info);
        return;
      }
      if (
        /^(?:.*(?:oauth|credential|acp[-_]auth|acp[-_]token).*|auth\.json|agentapi)$/i.test(base)
      ) {
        skip(relative, "Antigravity login or generated runtime", info);
        return;
      }
      if (/\.(?:db|sqlite)(?:-wal|-shm|-journal)$/.test(base)) {
        skip(relative, "SQLite sidecar handled by backup", info);
        return;
      }
    }
    switch (info.type) {
      case "Directory": {
        entries.push({ relative, kind: "directory", bytes: 0 });
        const children = (yield* fs.readDirectory(from)).sort();
        for (const child of children) {
          yield* visit(path.join(relative, child), providerData);
        }
        break;
      }
      case "File": {
        const bytes = Number(info.size);
        entries.push(
          providerData && /\.(?:db|sqlite)$/.test(relative)
            ? { relative, kind: "sqlite", bytes, identity: sqliteIdentity(info)! }
            : { relative, kind: "file", bytes, stamp: fileStamp(info)! },
        );
        break;
      }
      default:
        skip(relative, "symbolic link or special file", info);
    }
  });

  const main = yield* lstat(path.join(source, database));
  if (main?.type !== "File" || main.size === 0n) {
    return yield* stop("userdata/statev2.sqlite must be a nonempty regular file.");
  }
  entries.push({
    relative: database,
    kind: "sqlite",
    bytes: Number(main.size),
    identity: sqliteIdentity(main)!,
  });
  const names = (yield* fs.readDirectory(source)).sort();
  for (const name of names) {
    if (name === database) continue;
    if (!snapshotOnly && [...settingsFiles, ...assets].includes(name)) {
      yield* visit(name, false);
      continue;
    }
    if (!snapshotOnly && name === "providers") {
      if ((yield* lstat(path.join(source, name)))?.type !== "Directory") {
        skip(name, "providers must be a regular directory");
        continue;
      }
      const providers = (yield* fs.readDirectory(path.join(source, name))).sort();
      for (const provider of providers) {
        if (provider === "antigravity") continue;
        const relative = path.join(name, provider);
        skip(relative, "outside the provider allowlist", yield* lstat(path.join(source, relative)));
      }
      yield* visit(antigravity, true);
      continue;
    }
    const reason = name.startsWith(database + "-")
      ? "SQLite sidecar handled by backup"
      : snapshotOnly
        ? "database-only snapshot"
        : "outside the userdata allowlist";
    skip(name, reason, yield* lstat(path.join(source, name)));
  }
  if (!snapshotOnly) {
    for (const name of [...settingsFiles, ...assets, "providers"]) {
      if (!names.includes(name)) skip(name, "absent");
    }
  }

  return { entries, skipped };
});

type FileSystemError = Effect.Error<ReturnType<FileSystem.FileSystem["lstat"]>>;

const copyVerifiedHandle = Effect.fn("SquadTakeover.copyVerifiedHandle")(function* (
  sourceDir: string,
  from: string,
  to: string,
  verify: (info: FileSystem.File.Info) => boolean,
  targetMode: (info: FileSystem.File.Info) => number,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;

  const resolved = yield* fs.realPath(from);
  if (!contains(path, sourceDir, resolved)) {
    return yield* stop(`Source file resolves outside the allowed directory at ${from}.`);
  }

  const input = yield* fs.open(from, { flag: "r", noFollow: true });
  const opened = yield* input.stat;
  if (opened.type !== "File" || !verify(opened) || (yield* fs.realPath(from)) !== resolved) {
    return yield* stop(`Source file changed after inventory at ${from}.`);
  }

  const mode = targetMode(opened);
  const output = yield* fs.open(to, { flag: "wx", mode });
  const buffer = new Uint8Array(256 * 1024);
  let copied = 0;
  for (let size = yield* input.read(buffer); size > 0; size = yield* input.read(buffer)) {
    yield* output.writeAll(buffer.subarray(0, size));
    copied += size;
  }
  const after = yield* input.stat;
  if (copied !== Number(opened.size) || fileStamp(after) !== fileStamp(opened)) {
    return yield* stop(`Source file changed during copy at ${from}.`);
  }
  yield* fs.chmod(to, mode);
  return copied;
}, Effect.scoped);

const verifySqliteSource = Effect.fn("SquadTakeover.verifySqliteSource")(function* (
  sourceDir: string,
  source: string,
  expectedIdentity: string,
  expectedRealPath?: string,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const info = yield* lstat(source);
  if (info?.type !== "File" || sqliteIdentity(info) !== expectedIdentity) {
    return yield* stop(`SQLite source changed after inventory at ${source}.`);
  }
  const resolved = yield* fs.realPath(source);
  if (
    !contains(path, sourceDir, resolved) ||
    (expectedRealPath !== undefined && resolved !== expectedRealPath)
  ) {
    return yield* stop(`SQLite source resolved outside or moved after inventory at ${source}.`);
  }
  return resolved;
});

const hexDigit = (byte: number): number => {
  if (byte >= 0x30 && byte <= 0x39) return byte - 0x30;
  if (byte >= 0x61 && byte <= 0x66) return byte - 0x61 + 10;
  if (byte >= 0x41 && byte <= 0x46) return byte - 0x41 + 10;
  return -1;
};

// Under LC_ALL=C, macOS lsof escapes non-ASCII UTF-8 bytes as \xNN and backslashes as \\.
const decodeLsofPath = (raw: string): string => {
  const input = Buffer.from(raw, "utf8");
  const output: number[] = [];
  for (let i = 0; i < input.length;) {
    if (input[i] === 0x5c && i + 1 < input.length) {
      if (input[i + 1] === 0x78 && i + 3 < input.length) {
        const hi = hexDigit(input[i + 2]!);
        const lo = hexDigit(input[i + 3]!);
        if (hi >= 0 && lo >= 0) {
          output.push((hi << 4) | lo);
          i += 4;
          continue;
        }
      }
      if (input[i + 1] === 0x5c) {
        output.push(0x5c);
        i += 2;
        continue;
      }
    }
    output.push(input[i]!);
    i += 1;
  }
  return Buffer.from(output).toString("utf8");
};

const parseLsofOpenFiles = (output: string) => {
  const records: Array<{
    fd: string;
    type?: string;
    dev?: bigint;
    ino?: string;
    name?: string;
  }> = [];
  let current: (typeof records)[number] | undefined;
  for (const line of output.split("\n")) {
    if (!line) continue;
    const field = line[0];
    const value = line.slice(1);
    if (field === "f") {
      current = { fd: value };
      records.push(current);
    } else if (current) {
      if (field === "t") current.type = value;
      else if (field === "D") {
        try {
          current.dev = BigInt(value);
        } catch {
          current.dev = undefined;
        }
      } else if (field === "i") current.ino = value;
      else if (field === "n") current.name = decodeLsofPath(value);
    }
  }
  return records;
};

const verifyLiveSqliteOpenFd = (
  pid: number,
  source: string,
  resolvedSource: string,
  expectedIdentity: string,
): MigrationError | undefined => {
  const lsof = NodeChildProcess.spawnSync(
    "/usr/sbin/lsof",
    ["-n", "-P", "-a", "-p", String(pid), "-F", "ftDin"],
    {
      encoding: "utf8",
      env: { PATH: "/usr/bin:/bin", LC_ALL: "C" },
    },
  );
  if (lsof.status !== 0) {
    return stop(`Could not verify the open SQLite source identity at ${source}.`);
  }
  const regularFds = parseLsofOpenFiles(lsof.stdout).filter(
    (record) => /^\d+$/.test(record.fd) && record.type === "REG",
  );
  const mainFds = regularFds.filter((record) => record.name === resolvedSource);
  const matchesMain =
    mainFds.length > 0 &&
    mainFds.every(
      (record) =>
        record.dev !== undefined &&
        record.ino !== undefined &&
        `${record.dev}:${record.ino}` === expectedIdentity,
    );
  if (!matchesMain) {
    return stop(`SQLite source changed after inventory at ${source}.`);
  }
  return undefined;
};

const runVerifiedOnlineSqliteBackup = (input: {
  readonly sandboxArgs: ReadonlyArray<string>;
  readonly source: string;
  readonly resolvedSource: string;
  readonly expectedIdentity: string;
  readonly destination: string;
}) =>
  Effect.callback<void, MigrationError>((resume) => {
    const marker = "__SQUAD_SQLITE_OPENED__";
    const child = NodeChildProcess.spawn(
      "/usr/bin/sandbox-exec",
      [...input.sandboxArgs, "-readonly", input.source],
      {
        env: { PATH: "/usr/bin:/bin", LC_ALL: "C" },
        stdio: ["pipe", "pipe", "pipe"],
      },
    );
    let stdout = "";
    let stderr = "";
    let verified = false;
    let settled = false;
    const finish = (effect: Effect.Effect<void, MigrationError>) => {
      if (settled) return;
      settled = true;
      resume(effect);
    };
    const killChild = () => {
      try {
        child.kill("SIGKILL");
      } catch {
        // Ignore if already exited.
      }
    };
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
      if (verified || !stdout.split("\n").includes(marker)) return;
      const pid = child.pid;
      if (pid === undefined) {
        killChild();
        finish(
          Effect.fail(stop(`Could not verify the open SQLite source identity at ${input.source}.`)),
        );
        return;
      }
      const mismatch = verifyLiveSqliteOpenFd(
        pid,
        input.source,
        input.resolvedSource,
        input.expectedIdentity,
      );
      if (mismatch) {
        killChild();
        finish(Effect.fail(mismatch));
        return;
      }
      verified = true;
      child.stdin.write(`.backup ${JSON.stringify(input.destination)}\n.quit\n`);
      child.stdin.end();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", () => {
      finish(
        Effect.fail(
          new MigrationError({
            message: `SQLite or sandbox error while backing up ${input.source}.`,
            retryable: false,
          }),
        ),
      );
    });
    child.on("close", (code) => {
      if (settled) return;
      if (verified && code === 0 && !stderr.trim()) {
        finish(Effect.void);
        return;
      }
      const retryable = /busy|locked/i.test(stderr);
      const reason = retryable
        ? "SQLite lock conflict"
        : /readonly|permission|denied|disk i\/o|unable to open database/i.test(stderr)
          ? "SQLite read-only, permissions or I/O error (a WAL source may need its existing SHM)"
          : "SQLite or sandbox error";
      finish(
        Effect.fail(
          new MigrationError({
            message: `${reason} while backing up ${input.source}.`,
            retryable,
          }),
        ),
      );
    });
    child.stdin.write(`.timeout 2500\nPRAGMA schema_version;\n.print ${marker}\n`);
    return Effect.sync(killChild);
  });

const sqliteBackup = Effect.fn("SquadTakeover.sqliteBackup")(function* (
  sourceDir: string,
  source: string,
  destination: string,
  staging: string,
  offlineSource: boolean,
  expectedIdentity: string,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const sidecars = ["-wal", "-shm", "-journal"] as const;
  const resolvedSource = yield* verifySqliteSource(sourceDir, source, expectedIdentity);
  for (const suffix of sidecars) {
    const info = yield* lstat(source + suffix);
    if (info && info.type !== "File") {
      return yield* stop(`Non-regular SQLite sidecar at ${source + suffix}.`);
    }
  }
  let input = source;
  if (offlineSource) {
    yield* verifyClosed(source);
    const originals = [source, ...sidecars.map((suffix) => source + suffix)];
    const before = yield* Effect.forEach(originals, (name) =>
      lstat(name).pipe(Effect.map(fileStamp)),
    );
    const beforeSourceStamp = before[0];
    if (!beforeSourceStamp) {
      return yield* stop(`SQLite source changed after inventory at ${source}.`);
    }
    const offlineDir = yield* fs.makeTempDirectoryScoped({ directory: staging });
    input = path.join(offlineDir, path.basename(source));
    yield* copyVerifiedHandle(
      sourceDir,
      source,
      input,
      (info) => sqliteIdentity(info) === expectedIdentity && fileStamp(info) === beforeSourceStamp,
      () => 0o600,
    );
    for (const suffix of ["-wal", "-journal"] as const) {
      const expectedStamp = before[sidecars.indexOf(suffix) + 1];
      if (expectedStamp !== undefined) {
        yield* copyVerifiedHandle(
          sourceDir,
          source + suffix,
          input + suffix,
          (info) => fileStamp(info) === expectedStamp,
          () => 0o600,
        );
      }
    }
    yield* verifyClosed(source);
    yield* verifySqliteSource(sourceDir, source, expectedIdentity, resolvedSource);
    const after = yield* Effect.forEach(originals, (name) =>
      lstat(name).pipe(Effect.map(fileStamp)),
    );
    if (before.some((stamp, index) => stamp !== after[index])) {
      return yield* stop(`The supposedly offline database changed during copy at ${source}.`);
    }
  }
  const sandbox = `(version 1)
(allow default)
(deny file-write*)
(allow file-write* (subpath ${JSON.stringify(staging)}))`;
  // These are paths in SQLite shell syntax and sandbox policy, not SQL literals.
  const quote = (value: string) => JSON.stringify(value);
  const args = [
    "-f",
    path.join(staging, "sqlite.sb"),
    "/usr/bin/sqlite3",
    "-batch",
    "-bail",
    "-init",
    "/dev/null",
  ];
  yield* fs.writeFileString(path.join(staging, "sqlite.sb"), sandbox, { mode: 0o600 });
  const attempt = Effect.gen(function* () {
    yield* fs.remove(destination, { force: true });
    if (!offlineSource) {
      yield* runVerifiedOnlineSqliteBackup({
        sandboxArgs: args,
        source,
        resolvedSource,
        expectedIdentity,
        destination,
      });
      return;
    }
    const result = yield* run("/usr/bin/sandbox-exec", [
      ...args,
      "-cmd",
      ".timeout 2500",
      input,
      `.backup ${quote(destination)}`,
    ]);
    if (result.exit !== 0 || result.err.trim()) {
      const retryable = /busy|locked/i.test(result.err);
      const reason = retryable
        ? "SQLite lock conflict"
        : /readonly|permission|denied|disk i\/o|unable to open database/i.test(result.err)
          ? "SQLite read-only, permissions or I/O error (a WAL source may need its existing SHM)"
          : "SQLite or sandbox error";
      return yield* new MigrationError({
        message: `${reason} while backing up ${source}.`,
        retryable,
      });
    }
  }).pipe(
    Effect.timeout("40 seconds"),
    Effect.retry({
      schedule: Schedule.recurs(2).pipe(Schedule.addDelay(() => Effect.succeed("1 second"))),
      while: (error) => error._tag === "MigrationError" && error.retryable === true,
    }),
  );
  yield* attempt;
  if (!offlineSource) {
    yield* verifySqliteSource(sourceDir, source, expectedIdentity, resolvedSource);
  }
  const check = yield* run("/usr/bin/sandbox-exec", [
    ...args,
    destination,
    "PRAGMA journal_mode=DELETE; PRAGMA integrity_check;",
  ]).pipe(Effect.timeout("60 seconds"));
  if (check.exit !== 0 || check.err.trim() || check.out.trim() !== "delete\nok") {
    return yield* stop(`SQLite integrity verification failed for ${source}.`);
  }
  // macOS SQLite can leave an SHM file after successfully switching to DELETE.
  yield* fs.remove(destination + "-shm", { force: true });
  for (const suffix of sidecars) {
    if (yield* lstat(destination + suffix)) {
      return yield* stop(`Backup is not self-contained for ${source}.`);
    }
  }
  yield* fs.chmod(destination, 0o600);
  return Number((yield* fs.stat(destination)).size);
});

function contains(path: Path.Path, parent: string, child: string): boolean {
  const relative = path.relative(parent, child);
  return relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

const copyInventoriedFile = Effect.fn("SquadTakeover.copyInventoriedFile")(function* (
  sourceDir: string,
  relative: string,
  from: string,
  to: string,
  stamp: string,
) {
  const preserveOwnerExec = isAntigravitySkillFile(relative);
  return yield* copyVerifiedHandle(
    sourceDir,
    from,
    to,
    (info) => fileStamp(info) === stamp,
    (info) => (preserveOwnerExec && (info.mode & 0o100) !== 0 ? 0o700 : 0o600),
  );
});

export const migrateFromT3 = Effect.fn("SquadTakeover.migrateFromT3")(function* (
  options: MigrationOptions,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  if ((yield* HostProcess.Platform) !== "darwin") {
    return yield* stop("This script requires macOS.");
  }
  const source = yield* fs.realPath(path.resolve(options.source));
  const targetInput = path.resolve(options.target);
  const targetParent = yield* fs.realPath(path.dirname(targetInput));
  const target = path.join(targetParent, path.basename(targetInput));
  if (contains(path, source, target) || contains(path, target, source)) {
    return yield* stop("Source and target must not overlap.");
  }
  if (yield* lstat(target)) return yield* stop("Target already exists. Choose a new path.");
  const sourceData = path.join(source, "userdata");
  if ((yield* lstat(sourceData))?.type !== "Directory") {
    return yield* stop("Source must contain a regular userdata directory.");
  }

  const { entries, skipped } = yield* buildPlan(sourceData, options.snapshotOnly);
  const updated = new Map<string, number>();
  if (!options.dryRun) {
    const staging = yield* fs.makeTempDirectoryScoped({
      directory: targetParent,
      prefix: ".squad-migrate-",
    });
    yield* fs.chmod(staging, 0o700);
    const output = path.join(staging, "output");
    const data = path.join(output, "userdata");
    yield* fs.makeDirectory(data, { recursive: true, mode: 0o700 });
    for (const entry of entries) {
      const from = path.join(sourceData, entry.relative);
      const to = path.join(data, entry.relative);
      if (entry.kind === "directory") {
        yield* fs.makeDirectory(to, { recursive: true, mode: 0o700 });
      } else if (entry.kind === "sqlite") {
        yield* fs.makeDirectory(path.dirname(to), { recursive: true, mode: 0o700 });
        const offline =
          options.offlineSource || (options.offlineAntigravity && entry.relative !== database);
        updated.set(
          entry.relative,
          yield* sqliteBackup(sourceData, from, to, staging, offline, entry.identity),
        );
      } else {
        updated.set(
          entry.relative,
          yield* copyInventoriedFile(sourceData, entry.relative, from, to, entry.stamp),
        );
      }
    }
    if (yield* lstat(target)) return yield* stop("Target appeared during migration.");
    yield* fs.rename(output, target);
  }

  const groups = new Map<string, { relative: string; files: number; bytes: number }>();
  for (const entry of entries) {
    const relative = entry.relative.startsWith(antigravity)
      ? antigravity
      : (entry.relative.split(path.sep)[0] ?? entry.relative);
    const group = groups.get(relative) ?? { relative, files: 0, bytes: 0 };
    if (entry.kind !== "directory") {
      group.files++;
      group.bytes += updated.get(entry.relative) ?? entry.bytes;
    }
    groups.set(relative, group);
  }
  return {
    source,
    target,
    dryRun: options.dryRun,
    snapshotOnly: options.snapshotOnly,
    offlineSource: options.offlineSource,
    offlineAntigravity: options.offlineAntigravity,
    files: [...groups.values()].reduce((sum, group) => sum + group.files, 0),
    bytes: [...groups.values()].reduce((sum, group) => sum + group.bytes, 0),
    entries: [...groups.values()],
    skipped,
  };
}, Effect.scoped);

const command = Command.make(
  "migrate-from-t3",
  {
    source: Flag.String("source").pipe(Flag.withSchema(Schema.NonEmptyString)),
    target: Flag.String("target").pipe(Flag.withSchema(Schema.NonEmptyString)),
    dryRun: Flag.Boolean("dry-run").pipe(Flag.withDefault(false)),
    snapshotOnly: Flag.Boolean("snapshot-only").pipe(Flag.withDefault(false)),
    offlineSource: Flag.Boolean("offline-source").pipe(Flag.withDefault(false)),
    offlineAntigravity: Flag.Boolean("offline-antigravity").pipe(Flag.withDefault(false)),
  },
  (options) =>
    migrateFromT3(options).pipe(
      Effect.flatMap((report) => Console.log(JSON.stringify(report, null, 2))),
    ),
);

if (import.meta.main) {
  Command.run(command, { version: "1.0.0" }).pipe(
    Effect.provide(NodeServices.layer),
    NodeRuntime.runMain,
  );
}
