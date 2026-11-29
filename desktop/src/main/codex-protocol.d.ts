// Generated from codex-cli 0.171.0 by scripts/codex-protocol.sh.
declare module "graphait-codex/ClientInfo" {
    export type ClientInfo = {
        name: string;
        title: string | null;
        version: string;
    };
}
declare module "graphait-codex/serde_json/JsonValue" {
    export type JsonValue = number | string | boolean | Array<JsonValue> | {
        [key in string]?: JsonValue;
    } | null;
}
declare module "graphait-codex/InitializeCapabilities" {
    import type { JsonValue } from "graphait-codex/serde_json/JsonValue";
    export type InitializeCapabilities = {
        requiredHumanApproval?: boolean;
        explicitGatewayOauth?: boolean;
        experimentalApi: boolean;
        requestAttestation: boolean;
        mcpServerOpenaiFormElicitation?: boolean;
        optOutNotificationMethods?: Array<string> | null;
        extensions?: {
            [key in string]?: JsonValue;
        } | null;
    };
}
declare module "graphait-codex/InitializeParams" {
    import type { ClientInfo } from "graphait-codex/ClientInfo";
    import type { InitializeCapabilities } from "graphait-codex/InitializeCapabilities";
    export type InitializeParams = {
        clientInfo: ClientInfo;
        capabilities: InitializeCapabilities | null;
    };
}
declare module "graphait-codex/AbsolutePathBuf" {
    export type AbsolutePathBuf = string;
}
declare module "graphait-codex/InitializeResponse" {
    import type { AbsolutePathBuf } from "graphait-codex/AbsolutePathBuf";
    export type InitializeResponse = {
        userAgent: string;
        codexHome: AbsolutePathBuf;
        platformFamily: string;
        platformOs: string;
    };
}
declare module "graphait-codex/Personality" {
    export type Personality = "none" | "friendly" | "pragmatic";
}
declare module "graphait-codex/v2/ApprovalsReviewer" {
    export type ApprovalsReviewer = "user" | "auto_review" | "guardian_subagent";
}
declare module "graphait-codex/v2/AskForApproval" {
    export type AskForApproval = "untrusted" | "on-request" | {
        "granular": {
            sandbox_approval: boolean;
            rules: boolean;
            skill_approval: boolean;
            request_permissions: boolean;
            mcp_elicitations: boolean;
        };
    } | "never";
}
declare module "graphait-codex/v2/SandboxMode" {
    export type SandboxMode = "read-only" | "workspace-write" | "danger-full-access";
}
declare module "graphait-codex/v2/ThreadSource" {
    export type ThreadSource = string;
}
declare module "graphait-codex/v2/ThreadStartSource" {
    export type ThreadStartSource = "startup" | "clear";
}
declare module "graphait-codex/v2/ThreadStartParams" {
    import type { Personality } from "graphait-codex/Personality";
    import type { JsonValue } from "graphait-codex/serde_json/JsonValue";
    import type { ApprovalsReviewer } from "graphait-codex/v2/ApprovalsReviewer";
    import type { AskForApproval } from "graphait-codex/v2/AskForApproval";
    import type { SandboxMode } from "graphait-codex/v2/SandboxMode";
    import type { ThreadSource } from "graphait-codex/v2/ThreadSource";
    import type { ThreadStartSource } from "graphait-codex/v2/ThreadStartSource";
    export type ThreadStartParams = {
        model?: string | null;
        modelProvider?: string | null;
        serviceTier?: string | null | null;
        cwd?: string | null;
        approvalPolicy?: AskForApproval | null;
        approvalsReviewer?: ApprovalsReviewer | null;
        sandbox?: SandboxMode | null;
        config?: {
            [key in string]?: JsonValue;
        } | null;
        serviceName?: string | null;
        baseInstructions?: string | null;
        developerInstructions?: string | null;
        personality?: Personality | null;
        ephemeral?: boolean | null;
        sessionStartSource?: ThreadStartSource | null;
        threadSource?: ThreadSource | null;
    };
}
declare module "graphait-codex/LegacyAppPathString" {
    export type LegacyAppPathString = string;
}
declare module "graphait-codex/ReasoningEffort" {
    export type ReasoningEffort = string;
}
declare module "graphait-codex/v2/NetworkAccess" {
    export type NetworkAccess = "restricted" | "enabled";
}
declare module "graphait-codex/v2/SandboxPolicy" {
    import type { AbsolutePathBuf } from "graphait-codex/AbsolutePathBuf";
    import type { NetworkAccess } from "graphait-codex/v2/NetworkAccess";
    export type SandboxPolicy = {
        "type": "dangerFullAccess";
    } | {
        "type": "readOnly";
        networkAccess: boolean;
    } | {
        "type": "externalSandbox";
        networkAccess: NetworkAccess;
    } | {
        "type": "workspaceWrite";
        writableRoots: Array<AbsolutePathBuf>;
        networkAccess: boolean;
        excludeTmpdirEnvVar: boolean;
        excludeSlashTmp: boolean;
    };
}
declare module "graphait-codex/v2/GitInfo" {
    export type GitInfo = {
        sha: string | null;
        branch: string | null;
        originUrl: string | null;
    };
}
declare module "graphait-codex/AgentPath" {
    export type AgentPath = string;
}
declare module "graphait-codex/ThreadId" {
    export type ThreadId = string;
}
declare module "graphait-codex/SubAgentSource" {
    import type { AgentPath } from "graphait-codex/AgentPath";
    import type { ThreadId } from "graphait-codex/ThreadId";
    export type SubAgentSource = "review" | "compact" | {
        "thread_spawn": {
            parent_thread_id: ThreadId;
            depth: number;
            agent_path: AgentPath | null;
            agent_nickname: string | null;
            agent_role: string | null;
        };
    } | "memory_consolidation" | {
        "other": string;
    };
}
declare module "graphait-codex/v2/SessionSource" {
    import type { SubAgentSource } from "graphait-codex/SubAgentSource";
    export type SessionSource = "cli" | "vscode" | "exec" | "appServer" | {
        "custom": string;
    } | {
        "subAgent": SubAgentSource;
    } | "unknown";
}
declare module "graphait-codex/v2/ThreadHistoryMode" {
    export type ThreadHistoryMode = "legacy" | "paginated";
}
declare module "graphait-codex/v2/ThreadSectionAppearance" {
    export type ThreadSectionAppearance = {
        icon: string | null;
        color: string | null;
    };
}
declare module "graphait-codex/v2/ThreadSection" {
    import type { ThreadSectionAppearance } from "graphait-codex/v2/ThreadSectionAppearance";
    export type ThreadSection = {
        id: string;
        name: string;
        appearance: ThreadSectionAppearance | null;
    };
}
declare module "graphait-codex/v2/ThreadActiveFlag" {
    export type ThreadActiveFlag = "waitingOnApproval" | "waitingOnUserInput";
}
declare module "graphait-codex/v2/ThreadStatus" {
    import type { ThreadActiveFlag } from "graphait-codex/v2/ThreadActiveFlag";
    export type ThreadStatus = {
        "type": "notLoaded";
    } | {
        "type": "idle";
    } | {
        "type": "systemError";
    } | {
        "type": "active";
        activeFlags: Array<ThreadActiveFlag>;
    };
}
declare module "graphait-codex/ImageDetail" {
    export type ImageDetail = "auto" | "low" | "high" | "original";
}
declare module "graphait-codex/FunctionCallOutputContentItem" {
    import type { ImageDetail } from "graphait-codex/ImageDetail";
    export type FunctionCallOutputContentItem = {
        "type": "input_text";
        text: string;
    } | {
        "type": "input_image";
        detail?: ImageDetail;
    } & ({
        image_url: string;
    } | {
        file_id: string;
    }) | {
        "type": "input_audio";
    } & ({
        audio_url: string;
    } | {
        file_id: string;
    }) | {
        "type": "encrypted_content";
        encrypted_content: string;
    };
}
declare module "graphait-codex/FunctionCallOutputBody" {
    import type { FunctionCallOutputContentItem } from "graphait-codex/FunctionCallOutputContentItem";
    export type FunctionCallOutputBody = string | Array<FunctionCallOutputContentItem>;
}
declare module "graphait-codex/ImageGenerationFailure" {
    export type ImageGenerationFailure = {
        "type": "usageLimitExceeded";
        limitId: string;
        resetsAt: number | null;
    };
}
declare module "graphait-codex/ImageGenerationInputImage" {
    import type { AbsolutePathBuf } from "graphait-codex/AbsolutePathBuf";
    export type ImageGenerationInputImage = {
        path: AbsolutePathBuf;
        sha256: string;
    };
}
declare module "graphait-codex/ImageGenerationItem" {
    import type { AbsolutePathBuf } from "graphait-codex/AbsolutePathBuf";
    import type { ImageGenerationFailure } from "graphait-codex/ImageGenerationFailure";
    import type { ImageGenerationInputImage } from "graphait-codex/ImageGenerationInputImage";
    export type ImageGenerationItem = {
        id: string;
        status: string;
        revisedPrompt: string | null;
        transparentBackground?: boolean;
        failure: ImageGenerationFailure | null;
        savedPath?: AbsolutePathBuf;
        inputImages?: Array<ImageGenerationInputImage>;
        generationId: string | null;
    } & ({
        fileId: string;
    } | {
        result: string;
    });
}
declare module "graphait-codex/MessagePhase" {
    export type MessagePhase = "commentary" | "partial_answer" | "final_answer";
}
declare module "graphait-codex/SleepItem" {
    export type SleepItem = {
        id: string;
        durationMs: number;
    };
}
declare module "graphait-codex/v2/WebSearchAction" {
    export type WebSearchAction = {
        "type": "search";
        query: string | null;
        queries: Array<string> | null;
    } | {
        "type": "openPage";
        url: string | null;
    } | {
        "type": "findInPage";
        url: string | null;
        pattern: string | null;
    } | {
        "type": "other";
    };
}
declare module "graphait-codex/WebSearchItem" {
    import type { JsonValue } from "graphait-codex/serde_json/JsonValue";
    import type { WebSearchAction } from "graphait-codex/v2/WebSearchAction";
    export type WebSearchItem = {
        id: string;
        query: string;
        action: WebSearchAction | null;
        results: Array<JsonValue> | null;
    };
}
declare module "graphait-codex/v2/AgentMessageDelivery" {
    export type AgentMessageDelivery = "async";
}
declare module "graphait-codex/v2/HelplineSubject" {
    export type HelplineSubject = "answer" | "prompt";
}
declare module "graphait-codex/v2/AnswerAnnotation" {
    import type { HelplineSubject } from "graphait-codex/v2/HelplineSubject";
    export type AnswerAnnotation = {
        "kind": "wellbeingHelpline";
        subject: HelplineSubject;
    };
}
declare module "graphait-codex/v2/AnswerReplacement" {
    export type AnswerReplacement = {
        "kind": "wellbeingPromptHelpline";
    };
}
declare module "graphait-codex/v2/BlockReason" {
    export type BlockReason = {
        "kind": "protection";
        protectionType: string;
    } | {
        "kind": "cyber";
        trustedAccess?: boolean;
    };
}
declare module "graphait-codex/v2/TrustedContacts" {
    export type TrustedContacts = "check" | "skip";
}
declare module "graphait-codex/v2/AgentMessageDisplay" {
    import type { AnswerAnnotation } from "graphait-codex/v2/AnswerAnnotation";
    import type { AnswerReplacement } from "graphait-codex/v2/AnswerReplacement";
    import type { BlockReason } from "graphait-codex/v2/BlockReason";
    import type { TrustedContacts } from "graphait-codex/v2/TrustedContacts";
    export type AgentMessageDisplay = {
        "mode": "show";
        version: 1;
        annotation?: AnswerAnnotation;
        trustedContacts: TrustedContacts;
    } | {
        "mode": "hide";
        version: 1;
        replacement: AnswerReplacement;
    } | {
        "mode": "block";
        version: 1;
        reason: BlockReason;
    };
}
declare module "graphait-codex/v2/AgentMessageModeration" {
    import type { AgentMessageDisplay } from "graphait-codex/v2/AgentMessageDisplay";
    export type AgentMessageModeration = {
        moderated: boolean;
        display: AgentMessageDisplay | null;
    };
}
declare module "graphait-codex/v2/AsyncUserInputQuestion" {
    export type AsyncUserInputQuestion = {
        title: string;
        options: Array<string> | null;
    };
}
declare module "graphait-codex/v2/CollabAgentStatus" {
    export type CollabAgentStatus = "pendingInit" | "running" | "interrupted" | "completed" | "errored" | "shutdown" | "notFound";
}
declare module "graphait-codex/v2/CollabAgentState" {
    import type { CollabAgentStatus } from "graphait-codex/v2/CollabAgentStatus";
    export type CollabAgentState = {
        status: CollabAgentStatus;
        message: string | null;
    };
}
declare module "graphait-codex/v2/CollabAgentTool" {
    export type CollabAgentTool = "spawnAgent" | "sendInput" | "resumeAgent" | "wait" | "closeAgent" | "sendMessage" | "followupTask" | "interruptAgent" | "listAgents";
}
declare module "graphait-codex/v2/CollabAgentToolCallStatus" {
    export type CollabAgentToolCallStatus = "inProgress" | "completed" | "failed" | "interrupted";
}
declare module "graphait-codex/v2/CommandAction" {
    import type { LegacyAppPathString } from "graphait-codex/LegacyAppPathString";
    export type CommandAction = {
        "type": "read";
        command: string;
        name: string;
        path: LegacyAppPathString;
    } | {
        "type": "listFiles";
        command: string;
        path: string | null;
    } | {
        "type": "search";
        command: string;
        query: string | null;
        path: string | null;
    } | {
        "type": "unknown";
        command: string;
    };
}
declare module "graphait-codex/v2/CommandExecutionSource" {
    export type CommandExecutionSource = "agent" | "userShell" | "unifiedExecStartup" | "unifiedExecInteraction";
}
declare module "graphait-codex/v2/CommandExecutionStatus" {
    export type CommandExecutionStatus = "inProgress" | "completed" | "failed" | "declined";
}
declare module "graphait-codex/v2/DynamicToolCallOutputContentItem" {
    export type DynamicToolCallOutputContentItem = {
        "type": "inputText";
        text: string;
    } | {
        "type": "inputImage";
        imageUrl: string;
    } | {
        "type": "inputAudio";
        audioUrl: string;
    };
}
declare module "graphait-codex/v2/DynamicToolCallStatus" {
    export type DynamicToolCallStatus = "inProgress" | "completed" | "failed";
}
declare module "graphait-codex/v2/PatchChangeKind" {
    export type PatchChangeKind = {
        "type": "add";
    } | {
        "type": "delete";
    } | {
        "type": "update";
        move_path: string | null;
    };
}
declare module "graphait-codex/v2/FileUpdateChange" {
    import type { PatchChangeKind } from "graphait-codex/v2/PatchChangeKind";
    export type FileUpdateChange = {
        path: string;
        kind: PatchChangeKind;
        diff: string;
    };
}
declare module "graphait-codex/v2/HookPromptFragment" {
    export type HookPromptFragment = {
        text: string;
        hookRunId: string;
    };
}
declare module "graphait-codex/v2/McpAppDisplayMode" {
    export type McpAppDisplayMode = "inline" | "fullscreen";
}
declare module "graphait-codex/v2/McpAppUi" {
    import type { McpAppDisplayMode } from "graphait-codex/v2/McpAppDisplayMode";
    export type McpAppUi = {
        resourceUri: string;
        preferredModelDisplayMode: McpAppDisplayMode;
    };
}
declare module "graphait-codex/v2/McpToolCallAppContext" {
    export type McpToolCallAppContext = {
        connectorId: string;
        linkId: string | null;
        resourceUri: string | null;
        appName: string | null;
        actionName: string | null;
    };
}
declare module "graphait-codex/v2/McpToolCallError" {
    export type McpToolCallError = {
        message: string;
    };
}
declare module "graphait-codex/v2/McpToolCallResult" {
    import type { JsonValue } from "graphait-codex/serde_json/JsonValue";
    export type McpToolCallResult = {
        content: Array<JsonValue>;
        structuredContent: JsonValue | null;
        _meta: JsonValue | null;
    };
}
declare module "graphait-codex/v2/McpToolCallStatus" {
    export type McpToolCallStatus = "inProgress" | "completed" | "failed";
}
declare module "graphait-codex/v2/MemoryCitationEntry" {
    export type MemoryCitationEntry = {
        path: string;
        lineStart: number;
        lineEnd: number;
        note: string;
    };
}
declare module "graphait-codex/v2/MemoryCitation" {
    import type { MemoryCitationEntry } from "graphait-codex/v2/MemoryCitationEntry";
    export type MemoryCitation = {
        entries: Array<MemoryCitationEntry>;
        threadIds: Array<string>;
    };
}
declare module "graphait-codex/v2/PatchApplyStatus" {
    export type PatchApplyStatus = "inProgress" | "completed" | "failed" | "declined";
}
declare module "graphait-codex/v2/SubAgentActivityKind" {
    export type SubAgentActivityKind = "started" | "interacted" | "interrupted" | "completed";
}
declare module "graphait-codex/v2/ByteRange" {
    export type ByteRange = {
        start: number;
        end: number;
    };
}
declare module "graphait-codex/v2/TextElement" {
    import type { ByteRange } from "graphait-codex/v2/ByteRange";
    export type TextElement = {
        byteRange: ByteRange;
        placeholder: string | null;
    };
}
declare module "graphait-codex/v2/UserInput" {
    import type { ImageDetail } from "graphait-codex/ImageDetail";
    import type { TextElement } from "graphait-codex/v2/TextElement";
    export type UserInput = {
        "type": "text";
        text: string;
        text_elements: Array<TextElement>;
    } | {
        "type": "image";
        detail?: ImageDetail;
    } & ({
        url: string;
    } | {
        fileId: string;
    }) | {
        "type": "localImage";
        detail?: ImageDetail;
        path: string;
    } | {
        "type": "audio";
    } & ({
        url: string;
    } | {
        fileId: string;
    }) | {
        "type": "localAudio";
        path: string;
    } | {
        "type": "skill";
        name: string;
        path: string;
    } | {
        "type": "mention";
        name: string;
        path: string;
    };
}
declare module "graphait-codex/v2/ThreadItem" {
    import type { FunctionCallOutputBody } from "graphait-codex/FunctionCallOutputBody";
    import type { ImageGenerationItem } from "graphait-codex/ImageGenerationItem";
    import type { LegacyAppPathString } from "graphait-codex/LegacyAppPathString";
    import type { MessagePhase } from "graphait-codex/MessagePhase";
    import type { ReasoningEffort } from "graphait-codex/ReasoningEffort";
    import type { SleepItem } from "graphait-codex/SleepItem";
    import type { WebSearchItem } from "graphait-codex/WebSearchItem";
    import type { JsonValue } from "graphait-codex/serde_json/JsonValue";
    import type { AgentMessageDelivery } from "graphait-codex/v2/AgentMessageDelivery";
    import type { AgentMessageModeration } from "graphait-codex/v2/AgentMessageModeration";
    import type { AsyncUserInputQuestion } from "graphait-codex/v2/AsyncUserInputQuestion";
    import type { CollabAgentState } from "graphait-codex/v2/CollabAgentState";
    import type { CollabAgentTool } from "graphait-codex/v2/CollabAgentTool";
    import type { CollabAgentToolCallStatus } from "graphait-codex/v2/CollabAgentToolCallStatus";
    import type { CommandAction } from "graphait-codex/v2/CommandAction";
    import type { CommandExecutionSource } from "graphait-codex/v2/CommandExecutionSource";
    import type { CommandExecutionStatus } from "graphait-codex/v2/CommandExecutionStatus";
    import type { DynamicToolCallOutputContentItem } from "graphait-codex/v2/DynamicToolCallOutputContentItem";
    import type { DynamicToolCallStatus } from "graphait-codex/v2/DynamicToolCallStatus";
    import type { FileUpdateChange } from "graphait-codex/v2/FileUpdateChange";
    import type { HookPromptFragment } from "graphait-codex/v2/HookPromptFragment";
    import type { McpAppUi } from "graphait-codex/v2/McpAppUi";
    import type { McpToolCallAppContext } from "graphait-codex/v2/McpToolCallAppContext";
    import type { McpToolCallError } from "graphait-codex/v2/McpToolCallError";
    import type { McpToolCallResult } from "graphait-codex/v2/McpToolCallResult";
    import type { McpToolCallStatus } from "graphait-codex/v2/McpToolCallStatus";
    import type { MemoryCitation } from "graphait-codex/v2/MemoryCitation";
    import type { PatchApplyStatus } from "graphait-codex/v2/PatchApplyStatus";
    import type { SubAgentActivityKind } from "graphait-codex/v2/SubAgentActivityKind";
    import type { UserInput } from "graphait-codex/v2/UserInput";
    export type ThreadItem = {
        startedAtMs?: number | null;
        completedAtMs?: number | null;
    } & ({
        "type": "userMessage";
        id: string;
        clientId: string | null;
        content: Array<UserInput>;
    } | {
        "type": "hookPrompt";
        id: string;
        fragments: Array<HookPromptFragment>;
    } | {
        "type": "agentMessage";
        moderation: AgentMessageModeration | null;
        id: string;
        text: string;
        phase: MessagePhase | null;
        memoryCitation: MemoryCitation | null;
        delivery: AgentMessageDelivery | null;
        questions: Array<AsyncUserInputQuestion> | null;
    } | {
        "type": "functionCallOutput";
        id: string;
        name: string;
        namespace: string | null;
        output: FunctionCallOutputBody;
    } | {
        "type": "plan";
        id: string;
        text: string;
    } | {
        "type": "reasoning";
        id: string;
        summary: Array<string>;
        content: Array<string>;
    } | {
        "type": "commandExecution";
        id: string;
        pluginId: string | null;
        scriptPath: string | null;
        command: string;
        cwd: LegacyAppPathString;
        processId: string | null;
        source: CommandExecutionSource;
        status: CommandExecutionStatus;
        commandActions: Array<CommandAction>;
        aggregatedOutput: string | null;
        exitCode: number | null;
        durationMs: number | null;
    } | {
        "type": "fileChange";
        id: string;
        changes: Array<FileUpdateChange>;
        status: PatchApplyStatus;
    } | {
        "type": "mcpToolCall";
        id: string;
        server: string;
        environmentId: string | null;
        tool: string;
        status: McpToolCallStatus;
        arguments: JsonValue;
        appContext: McpToolCallAppContext | null;
        mcpAppResourceUri?: string;
        mcpAppUi: McpAppUi | null;
        pluginId: string | null;
        readOnlyHint: boolean | null;
        result: McpToolCallResult | null;
        error: McpToolCallError | null;
        durationMs: number | null;
    } | {
        "type": "dynamicToolCall";
        id: string;
        namespace: string | null;
        tool: string;
        arguments: JsonValue;
        status: DynamicToolCallStatus;
        contentItems: Array<DynamicToolCallOutputContentItem> | null;
        success: boolean | null;
        durationMs: number | null;
    } | {
        "type": "collabAgentToolCall";
        id: string;
        tool: CollabAgentTool;
        status: CollabAgentToolCallStatus;
        senderThreadId: string;
        receiverThreadIds: Array<string>;
        prompt: string | null;
        model: string | null;
        reasoningEffort: ReasoningEffort | null;
        agentsStates: {
            [key in string]?: CollabAgentState;
        };
    } | {
        "type": "subAgentActivity";
        model: string | null;
        reasoningEffort: ReasoningEffort | null;
        id: string;
        kind: SubAgentActivityKind;
        agentThreadId: string;
        agentPath: string;
    } | {
        "type": "webSearch";
    } & WebSearchItem | {
        "type": "imageView";
        id: string;
        path: LegacyAppPathString;
    } | {
        "type": "sleep";
    } & SleepItem | {
        "type": "imageGeneration";
    } & ImageGenerationItem | {
        "type": "enteredReviewMode";
        id: string;
        review: string;
    } | {
        "type": "exitedReviewMode";
        id: string;
        review: string;
    } | {
        "type": "contextCompaction";
        id: string;
    });
}
declare module "graphait-codex/v2/NonSteerableTurnKind" {
    export type NonSteerableTurnKind = "review" | "compact";
}
declare module "graphait-codex/v2/CodexErrorInfo" {
    import type { NonSteerableTurnKind } from "graphait-codex/v2/NonSteerableTurnKind";
    export type CodexErrorInfo = "contextWindowExceeded" | "sessionBudgetExceeded" | "usageLimitExceeded" | "rateLimitExceeded" | "flexUnavailable" | "serverOverloaded" | "modelNotFound" | "policyCapacityUnavailable" | "inferenceHookDenied" | "cyberPolicy" | "bioPolicy" | "misalignmentPolicyViolation" | "tooManyDenials" | {
        "httpConnectionFailed": {
            httpStatusCode: number | null;
        };
    } | {
        "responseStreamConnectionFailed": {
            httpStatusCode: number | null;
        };
    } | "internalServerError" | "unauthorized" | "badRequest" | "threadRollbackFailed" | "sandboxError" | {
        "responseStreamDisconnected": {
            httpStatusCode: number | null;
        };
    } | {
        "responseTooManyFailedAttempts": {
            httpStatusCode: number | null;
        };
    } | {
        "activeTurnNotSteerable": {
            turnKind: NonSteerableTurnKind;
        };
    } | "other" | string | {
        [key: string]: unknown;
    };
}
declare module "graphait-codex/v2/MisalignmentSteer" {
    export type MisalignmentSteer = {
        message: string;
    };
}
declare module "graphait-codex/v2/MisalignmentErrorDetails" {
    import type { MisalignmentSteer } from "graphait-codex/v2/MisalignmentSteer";
    export type MisalignmentErrorDetails = {
        errorType: string | null;
        detailedExplanation: string | null;
        steer: MisalignmentSteer | null;
        reviewTarget?: string | null;
    };
}
declare module "graphait-codex/v2/TurnError" {
    import type { CodexErrorInfo } from "graphait-codex/v2/CodexErrorInfo";
    import type { MisalignmentErrorDetails } from "graphait-codex/v2/MisalignmentErrorDetails";
    export type TurnError = {
        message: string;
        codexErrorInfo: CodexErrorInfo | null;
        additionalDetails: string | null;
        misalignment: MisalignmentErrorDetails | null;
    };
}
declare module "graphait-codex/v2/TurnItemsView" {
    export type TurnItemsView = "notLoaded" | "summary" | "full";
}
declare module "graphait-codex/v2/TurnStatus" {
    export type TurnStatus = "completed" | "interrupted" | "failed" | "inProgress";
}
declare module "graphait-codex/v2/Turn" {
    import type { ThreadItem } from "graphait-codex/v2/ThreadItem";
    import type { TurnError } from "graphait-codex/v2/TurnError";
    import type { TurnItemsView } from "graphait-codex/v2/TurnItemsView";
    import type { TurnStatus } from "graphait-codex/v2/TurnStatus";
    export type Turn = {
        id: string;
        rootTurnId: string | null;
        items: Array<ThreadItem>;
        itemsView: TurnItemsView;
        status: TurnStatus;
        error: TurnError | null;
        startedAt: number | null;
        completedAt: number | null;
        durationMs: number | null;
    };
}
declare module "graphait-codex/v2/Thread" {
    import type { AbsolutePathBuf } from "graphait-codex/AbsolutePathBuf";
    import type { ReasoningEffort } from "graphait-codex/ReasoningEffort";
    import type { GitInfo } from "graphait-codex/v2/GitInfo";
    import type { SessionSource } from "graphait-codex/v2/SessionSource";
    import type { ThreadHistoryMode } from "graphait-codex/v2/ThreadHistoryMode";
    import type { ThreadSection } from "graphait-codex/v2/ThreadSection";
    import type { ThreadSource } from "graphait-codex/v2/ThreadSource";
    import type { ThreadStatus } from "graphait-codex/v2/ThreadStatus";
    import type { Turn } from "graphait-codex/v2/Turn";
    export type Thread = {
        id: string;
        sessionId: string;
        forkedFromId: string | null;
        parentThreadId: string | null;
        preview: string;
        ephemeral: boolean;
        section: ThreadSection | null;
        sectionEnteredAt: number | null;
        projectId: string | null;
        historyMode: ThreadHistoryMode;
        modelProvider: string;
        model: string | null;
        reasoningEffort: ReasoningEffort | null;
        createdAt: number;
        updatedAt: number;
        recencyAt: number | null;
        status: ThreadStatus;
        path: string | null;
        cwd: AbsolutePathBuf;
        cliVersion: string;
        originator: string | null;
        source: SessionSource;
        threadSource: ThreadSource | null;
        agentNickname: string | null;
        agentRole: string | null;
        gitInfo: GitInfo | null;
        name: string | null;
        turns: Array<Turn>;
    };
}
declare module "graphait-codex/v2/ThreadStartResponse" {
    import type { AbsolutePathBuf } from "graphait-codex/AbsolutePathBuf";
    import type { LegacyAppPathString } from "graphait-codex/LegacyAppPathString";
    import type { ReasoningEffort } from "graphait-codex/ReasoningEffort";
    import type { ApprovalsReviewer } from "graphait-codex/v2/ApprovalsReviewer";
    import type { AskForApproval } from "graphait-codex/v2/AskForApproval";
    import type { SandboxPolicy } from "graphait-codex/v2/SandboxPolicy";
    import type { Thread } from "graphait-codex/v2/Thread";
    export type ThreadStartResponse = {
        thread: Thread;
        model: string;
        modelProvider: string;
        serviceTier: string | null;
        disabledPluginIds: Array<string>;
        cwd: AbsolutePathBuf;
        instructionSources: Array<LegacyAppPathString>;
        approvalPolicy: AskForApproval;
        approvalsReviewer: ApprovalsReviewer;
        sandbox: SandboxPolicy;
        reasoningEffort: ReasoningEffort | null;
    };
}
declare module "graphait-codex/v2/ThreadForkParams" {
    import type { JsonValue } from "graphait-codex/serde_json/JsonValue";
    import type { ApprovalsReviewer } from "graphait-codex/v2/ApprovalsReviewer";
    import type { AskForApproval } from "graphait-codex/v2/AskForApproval";
    import type { SandboxMode } from "graphait-codex/v2/SandboxMode";
    import type { ThreadSource } from "graphait-codex/v2/ThreadSource";
    export type ThreadForkParams = {
        threadId: string;
        lastTurnId?: string | null;
        model?: string | null;
        modelProvider?: string | null;
        serviceTier?: string | null | null;
        cwd?: string | null;
        approvalPolicy?: AskForApproval | null;
        approvalsReviewer?: ApprovalsReviewer | null;
        sandbox?: SandboxMode | null;
        config?: {
            [key in string]?: JsonValue;
        } | null;
        baseInstructions?: string | null;
        developerInstructions?: string | null;
        ephemeral?: boolean;
        threadSource?: ThreadSource | null;
        excludeTurns?: boolean;
    };
}
declare module "graphait-codex/v2/ThreadForkResponse" {
    import type { AbsolutePathBuf } from "graphait-codex/AbsolutePathBuf";
    import type { LegacyAppPathString } from "graphait-codex/LegacyAppPathString";
    import type { ReasoningEffort } from "graphait-codex/ReasoningEffort";
    import type { ApprovalsReviewer } from "graphait-codex/v2/ApprovalsReviewer";
    import type { AskForApproval } from "graphait-codex/v2/AskForApproval";
    import type { SandboxPolicy } from "graphait-codex/v2/SandboxPolicy";
    import type { Thread } from "graphait-codex/v2/Thread";
    export type ThreadForkResponse = {
        thread: Thread;
        model: string;
        modelProvider: string;
        serviceTier: string | null;
        disabledPluginIds: Array<string>;
        cwd: AbsolutePathBuf;
        instructionSources: Array<LegacyAppPathString>;
        approvalPolicy: AskForApproval;
        approvalsReviewer: ApprovalsReviewer;
        sandbox: SandboxPolicy;
        reasoningEffort: ReasoningEffort | null;
    };
}
declare module "graphait-codex/v2/ThreadResumeParams" {
    import type { Personality } from "graphait-codex/Personality";
    import type { JsonValue } from "graphait-codex/serde_json/JsonValue";
    import type { ApprovalsReviewer } from "graphait-codex/v2/ApprovalsReviewer";
    import type { AskForApproval } from "graphait-codex/v2/AskForApproval";
    import type { SandboxMode } from "graphait-codex/v2/SandboxMode";
    export type ThreadResumeParams = {
        threadId: string;
        model?: string | null;
        modelProvider?: string | null;
        serviceTier?: string | null | null;
        cwd?: string | null;
        approvalPolicy?: AskForApproval | null;
        approvalsReviewer?: ApprovalsReviewer | null;
        sandbox?: SandboxMode | null;
        config?: {
            [key in string]?: JsonValue;
        } | null;
        baseInstructions?: string | null;
        developerInstructions?: string | null;
        personality?: Personality | null;
        excludeTurns?: boolean;
    };
}
declare module "graphait-codex/ModeKind" {
    export type ModeKind = "plan" | "default";
}
declare module "graphait-codex/Settings" {
    import type { ReasoningEffort } from "graphait-codex/ReasoningEffort";
    export type Settings = {
        model: string;
        reasoning_effort: ReasoningEffort | null;
        developer_instructions: string | null;
    };
}
declare module "graphait-codex/CollaborationMode" {
    import type { ModeKind } from "graphait-codex/ModeKind";
    import type { Settings } from "graphait-codex/Settings";
    export type CollaborationMode = {
        mode: ModeKind;
        settings: Settings;
    };
}
declare module "graphait-codex/v2/ThreadResumeResponse" {
    import type { AbsolutePathBuf } from "graphait-codex/AbsolutePathBuf";
    import type { CollaborationMode } from "graphait-codex/CollaborationMode";
    import type { LegacyAppPathString } from "graphait-codex/LegacyAppPathString";
    import type { ReasoningEffort } from "graphait-codex/ReasoningEffort";
    import type { ApprovalsReviewer } from "graphait-codex/v2/ApprovalsReviewer";
    import type { AskForApproval } from "graphait-codex/v2/AskForApproval";
    import type { SandboxPolicy } from "graphait-codex/v2/SandboxPolicy";
    import type { Thread } from "graphait-codex/v2/Thread";
    export type ThreadResumeResponse = {
        thread: Thread;
        model: string;
        modelProvider: string;
        serviceTier: string | null;
        disabledPluginIds: Array<string>;
        cwd: AbsolutePathBuf;
        instructionSources: Array<LegacyAppPathString>;
        approvalPolicy: AskForApproval;
        approvalsReviewer: ApprovalsReviewer;
        sandbox: SandboxPolicy;
        reasoningEffort: ReasoningEffort | null;
        collaborationMode: CollaborationMode | null;
        turnsBackwardsCursor: string | null;
        itemsBackwardsCursor: string | null;
    };
}
declare module "graphait-codex/v2/SortDirection" {
    export type SortDirection = "asc" | "desc";
}
declare module "graphait-codex/v2/ThreadTurnsListParams" {
    import type { SortDirection } from "graphait-codex/v2/SortDirection";
    import type { TurnItemsView } from "graphait-codex/v2/TurnItemsView";
    export type ThreadTurnsListParams = {
        threadId: string;
        cursor?: string | null;
        limit?: number | null;
        sortDirection?: SortDirection | null;
        itemsView?: TurnItemsView | null;
    };
}
declare module "graphait-codex/v2/ThreadTurnsListResponse" {
    import type { Turn } from "graphait-codex/v2/Turn";
    export type ThreadTurnsListResponse = {
        data: Array<Turn>;
        nextCursor: string | null;
        backwardsCursor: string | null;
    };
}
declare module "graphait-codex/v2/ThreadItemOutputDeferral" {
    export type ThreadItemOutputDeferral = {};
}
declare module "graphait-codex/v2/ThreadItemsListAnchor" {
    export type ThreadItemsListAnchor = {
        "type": "item";
        itemId: string;
    };
}
declare module "graphait-codex/v2/ThreadItemsListCursor" {
    import type { ThreadItemsListAnchor } from "graphait-codex/v2/ThreadItemsListAnchor";
    export type ThreadItemsListCursor = string | ThreadItemsListAnchor;
}
declare module "graphait-codex/v2/ThreadItemsListParams" {
    import type { SortDirection } from "graphait-codex/v2/SortDirection";
    import type { ThreadItemOutputDeferral } from "graphait-codex/v2/ThreadItemOutputDeferral";
    import type { ThreadItemsListCursor } from "graphait-codex/v2/ThreadItemsListCursor";
    export type ThreadItemsListParams = {
        threadId: string;
        turnId?: string | null;
        cursor?: ThreadItemsListCursor | null;
        limit?: number | null;
        sortDirection?: SortDirection | null;
        deferOutput?: ThreadItemOutputDeferral | null;
    };
}
declare module "graphait-codex/v2/ThreadItemEntry" {
    import type { ThreadItem } from "graphait-codex/v2/ThreadItem";
    export type ThreadItemEntry = {
        turnId: string;
        item: ThreadItem;
        startedAtMs: number | null;
        completedAtMs: number | null;
    };
}
declare module "graphait-codex/v2/ThreadItemsListResponse" {
    import type { ThreadItemEntry } from "graphait-codex/v2/ThreadItemEntry";
    export type ThreadItemsListResponse = {
        data: Array<ThreadItemEntry>;
        nextCursor: string | null;
        backwardsCursor: string | null;
    };
}
declare module "graphait-codex/v2/ThreadInjectItemsParams" {
    import type { JsonValue } from "graphait-codex/serde_json/JsonValue";
    export type ThreadInjectItemsParams = {
        threadId: string;
        items: Array<JsonValue>;
    };
}
declare module "graphait-codex/v2/ThreadInjectItemsResponse" {
    export type ThreadInjectItemsResponse = Record<string, never>;
}
declare module "graphait-codex/ReasoningSummary" {
    export type ReasoningSummary = "auto" | "concise" | "detailed" | "none";
}
declare module "graphait-codex/v2/TurnToolOutput" {
    import type { FunctionCallOutputBody } from "graphait-codex/FunctionCallOutputBody";
    export type TurnToolOutput = {
        name: string;
        namespace: string | null;
        output: FunctionCallOutputBody;
        retain?: boolean;
    };
}
declare module "graphait-codex/v2/TurnStartParams" {
    import type { Personality } from "graphait-codex/Personality";
    import type { ReasoningEffort } from "graphait-codex/ReasoningEffort";
    import type { ReasoningSummary } from "graphait-codex/ReasoningSummary";
    import type { JsonValue } from "graphait-codex/serde_json/JsonValue";
    import type { ApprovalsReviewer } from "graphait-codex/v2/ApprovalsReviewer";
    import type { AskForApproval } from "graphait-codex/v2/AskForApproval";
    import type { SandboxPolicy } from "graphait-codex/v2/SandboxPolicy";
    import type { TurnToolOutput } from "graphait-codex/v2/TurnToolOutput";
    import type { UserInput } from "graphait-codex/v2/UserInput";
    export type TurnStartParams = {
        threadId: string;
        disabledPluginIds?: Array<string> | null;
        clientUserMessageId?: string | null;
        input: Array<UserInput>;
        turnTrigger?: string | null;
        parentTurnId?: string | null;
        rootTurnId?: string | null;
        toolOutput?: TurnToolOutput | null;
        cwd?: string | null;
        approvalPolicy?: AskForApproval | null;
        approvalsReviewer?: ApprovalsReviewer | null;
        sandboxPolicy?: SandboxPolicy | null;
        model?: string | null;
        serviceTier?: string | null | null;
        serviceTierForTurn?: string | null;
        effort?: ReasoningEffort | null;
        summary?: ReasoningSummary | null;
        personality?: Personality | null;
        outputSchema?: JsonValue | null;
    };
}
declare module "graphait-codex/v2/TurnStartResponse" {
    import type { Turn } from "graphait-codex/v2/Turn";
    export type TurnStartResponse = {
        turn: Turn;
    };
}
declare module "graphait-codex/v2/TurnInterruptParams" {
    export type TurnInterruptParams = {
        threadId: string;
        turnId: string;
    };
}
declare module "graphait-codex/v2/TurnInterruptResponse" {
    export type TurnInterruptResponse = Record<string, never>;
}
declare module "graphait-codex/v2/ItemStartedNotification" {
    import type { ThreadItem } from "graphait-codex/v2/ThreadItem";
    export type ItemStartedNotification = {
        item: ThreadItem;
        threadId: string;
        turnId: string;
        startedAtMs: number;
    };
}
declare module "graphait-codex/v2/AgentMessageDeltaNotification" {
    export type AgentMessageDeltaNotification = {
        threadId: string;
        turnId: string;
        itemId: string;
        delta: string;
    };
}
declare module "graphait-codex/v2/ItemCompletedNotification" {
    import type { ThreadItem } from "graphait-codex/v2/ThreadItem";
    export type ItemCompletedNotification = {
        item: ThreadItem;
        threadId: string;
        turnId: string;
        contentTokenCount?: number | null;
        completedAtMs: number;
    };
}
declare module "graphait-codex/v2/TurnCompletedNotification" {
    import type { Turn } from "graphait-codex/v2/Turn";
    export type TurnCompletedNotification = {
        threadId: string;
        turn: Turn;
    };
}
