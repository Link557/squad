import * as NodeServices from "@effect/platform-node/NodeServices";
import * as HostProcess from "@t3tools/shared/HostProcess";
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Result from "effect/Result";
import * as NodeFS from "node:fs";
import * as NodeSqlite from "node:sqlite";

import { migrateFromT3 } from "./migrate-from-t3.ts";

it.layer(NodeServices.layer)("Squad takeover migration", (it) => {
  it.effect.skipIf(HostProcess.Platform.defaultValue() !== "darwin")(
    "snapshots a live WAL-only commit without changing the source",
    () =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem;
        const path = yield* Path.Path;
        const temporary = yield* fs.makeTempDirectoryScoped({ prefix: "squad-takeover-test-" });
        const source = path.join(temporary, "source");
        const sourceData = path.join(source, "userdata");
        const database = path.join(sourceData, "statev2.sqlite");
        const target = path.join(temporary, 'backup with spaces and "quotes"');
        yield* fs.makeDirectory(sourceData, { recursive: true });

        const writer = yield* Effect.acquireRelease(
          Effect.sync(() => new NodeSqlite.DatabaseSync(database)),
          (db) => Effect.sync(() => db.close()),
        );
        writer.exec("PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0;");
        writer.exec("CREATE TABLE markers (value TEXT); PRAGMA wal_checkpoint(TRUNCATE);");
        writer.exec("INSERT INTO markers VALUES ('only-in-wal');");

        const snapshotOfMainFile = path.join(temporary, "without-wal.sqlite");
        yield* fs.copyFile(database, snapshotOfMainFile);
        const mainOnly = new NodeSqlite.DatabaseSync(snapshotOfMainFile);
        try {
          assert.lengthOf(mainOnly.prepare("SELECT value FROM markers").all(), 0);
        } finally {
          mainOnly.close();
        }

        const files = [database, database + "-wal", database + "-shm"];
        const before = yield* Effect.forEach(files, (file) => fs.readFile(file));
        const manifest = yield* migrateFromT3({
          source,
          target,
          dryRun: false,
          snapshotOnly: true,
          offlineSource: false,
          offlineAntigravity: false,
        });
        const after = yield* Effect.forEach(files, (file) => fs.readFile(file));
        assert.deepStrictEqual(after, before);
        assert.equal(manifest.files, 1);
        assert.deepStrictEqual(yield* fs.readDirectory(path.join(target, "userdata")), [
          "statev2.sqlite",
        ]);

        const result = new NodeSqlite.DatabaseSync(
          path.join(target, "userdata", "statev2.sqlite"),
          {
            readOnly: true,
          },
        );
        try {
          assert.equal(result.prepare("SELECT value FROM markers").get()?.value, "only-in-wal");
          assert.equal(result.prepare("PRAGMA integrity_check").get()?.integrity_check, "ok");
        } finally {
          result.close();
        }
      }),
  );

  for (const replacement of [null, "regular-file", "parent-symlink"] as const) {
    it.effect.skipIf(HostProcess.Platform.defaultValue() !== "darwin")(
      replacement === null
        ? "copies an unchanged ordinary file into the target"
        : `aborts before publishing the target when inventory is followed by a ${replacement} swap`,
      () =>
        Effect.gen(function* () {
          const fs = yield* FileSystem.FileSystem;
          const path = yield* Path.Path;
          const temporary = yield* fs.makeTempDirectoryScoped({ prefix: "squad-takeover-test-" });
          const source = path.join(temporary, "source");
          const sourceData = path.join(source, "userdata");
          const attachments = path.join(sourceData, "attachments");
          const attachment = path.join(attachments, "sample.txt");
          const target = path.join(temporary, "target");
          yield* fs.makeDirectory(attachments, { recursive: true });
          yield* fs.writeFileString(attachment, "original");
          const db = new NodeSqlite.DatabaseSync(path.join(sourceData, "statev2.sqlite"));
          try {
            db.exec("CREATE TABLE markers (value TEXT);");
          } finally {
            db.close();
          }

          const swap = Effect.gen(function* () {
            if (replacement === "regular-file") {
              const other = path.join(temporary, "replacement.txt");
              yield* fs.writeFileString(other, "replaced");
              yield* fs.rename(other, attachment);
            } else if (replacement === "parent-symlink") {
              const outside = path.join(temporary, "outside");
              yield* fs.rename(attachments, outside);
              yield* fs.symlink(outside, attachments);
            }
          });
          const swappedFs = {
            ...fs,
            makeTempDirectoryScoped: (options) =>
              options?.prefix === ".squad-migrate-"
                ? swap.pipe(Effect.andThen(fs.makeTempDirectoryScoped(options)))
                : fs.makeTempDirectoryScoped(options),
          } satisfies FileSystem.FileSystem;
          const result = yield* migrateFromT3({
            source,
            target,
            dryRun: false,
            snapshotOnly: false,
            offlineSource: false,
            offlineAntigravity: false,
          }).pipe(Effect.provideService(FileSystem.FileSystem, swappedFs), Effect.result);
          if (replacement === null) {
            assert.isTrue(Result.isSuccess(result));
            const copied = path.join(target, "userdata", "attachments", "sample.txt");
            assert.equal(yield* fs.readFileString(copied), "original");
          } else {
            assert.isTrue(
              Result.isFailure(result),
              "migration must abort after replacing the source",
            );
            assert.match(
              Result.isFailure(result) ? result.failure.message : "",
              /Source file (changed|resolves outside)/,
            );
            assert.isFalse(yield* fs.exists(target));
          }
          assert.isFalse(
            (yield* fs.readDirectory(temporary)).some((name) => name.startsWith(".squad-migrate-")),
          );
        }),
    );
  }

  it.effect.skipIf(HostProcess.Platform.defaultValue() !== "darwin")(
    "preserves the owner execute bit only for Antigravity skill scripts",
    () =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem;
        const path = yield* Path.Path;
        const temporary = yield* fs.makeTempDirectoryScoped({ prefix: "squad-takeover-skills-" });
        const source = path.join(temporary, "source");
        const sourceData = path.join(source, "userdata");
        const instanceHash = "a".repeat(64);
        const skillScript = path.join(
          sourceData,
          "providers",
          "antigravity",
          instanceHash,
          "config",
          "skills",
          "demo",
          "scripts",
          "run.sh",
        );
        const skillDoc = path.join(
          sourceData,
          "providers",
          "antigravity",
          instanceHash,
          "config",
          "skills",
          "demo",
          "SKILL.md",
        );
        const attachment = path.join(sourceData, "attachments", "note.sh");
        const target = path.join(temporary, "target");
        yield* fs.makeDirectory(path.dirname(skillScript), { recursive: true });
        yield* fs.makeDirectory(path.dirname(attachment), { recursive: true });
        yield* fs.writeFileString(skillScript, "#!/bin/sh\necho ok\n");
        yield* fs.chmod(skillScript, 0o755);
        yield* fs.writeFileString(skillDoc, "# Demo\n");
        yield* fs.chmod(skillDoc, 0o644);
        yield* fs.writeFileString(attachment, "#!/bin/sh\necho noexec\n");
        yield* fs.chmod(attachment, 0o755);
        const db = new NodeSqlite.DatabaseSync(path.join(sourceData, "statev2.sqlite"));
        try {
          db.exec("CREATE TABLE markers (value TEXT);");
        } finally {
          db.close();
        }

        yield* migrateFromT3({
          source,
          target,
          dryRun: false,
          snapshotOnly: false,
          offlineSource: true,
          offlineAntigravity: false,
        });

        const copiedScript = path.join(
          target,
          "userdata",
          "providers",
          "antigravity",
          instanceHash,
          "config",
          "skills",
          "demo",
          "scripts",
          "run.sh",
        );
        const copiedDoc = path.join(
          target,
          "userdata",
          "providers",
          "antigravity",
          instanceHash,
          "config",
          "skills",
          "demo",
          "SKILL.md",
        );
        const copiedAttachment = path.join(target, "userdata", "attachments", "note.sh");
        assert.equal((yield* fs.stat(copiedScript)).mode & 0o777, 0o700);
        assert.equal((yield* fs.stat(copiedDoc)).mode & 0o777, 0o600);
        assert.equal((yield* fs.stat(copiedAttachment)).mode & 0o777, 0o600);
      }),
  );

  for (const offlineSource of [false, true] as const) {
    it.effect.skipIf(HostProcess.Platform.defaultValue() !== "darwin")(
      `aborts when statev2.sqlite is swapped after inventory (offlineSource=${offlineSource})`,
      () =>
        Effect.gen(function* () {
          const fs = yield* FileSystem.FileSystem;
          const path = yield* Path.Path;
          const temporary = yield* fs.makeTempDirectoryScoped({ prefix: "squad-takeover-swapdb-" });
          const source = path.join(temporary, "source");
          const sourceData = path.join(source, "userdata");
          const dbPath = path.join(sourceData, "statev2.sqlite");
          const replacementDb = path.join(temporary, "replacement.sqlite");
          const target = path.join(temporary, "target");
          yield* fs.makeDirectory(sourceData, { recursive: true });
          const original = new NodeSqlite.DatabaseSync(dbPath);
          try {
            original.exec(
              "CREATE TABLE markers (value TEXT); INSERT INTO markers VALUES ('orig');",
            );
          } finally {
            original.close();
          }
          const swapped = new NodeSqlite.DatabaseSync(replacementDb);
          try {
            swapped.exec("CREATE TABLE markers (value TEXT); INSERT INTO markers VALUES ('swap');");
          } finally {
            swapped.close();
          }

          const swappedFs = {
            ...fs,
            makeTempDirectoryScoped: (options) =>
              options?.prefix === ".squad-migrate-"
                ? fs
                    .rename(replacementDb, dbPath)
                    .pipe(Effect.andThen(fs.makeTempDirectoryScoped(options)))
                : fs.makeTempDirectoryScoped(options),
          } satisfies FileSystem.FileSystem;

          const result = yield* migrateFromT3({
            source,
            target,
            dryRun: false,
            snapshotOnly: true,
            offlineSource,
            offlineAntigravity: false,
          }).pipe(Effect.provideService(FileSystem.FileSystem, swappedFs), Effect.result);

          assert.isTrue(Result.isFailure(result), "migration must abort after SQLite swap");
          assert.match(
            Result.isFailure(result) ? result.failure.message : "",
            /SQLite source changed after inventory/,
          );
          assert.isFalse(yield* fs.exists(target));
        }),
    );
  }

  it.effect.skipIf(HostProcess.Platform.defaultValue() !== "darwin")(
    "aborts online backup when statev2.sqlite is swapped right before sqlite3 opens it",
    () =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem;
        const path = yield* Path.Path;
        const temporary = yield* fs.makeTempDirectoryScoped({ prefix: "squad-takeover-toctou-" });
        const source = path.join(temporary, "source");
        const sourceData = path.join(source, "userdata");
        const dbPath = path.join(sourceData, "statev2.sqlite");
        const originalHardLink = path.join(temporary, "original-link.sqlite");
        const replacementDb = path.join(temporary, "replacement.sqlite");
        const target = path.join(temporary, "target");
        yield* fs.makeDirectory(sourceData, { recursive: true });
        const original = new NodeSqlite.DatabaseSync(dbPath);
        try {
          original.exec("CREATE TABLE markers (value TEXT); INSERT INTO markers VALUES ('orig');");
        } finally {
          original.close();
        }
        NodeFS.linkSync(dbPath, originalHardLink);
        const resolvedDbPath = yield* fs.realPath(dbPath);
        const swapped = new NodeSqlite.DatabaseSync(replacementDb);
        try {
          swapped.exec("CREATE TABLE markers (value TEXT); INSERT INTO markers VALUES ('swap');");
        } finally {
          swapped.close();
        }

        // A-B-A swap: replace dbPath right before sqlite3 opens it, and arm an immediate restore
        // of the original inode on the next lstat(resolvedDbPath) (post-backup verifySqliteSource).
        // Only live open-fd verification before `.backup` can reject this swap.
        let didSwap = false;
        let reachedPostBackupCheck = false;
        const swappedFs = {
          ...fs,
          writeFileString: (filePath, data, options) =>
            !didSwap && filePath.endsWith(`${path.sep}sqlite.sb`)
              ? Effect.sync(() => {
                  didSwap = true;
                }).pipe(
                  Effect.andThen(fs.rename(replacementDb, dbPath)),
                  Effect.andThen(fs.writeFileString(filePath, data, options)),
                )
              : fs.writeFileString(filePath, data, options),
          lstat: (filePath) =>
            didSwap &&
            !reachedPostBackupCheck &&
            (filePath === dbPath || filePath === resolvedDbPath)
              ? Effect.sync(() => {
                  reachedPostBackupCheck = true;
                }).pipe(
                  Effect.andThen(fs.rename(originalHardLink, dbPath)),
                  Effect.andThen(fs.lstat(filePath)),
                )
              : fs.lstat(filePath),
        } satisfies FileSystem.FileSystem;

        const result = yield* migrateFromT3({
          source,
          target,
          dryRun: false,
          snapshotOnly: true,
          offlineSource: false,
          offlineAntigravity: false,
        }).pipe(Effect.provideService(FileSystem.FileSystem, swappedFs), Effect.result);

        assert.isTrue(didSwap, "expected swap hook to run right before sqlite3 open");
        assert.isFalse(
          reachedPostBackupCheck,
          "online backup must abort on the live fd check before reaching post-backup verification",
        );
        assert.isTrue(Result.isFailure(result), "online backup must reject mismatched live fd");
        assert.match(
          Result.isFailure(result) ? result.failure.message : "",
          /SQLite source changed after inventory/,
        );
        assert.isFalse(yield* fs.exists(target));
      }),
  );

  it.effect.skipIf(HostProcess.Platform.defaultValue() !== "darwin")(
    "snapshots a live WAL database under a non-ASCII (Chinese) path",
    () =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem;
        const path = yield* Path.Path;
        const temporary = yield* fs.makeTempDirectoryScoped({ prefix: "squad-takeover-项目-" });
        const source = path.join(temporary, "中文源目录");
        const sourceData = path.join(source, "userdata");
        const target = path.join(temporary, "中文目标");
        yield* fs.makeDirectory(sourceData, { recursive: true });
        const dbPath = path.join(sourceData, "statev2.sqlite");
        const database = new NodeSqlite.DatabaseSync(dbPath);
        try {
          database.exec("PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0;");
          database.exec("CREATE TABLE notes (value TEXT); INSERT INTO notes VALUES ('中文内容');");
          yield* migrateFromT3({
            source,
            target,
            dryRun: false,
            snapshotOnly: true,
            offlineSource: false,
            offlineAntigravity: false,
          });
        } finally {
          database.close();
        }
        const migrated = new NodeSqlite.DatabaseSync(
          path.join(target, "userdata", "statev2.sqlite"),
          { readOnly: true },
        );
        try {
          assert.deepEqual(migrated.prepare("SELECT value FROM notes").all(), [
            { value: "中文内容" },
          ]);
        } finally {
          migrated.close();
        }
      }),
  );
});
