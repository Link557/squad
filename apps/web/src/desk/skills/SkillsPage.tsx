/* oxlint-disable t3code/no-untranslated-copy -- Squad Chinese Skills & Plugins page */
import { useState } from "react";
import { useAtomValue } from "@effect/atom-react";
import { useNavigate } from "@tanstack/react-router";
import { scopeProjectRef } from "@t3tools/client-runtime/environment";
import { resolveProviderSkillsForCwd } from "@t3tools/client-runtime/providerSkills";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import type {
  DeskSkillsLocationsResult,
  EnvironmentId,
  ProviderInstanceId,
  ServerProvider,
  ServerProviderSkill,
} from "@t3tools/contracts";
import { createModelSelection } from "@t3tools/shared/model";
import { AsyncResult, Atom } from "effect/reactivity";
import { PlusIcon, RefreshCwIcon, SearchIcon } from "lucide-react";

import { useProviderWorkspaceSnapshotRefresh } from "../../components/chat/useProviderWorkspaceSnapshotRefresh";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Separator } from "../../components/ui/separator";
import { SidebarInset } from "../../components/ui/sidebar";
import { toastManager } from "../../components/ui/toast";
import { Toggle, ToggleGroup } from "../../components/ui/toggle-group";
import { WorkspaceBreadcrumb, WorkspaceBreadcrumbItem } from "../../components/WorkspaceBreadcrumb";
import { WorkspacePageContainer } from "../../components/WorkspacePageContainer";
import { WorkspacePageHeader } from "../../components/WorkspacePageHeader";
import { useComposerDraftStore } from "../../composerDraftStore";
import { isElectron } from "../../env";
import { useFileContextMenu } from "../../fileContextMenu";
import { useNewThreadHandler } from "../../hooks/useHandleNewThread";
import { useScratchProject } from "../../hooks/useScratchProject";
import { getDefaultProviderInstanceModel } from "../../providerInstances";
import { usePrimaryEnvironmentId } from "../../state/environments";
import { useEnvironmentQuery } from "../../state/query";
import { EMPTY_SERVER_PROVIDERS, serverEnvironment } from "../../state/server";
import { useAtomCommand } from "../../state/use-atom-command";
import { CreateSkillDialog } from "./CreateSkillDialog";
import { PluginsSection } from "./PluginsSection";
import { SkillCard } from "./SkillCard";
import { SkillDetailDialog } from "./SkillDetailDialog";
import {
  buildSkillComposerPrompt,
  countVisibleDeskSkills,
  filterDeskSkills,
  providersWithDeskSkills,
  type DeskSkillCategory,
} from "./skills.logic";
import { SkillsAgentBar } from "./SkillsAgentBar";
import { deskSkillsEnvironment } from "./skillsState";

const emptyProvidersAtom = Atom.make(EMPTY_SERVER_PROVIDERS);

const agentLocationsBatchAtom = Atom.family((key: string) =>
  Atom.make((get): ReadonlyArray<AsyncResult.AsyncResult<DeskSkillsLocationsResult, unknown>> => {
    if (!key) return [];
    const parsed = JSON.parse(key) as {
      readonly environmentId: EnvironmentId;
      readonly instanceIds: ReadonlyArray<ProviderInstanceId>;
    };
    return parsed.instanceIds.map((instanceId) =>
      get(
        deskSkillsEnvironment.locations({
          environmentId: parsed.environmentId,
          input: {
            instanceId,
          },
        }),
      ),
    );
  }).pipe(Atom.withLabel("desk-skills-locations-batch")),
);

function providerDisplayName(provider: ServerProvider): string {
  const custom = provider.displayName?.trim();
  if (custom) return custom;
  switch (provider.driver) {
    case "claudeAgent":
      return "Claude";
    case "codex":
      return "Codex";
    case "antigravity":
      return "Antigravity";
    default:
      return provider.driver;
  }
}

export function SkillsPage(props: {
  readonly search: {
    readonly agent?: string;
  };
}) {
  const navigate = useNavigate();
  const primaryEnvironmentId = usePrimaryEnvironmentId();
  const { openScratchProject } = useScratchProject();
  const handleNewThread = useNewThreadHandler();

  const environmentId = primaryEnvironmentId;

  const providers =
    useAtomValue(
      environmentId ? serverEnvironment.providersValueAtom(environmentId) : emptyProvidersAtom,
    ) ?? EMPTY_SERVER_PROVIDERS;
  const availableProviders = providers.filter((provider) => provider.enabled && provider.installed);
  const batchKey =
    environmentId && availableProviders.length > 0
      ? JSON.stringify({
          environmentId,
          instanceIds: availableProviders.map((provider) => provider.instanceId),
        })
      : "";
  const locationResults = useAtomValue(agentLocationsBatchAtom(batchKey));
  const locationsByInstanceId = new Map<ProviderInstanceId, DeskSkillsLocationsResult>();
  availableProviders.forEach((provider, index) => {
    const result = locationResults[index];
    if (!result) return;
    const locations = AsyncResult.getOrElse(result, () => null);
    if (locations) locationsByInstanceId.set(provider.instanceId, locations);
  });
  const supportedProviders = providersWithDeskSkills(availableProviders, locationsByInstanceId);
  const locationsPending = locationResults.some(
    (result) => AsyncResult.isInitial(result) || AsyncResult.isWaiting(result),
  );
  const locationsFailed = locationResults.some(AsyncResult.isFailure);

  const selectedProvider =
    (props.search.agent
      ? supportedProviders.find((provider) => provider.instanceId === props.search.agent)
      : undefined) ??
    supportedProviders[0] ??
    null;

  const selectedInstanceId = selectedProvider?.instanceId ?? null;

  const [category, setCategory] = useState<DeskSkillCategory>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewingSkill, setViewingSkill] = useState<ServerProviderSkill | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const effectiveCategory: DeskSkillCategory = category === "project" ? "all" : category;

  const workspaceRefresh = useProviderWorkspaceSnapshotRefresh({
    environmentId,
    gitCwd: null,
    instanceId: selectedInstanceId ?? undefined,
  });

  const refreshProviders = useAtomCommand(serverEnvironment.refreshProviders, {
    label: "refresh skills catalog",
    reportFailure: false,
  });

  const selectedLocationsQuery = useEnvironmentQuery(
    environmentId && selectedInstanceId
      ? deskSkillsEnvironment.locations({
          environmentId,
          input: {
            instanceId: selectedInstanceId,
          },
        })
      : null,
  );
  const selectedLocations =
    selectedLocationsQuery.data ??
    (selectedInstanceId ? (locationsByInstanceId.get(selectedInstanceId) ?? null) : null);

  const pluginsQuery = useEnvironmentQuery(
    environmentId && selectedInstanceId && selectedLocations?.plugins
      ? deskSkillsEnvironment.listPlugins({
          environmentId,
          input: {
            instanceId: selectedInstanceId,
          },
        })
      : null,
  );

  const fileContextMenu = useFileContextMenu(environmentId);
  const canRevealInFinder = fileContextMenu.capabilities.revealLabel !== undefined;

  const agentTabs = supportedProviders.map((provider) => {
    const skills = resolveProviderSkillsForCwd(provider, undefined);
    return {
      provider,
      displayName: providerDisplayName(provider),
      skillCount: countVisibleDeskSkills(skills, true),
    };
  });

  const activeSkills = selectedProvider
    ? resolveProviderSkillsForCwd(selectedProvider, undefined)
    : [];
  const filteredSkills = filterDeskSkills({
    skills: activeSkills,
    globalOnly: true,
    category: effectiveCategory,
    query: searchQuery,
  });

  const createAgentOptions = supportedProviders.map((provider) => ({
    instanceId: provider.instanceId,
    displayName: providerDisplayName(provider),
    locations: locationsByInstanceId.get(provider.instanceId) ?? null,
  }));

  const selectAgent = (instanceId: ProviderInstanceId) => {
    void navigate({
      to: "/skills",
      search: {
        agent: instanceId,
      },
      replace: true,
    });
  };

  const refreshInstances = async (instanceIds: ReadonlyArray<ProviderInstanceId>) => {
    if (!environmentId || instanceIds.length === 0) return;
    setRefreshing(true);
    for (const instanceId of instanceIds) {
      const result = await refreshProviders({
        environmentId,
        input: {
          instanceId,
          fresh: true,
        },
      });
      if (result._tag === "Failure" && !isAtomCommandInterrupted(result)) {
        toastManager.add({
          type: "error",
          title: "刷新技能失败",
          description: String(squashAtomCommandFailure(result)),
        });
      }
    }
    workspaceRefresh.refresh();
    selectedLocationsQuery.refresh();
    pluginsQuery.refresh();
    setRefreshing(false);
  };

  const handleRevealPath = (targetPath: string, isDirectory: boolean) => {
    void fileContextMenu.activate("reveal-in-folder", {
      environmentId: environmentId ?? null,
      filePath: targetPath,
      workspaceRoot: undefined,
      isDirectory,
    });
  };

  const handleUseSkill = async (skill: ServerProviderSkill) => {
    if (!selectedProvider || !environmentId) return;
    const scratchProject = await openScratchProject(environmentId);
    if (!scratchProject) return;
    const projectRef = scopeProjectRef(scratchProject.environmentId, scratchProject.id);

    const opened = await handleNewThread(projectRef, {
      prompt: buildSkillComposerPrompt(skill.name),
    }).catch(() => null);
    if (!opened) return;

    const defaultModel = getDefaultProviderInstanceModel(providers, selectedProvider.instanceId);
    if (defaultModel) {
      useComposerDraftStore
        .getState()
        .setModelSelection(
          opened.draftId,
          createModelSelection(selectedProvider.instanceId, defaultModel),
          { explicit: true, replaceOptions: true },
        );
    }
  };

  const handleSkillCreated = async (created: { readonly instanceId: ProviderInstanceId }) => {
    selectAgent(created.instanceId);
    await refreshInstances([created.instanceId]);
  };

  return (
    <SidebarInset className="h-dvh min-h-0 overflow-hidden overscroll-y-none">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <WorkspacePageHeader electron={isElectron} className="border-b bg-background">
          <WorkspaceBreadcrumb ariaLabel="技能与插件导航">
            <WorkspaceBreadcrumbItem current>
              <h1 className="truncate">技能与插件</h1>
            </WorkspaceBreadcrumbItem>
          </WorkspaceBreadcrumb>
          <div className="min-w-0 flex-1" />
          <div
            className="flex items-center gap-2 [-webkit-app-region:no-drag]"
            data-workspace-titlebar-controls
          >
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              disabled={!selectedInstanceId || refreshing}
              aria-label="刷新技能与插件"
              onClick={() => {
                if (selectedInstanceId) {
                  void refreshInstances([selectedInstanceId]);
                }
              }}
            >
              <RefreshCwIcon className={refreshing ? "animate-spin" : undefined} />
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!environmentId || createAgentOptions.length === 0}
              onClick={() => setCreateOpen(true)}
            >
              <PlusIcon />
              <span>新建技能</span>
            </Button>
          </div>
        </WorkspacePageHeader>

        <div className="topbar-scroll-fade scrollbar-gutter-both min-h-0 flex-1 overflow-y-auto">
          <WorkspacePageContainer width="wide" className="gap-5 pb-12">
            {supportedProviders.length === 0 ? (
              <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
                {locationsPending
                  ? "正在检查当前环境中的 Agent 是否支持技能。"
                  : locationsFailed
                    ? "暂时无法读取当前环境的技能支持情况。"
                    : "当前环境没有已安装、已启用且支持技能的 Agent。"}
              </div>
            ) : (
              <>
                <SkillsAgentBar
                  agents={agentTabs}
                  selectedInstanceId={selectedInstanceId}
                  onSelectAgent={selectAgent}
                  locations={selectedLocations}
                  locationsPending={selectedLocationsQuery.isPending}
                  canRevealInFinder={canRevealInFinder}
                  onRevealDirectory={(directory) => handleRevealPath(directory, true)}
                />

                <section className="space-y-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <h2 className="text-base font-medium text-foreground">
                      技能（{filteredSkills.length}）
                    </h2>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex min-w-52 flex-1 items-center gap-2 sm:flex-initial">
                        <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
                        <Input
                          value={searchQuery}
                          onChange={(event) => setSearchQuery(event.currentTarget.value)}
                          placeholder="搜索技能名称或描述"
                          aria-label="搜索技能"
                        />
                      </div>

                      <ToggleGroup
                        variant="segmented"
                        value={[effectiveCategory]}
                        onValueChange={(values) => {
                          const next = values[0];
                          if (next) setCategory(next as DeskSkillCategory);
                        }}
                        aria-label="按来源筛选技能"
                      >
                        <Toggle value="all">全部</Toggle>
                        <Toggle value="global">全局</Toggle>
                        <Toggle value="plugin">插件</Toggle>
                        <Toggle value="system">系统</Toggle>
                      </ToggleGroup>
                    </div>
                  </div>

                  {workspaceRefresh.scanning && filteredSkills.length === 0 ? (
                    <p className="text-sm text-muted-foreground" role="status">
                      正在扫描技能…
                    </p>
                  ) : selectedLocationsQuery.error ? (
                    <p className="text-sm text-destructive" role="alert">
                      读取技能失败：{selectedLocationsQuery.error}。确认 Agent
                      已安装并登录后点刷新。
                    </p>
                  ) : filteredSkills.length === 0 ? (
                    <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
                      {searchQuery.trim().length > 0 || effectiveCategory !== "all"
                        ? "没有匹配的技能，试试清空搜索词或切换来源筛选。"
                        : "这个 Agent 还没有技能。点右上角“新建技能”创建第一个。"}
                    </div>
                  ) : (
                    <div className="divide-y divide-border overflow-hidden rounded-lg border bg-card">
                      {filteredSkills.map((skill) => (
                        <SkillCard
                          key={`${skill.name}:${skill.path}`}
                          skill={skill}
                          canRevealInFinder={canRevealInFinder}
                          onUse={(targetSkill) => void handleUseSkill(targetSkill)}
                          onViewDetail={setViewingSkill}
                          onRevealInFinder={(targetSkill) =>
                            handleRevealPath(targetSkill.path, false)
                          }
                        />
                      ))}
                    </div>
                  )}
                </section>

                {selectedLocations &&
                selectedLocations.plugins !== null &&
                environmentId &&
                selectedInstanceId ? (
                  <>
                    <Separator />
                    <PluginsSection
                      environmentId={environmentId}
                      instanceId={selectedInstanceId}
                      pluginKind={selectedLocations.plugins}
                      plugins={pluginsQuery.data?.plugins ?? []}
                      isPending={pluginsQuery.isPending}
                      error={pluginsQuery.error}
                      canRevealInFinder={canRevealInFinder}
                      onRevealPath={(targetPath) => handleRevealPath(targetPath, true)}
                      onToggled={async () => {
                        await refreshInstances([selectedInstanceId]);
                      }}
                    />
                  </>
                ) : null}
              </>
            )}
          </WorkspacePageContainer>
        </div>

        {viewingSkill && environmentId && selectedInstanceId ? (
          <SkillDetailDialog
            environmentId={environmentId}
            instanceId={selectedInstanceId}
            cwd={undefined}
            skill={viewingSkill}
            canRevealInFinder={canRevealInFinder}
            onRevealInFinder={(targetSkill) => handleRevealPath(targetSkill.path, false)}
            onClose={() => setViewingSkill(null)}
          />
        ) : null}

        {createOpen && environmentId && selectedInstanceId && createAgentOptions.length > 0 ? (
          <CreateSkillDialog
            environmentId={environmentId}
            agents={createAgentOptions}
            initialInstanceId={selectedInstanceId}
            onCreated={handleSkillCreated}
            onClose={() => setCreateOpen(false)}
          />
        ) : null}
      </div>
    </SidebarInset>
  );
}
