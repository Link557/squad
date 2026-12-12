import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import { ProviderInstanceId } from "@t3tools/contracts";
import { noCompatibilityPolicy } from "@t3tools/provider-core/server/compatibility";
import { writeFakeCli } from "@t3tools/provider-testing/fakeCli";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import { DeepSeekSettings } from "../settings.ts";
import { listDeepSeekSessions, makeDeepSeekRuntime, probeDeepSeekModels } from "./acpSupport.ts";
import { applyDeepSeekModel } from "./adapter.ts";
import { DEEPSEEK_DEFAULT_MODEL, makeDeepSeekCatalog } from "./catalog.ts";
import { readDeepSeekCredentials } from "./credentials.ts";
import { deepSeekVersion } from "./status.ts";

const layer = Layer.mergeAll(NodeServices.layer, NodeCrypto.layer);
const settings = Schema.decodeUnknownSync(DeepSeekSettings);
const OFFICIAL = '["deepseek-official","deepseek-v4-flash"]';
const ACCOUNT = '["deepseek-account","deepseek-v4-flash"]';
const CLIENT = { name: "squad-deepseek-test", version: "0.0.0" };

const cliSource = `
import { appendFileSync, readFileSync } from "node:fs";
import { createInterface } from "node:readline";
const args = process.argv.slice(2);
if (args[0] === "--version") {
  console.log("0.2.2-rc.5");
  process.exit();
}
if (args[0] !== "--profile" || args[1] !== "acp") process.exit(10);
const patchPath = args.at(3);
const patch = patchPath ? JSON.parse(readFileSync(patchPath, "utf8")) : [];
const account = ${JSON.stringify(ACCOUNT)};
const official = ${JSON.stringify(OFFICIAL)};
const write = (message) => console.log(JSON.stringify({ jsonrpc: "2.0", ...message }));
const trace = (value) => appendFileSync(process.env.TEST_TRACE_FILE, value + "\\n");
trace("pid:" + process.pid);
trace("accountPatch:" + patch.some((entry) => entry.id === "acp" &&
  entry.config.provider === "deepseek-account" && entry.config.model === "deepseek-v4-flash"));
trace("probePatch:" + (patch.some((entry) => entry.id === "session-persistence-jsonl") &&
  patch.some((entry) => entry.id === "session-projection-cache" && entry.disabled)));
let selected = patch.some((entry) => entry.id === "acp") ? account : official;
let effort = selected === account ? "low" : "high";
const config = () => [
  {id:"model", name:"Model", category:"model", type:"select", currentValue:selected, options:[
    {group:"deepseek-official",name:"Developer API",options:[{value:official,name:"Flash"}]},
    {group:"deepseek-account",name:"Account",options:[{value:account,name:"Flash"}]},
    {group:"custom",name:"Gateway",options:[{value:"custom",name:"Custom"}]},
  ]},
  {id:"reasoning_effort",name:"Reasoning",category:"thought_level",type:"select",currentValue:effort,
   options:(selected === account ? ["low","max"] : ["high"]).map((value)=>({value,name:value}))},
];
const updates = (sessionId, update) => write({method:"session/update",params:{sessionId,update}});
let pendingPrompt;
for await (const line of createInterface({input:process.stdin})) {
  const {id,method,params,result} = JSON.parse(line);
  if (method) trace(method);
  const send = (result) => write({id,result});
  if (method === "initialize") send({protocolVersion:1,authMethods:[],agentCapabilities:{
    sessionCapabilities:{close:{}, list:{}, resume:{}}, mcpCapabilities:{http:true}
  }});
  else if (method === "session/new") {
    trace("newMcp:" + params.mcpServers.length);
    send({sessionId:"new-session",configOptions:config()});
  } else if (method === "session/resume") {
    if (params.sessionId !== "stored-session" || params.cwd !== process.env.TEST_CWD) process.exit(11);
    trace("resumeMcp:" + params.mcpServers[0]?.type);
    send({configOptions:config()});
  } else if (method === "session/list") {
    send({sessions:[{sessionId:"stored-session",cwd:params.cwd,title:"Earlier session"}],nextCursor:"page-2"});
  } else if (method === "session/set_config_option") {
    trace(params.configId + ":" + params.value);
    if (params.configId === "model") {
      selected = params.value;
      effort = selected === account ? "low" : "high";
    } else {
      if (selected !== account || params.value !== "max") process.exit(12);
      effort = params.value;
    }
    send({configOptions:config()});
  } else if (method === "session/prompt") {
    pendingPrompt = id;
    const {sessionId} = params;
    updates(sessionId, {sessionUpdate:"agent_thought_chunk",content:{type:"text",text:"thinking"}});
    updates(sessionId, {sessionUpdate:"tool_call",toolCallId:"tool-1",title:"Read",kind:"read",status:"pending"});
    write({id:"approval",method:"session/request_permission",params:{
      sessionId,toolCall:{toolCallId:"tool-1"},
      options:[{optionId:"allow-once",name:"Allow once",kind:"allow_once"}],
    }});
  } else if (id === "approval") {
    if (result?.outcome.optionId !== "allow-once") process.exit(13);
    trace("approved");
    updates("stored-session", {sessionUpdate:"tool_call_update",toolCallId:"tool-1",status:"completed"});
    updates("stored-session", {sessionUpdate:"agent_message_chunk",content:{type:"text",text:"done"}});
    write({id:pendingPrompt,result:{stopReason:"end_turn"}});
  } else if (method === "session/close") send({});
  else if (id !== undefined) write({id,error:{code:-32601,message:"Unexpected method"}});
}
`;

describe("DeepSeek ACP", () => {
  it.live(
    "probes grouped models, lists and resumes a stored session, and closes the ACP processes",
    () =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem;
        const path = yield* Path.Path;
        const home = yield* fs.makeTempDirectoryScoped();
        const trace = path.join(home, "trace");
        const binaryPath = writeFakeCli({
          directory: home,
          name: "dsh",
          source: cliSource,
          env: { TEST_TRACE_FILE: trace, TEST_CWD: home },
        });
        const context = {
          settings: settings({ binaryPath }),
          environment: {
            ...(yield* HostProcess.Environment),
            DSH_HOME: home,
            DEEPSEEK_API_KEY: "",
          },
          home,
          hostCwd: home,
          compatibility: noCompatibilityPolicy,
        };
        yield* fs.writeFileString(
          path.join(home, ".credentials.yaml"),
          [
            "version: 1",
            "records:",
            "  deepseek-account-platform/default:",
            "    kind: grant",
            "    payload: {}",
          ].join("\n"),
        );
        const catalog = yield* makeDeepSeekCatalog();
        const levels = (slug: string) =>
          catalog.get.pipe(
            Effect.map((models) => {
              const descriptor = models
                .find((model) => model.slug === slug || model.aliases?.includes(slug))
                ?.capabilities?.optionDescriptors?.find(
                  (option) => option.id === "reasoning_effort",
                );
              return descriptor?.type === "select" ? descriptor.options.map(({ id }) => id) : [];
            }),
          );

        const builtIn = ["off", "low", "high", "max"];
        assert.deepEqual(yield* levels(DEEPSEEK_DEFAULT_MODEL), builtIn);
        yield* probeDeepSeekModels(context, catalog.update);
        assert.deepEqual(
          (yield* catalog.get).map((model) => model.slug),
          [OFFICIAL, ACCOUNT, "custom"],
        );
        assert.deepEqual(yield* levels(OFFICIAL), builtIn);
        assert.deepEqual(yield* levels(ACCOUNT), ["low", "max"]);
        assert.deepEqual(yield* levels(DEEPSEEK_DEFAULT_MODEL), ["low", "max"]);
        assert.deepEqual(yield* levels("custom"), []);

        const listed = yield* listDeepSeekSessions(context, { cwd: home });
        assert.equal(listed.sessions[0]?.sessionId, "stored-session");
        assert.equal(listed.sessions[0]?.cwd, home);
        assert.equal(listed.nextCursor, "page-2");
        assert.isTrue(listed.canResume);
        assert.isFalse(listed.canLoad);
        assert.isFalse(listed.canDelete);

        yield* Effect.scoped(
          Effect.gen(function* () {
            // Adding a developer key leaves the ACP profile's default route in place.
            const runtime = yield* makeDeepSeekRuntime(
              {
                ...context,
                environment: { ...context.environment, DEEPSEEK_API_KEY: "test-developer-key" },
              },
              {
                cwd: home,
                resumeSessionId: "stored-session",
                clientInfo: CLIENT,
                httpMcpServers: [
                  { type: "http", name: "test", url: "http://127.0.0.1:1/example", headers: [] },
                ],
              },
            );
            const started = yield* runtime.start();
            assert.equal(started.sessionId, "stored-session");
            const apply = applyDeepSeekModel(catalog.update);
            const select = {
              instanceId: ProviderInstanceId.make("deepseek"),
              model: ACCOUNT,
              options: [{ id: "reasoning_effort", value: "max" }],
            };
            assert.equal(
              yield* apply({ runtime, startResult: started, modelSelection: select }),
              ACCOUNT,
            );
            yield* apply({
              runtime,
              startResult: started,
              modelSelection: {
                ...select,
                options: [{ id: "reasoning_effort", value: "unsupported" }],
              },
            });
            assert.deepEqual(yield* levels(OFFICIAL), ["high"]);
            assert.deepEqual(yield* levels(DEEPSEEK_DEFAULT_MODEL), ["low", "max"]);
            yield* runtime.handleRequestPermission(() =>
              Effect.succeed({
                outcome: { outcome: "selected", optionId: "allow-once" },
              }),
            );
            const prompted = yield* runtime.prompt({
              prompt: [{ type: "text", text: "test fixture" }],
            });
            assert.equal(prompted.stopReason, "end_turn");
            const events = yield* runtime.getEvents().pipe(
              Stream.filter(
                (event) =>
                  event._tag === "ThoughtDelta" ||
                  event._tag === "ToolCallUpdated" ||
                  event._tag === "ContentDelta",
              ),
              Stream.take(4),
              Stream.runCollect,
              Effect.timeout("3 seconds"),
            );
            assert.deepEqual(
              events.map((event) => event._tag),
              ["ThoughtDelta", "ToolCallUpdated", "ToolCallUpdated", "ContentDelta"],
            );
            yield* runtime.closeSession();
          }),
        );

        const methods = (yield* fs.readFileString(trace)).trim().split("\n");
        assert.deepEqual(
          methods.filter((line) => !line.startsWith("pid:")),
          [
            "accountPatch:true",
            "probePatch:true",
            "initialize",
            "session/new",
            "newMcp:0",
            "session/close",
            "accountPatch:true",
            "probePatch:false",
            "initialize",
            "session/list",
            "accountPatch:false",
            "probePatch:false",
            "initialize",
            "session/resume",
            "resumeMcp:http",
            "session/set_config_option",
            `model:${ACCOUNT}`,
            "session/set_config_option",
            "reasoning_effort:max",
            "session/prompt",
            "approved",
            "session/close",
          ],
        );
        for (const pid of methods.filter((line) => line.startsWith("pid:"))) {
          assert.throws(() => process.kill(Number(pid.slice(4)), 0), /ESRCH/);
        }
      }).pipe(Effect.provide(layer)),
  );

  it.live("uses DSH's file key first and distinguishes missing from undetectable versions", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const home = yield* fs.makeTempDirectoryScoped();
      const environment = { ...(yield* HostProcess.Environment), DEEPSEEK_API_KEY: "test-env-key" };
      const credentialsPath = path.join(home, ".credentials.yaml");
      yield* fs.writeFileString(credentialsPath, "refs:\n  DEEPSEEK_API_KEY: test-file-key\n");
      const credentials = yield* readDeepSeekCredentials(
        { ...environment, DSH_HOME: home },
        home,
        home,
      );
      assert.equal(credentials.apiKey && Redacted.value(credentials.apiKey), "test-file-key");
      yield* fs.remove(credentialsPath);
      const fallback = yield* readDeepSeekCredentials(
        { ...environment, DSH_HOME: home },
        home,
        home,
      );
      assert.equal(fallback.apiKey && Redacted.value(fallback.apiKey), "test-env-key");
      assert.deepEqual(
        yield* deepSeekVersion(settings({ binaryPath: path.join(home, "missing") }), environment),
        {
          installed: false,
          version: null,
        },
      );
      const binaryPath = writeFakeCli({
        directory: home,
        name: "dsh",
        source: 'console.log("not a version");',
      });
      assert.deepEqual(yield* deepSeekVersion(settings({ binaryPath }), environment), {
        installed: true,
        version: null,
      });
    }).pipe(Effect.provide(layer)),
  );
});
