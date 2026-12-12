import { useAtomValue } from "@effect/atom-react";
import { AsyncResult } from "effect/reactivity";

import { environmentAtomList, environmentIdsKey } from "../state/environmentAtomList";
import { useEnvironments } from "../state/environments";
import { serverEnvironment } from "../state/server";

const enabledScheduledTasksAtom = environmentAtomList(
  "desk-enabled-scheduled-tasks",
  (environmentId) => serverEnvironment.scheduledTasksLive({ environmentId, input: {} }),
);

export function useEnabledScheduledTaskCount(): number {
  const { environments } = useEnvironments();
  const connectedIds = environments
    .filter(
      (environment) =>
        environment.connection.phase === "connected" && environment.serverConfig !== null,
    )
    .map((environment) => environment.environmentId);
  const queries = useAtomValue(enabledScheduledTasksAtom(environmentIdsKey(connectedIds)));

  let count = 0;
  for (const query of queries) {
    if (!AsyncResult.isSuccess(query)) continue;
    for (const task of query.value.tasks) {
      if (task.enabled && task.blockedByPolicy === undefined) {
        count += 1;
      }
    }
  }
  return count;
}
