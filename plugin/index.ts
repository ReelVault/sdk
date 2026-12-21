export type { Static, TSchema } from "@sinclair/typebox";

export { Type as t } from "@sinclair/typebox";

export type { PluginMediaFile } from "../common/media";

export type { PluginAccess, PluginAccessContext, PluginAccessDenial, PluginAccessPolicy } from "./access";
export type {
	ConfigDefinition,
	ConfigField,
	InferConfig,
	InferFields,
	PluginConfig,
	PluginConfigField,
	PluginConfigFieldOption,
	PluginConfigFieldPattern,
	PluginConfigFieldType,
	PluginConfigParseOptions,
	PluginConfigShape,
} from "./config";
export { defineConfig, field, isConfigDefinition } from "./config";
export type {
	PluginEventDataMap,
	PluginEventEnvelope,
	PluginEventHandler,
	PluginEventInput,
	PluginEventMap,
	PluginEventName,
	PluginEventPayload,
	PluginEvents,
} from "./events";
export { createPluginEventPayload, PLUGIN_EVENT_NAMES } from "./events";
export type {
	ArtifactCreationCandidate,
	BeforeArtifactCreateContext,
	BeforeArtifactCreateHook,
	BeforeDownloadQueueContext,
	BeforeDownloadQueueHook,
	BeforeLibraryCreateContext,
	BeforeLibraryCreateHook,
	BeforeMediaRecognitionContext,
	BeforeMediaRecognitionHook,
	BeforeMetadataSaveContext,
	BeforeMetadataSaveHook,
	BeforeNotificationCreateContext,
	BeforeNotificationCreateHook,
	BeforeProfileCreateContext,
	BeforeProfileCreateHook,
	BeforeSeekContext,
	BeforeSeekHook,
	BeforeSettingsUpdateContext,
	BeforeSettingsUpdateHook,
	BeforeStreamInitContext,
	BeforeStreamInitHook,
	BeforeUserCreateContext,
	BeforeUserCreateHook,
	BeforeUserDeleteContext,
	BeforeUserDeleteHook,
	BeforeUserLoginContext,
	BeforeUserLoginHook,
	BeforeUserRegisterContext,
	BeforeUserRegisterHook,
	DownloadQueueCandidate,
	LibraryCreationCandidate,
	MediaRecognitionCandidate,
	NotificationCreationCandidate,
	PluginHooks,
	PluginLoginMethod,
	PluginStreamMode,
	ProfileCreationCandidate,
	SeekCandidate,
	SettingsUpdateCandidate,
	StreamInitCandidate,
	UserCreationCandidate,
	UserDeletionCandidate,
	UserDeletionProfile,
	UserLoginCandidate,
	UserRegistrationCandidate,
} from "./hooks";
export { PluginHookRejection, rejectPluginHook } from "./hooks";
export type {
	PluginHttpMethod,
	PluginHttpRequest,
	PluginHttpResponse,
	PluginHttpRoute,
	PluginHttpStream,
	PluginHttpUser,
	PluginRouteAccess,
	PluginRoutePathParseResult,
	PluginRoutePathSegment,
	RouteDefinition,
} from "./http";
export {
	created,
	fail,
	matchPluginRouteSegments,
	normalizePluginRouteRequestPath,
	ok,
	PLUGIN_HTTP_METHODS,
	PLUGIN_ROUTE_ACCESS_LEVEL_SET,
	PLUGIN_ROUTE_ACCESS_LEVELS,
	PLUGIN_ROUTE_PARAMETER_NAME_PATTERN,
	PLUGIN_ROUTE_PATH_SEGMENT_PATTERN,
	parsePluginRoutePath,
	pluginRouteSegmentsConflict,
	route,
	sse,
} from "./http";
export { computePluginJobRetryDelay, PLUGIN_BACKOFF_TYPE_SET, PLUGIN_BACKOFF_TYPES } from "./jobs";
export type {
	PluginCapabilityName,
	PluginContributions,
	PluginDependency,
	PluginIsolationMode,
	PluginManifest,
	PluginManifestApiVersion,
	PluginOperationContribution,
	PluginOperationPhase,
	PluginPermission,
	PluginProviderContribution,
	PluginProviderKind,
	PluginRouteContribution,
	PluginServiceContract,
} from "./manifest";
export {
	PLUGIN_CHECKSUM_PATTERN,
	PLUGIN_CONTRIBUTION_LIMITS,
	PLUGIN_CSP_MAX_SOURCES,
	PLUGIN_CSP_SOURCE_PATTERN,
	PLUGIN_HOST_NAME_PATTERN,
	PLUGIN_ID_PATTERN,
	PLUGIN_ISOLATION_MODE_SET,
	PLUGIN_ISOLATION_MODES,
	PLUGIN_MANIFEST_MAX_CONFLICTS,
	PLUGIN_MANIFEST_MAX_CONTRIBUTIONS,
	PLUGIN_MANIFEST_MAX_DEPENDENCIES,
	PLUGIN_MANIFEST_MAX_EVENTS,
	PLUGIN_MANIFEST_MAX_HOST_LENGTH,
	PLUGIN_MANIFEST_MAX_HOSTS,
	PLUGIN_MANIFEST_MAX_ID_LENGTH,
	PLUGIN_MANIFEST_MAX_JOBS,
	PLUGIN_MANIFEST_MAX_OPERATIONS,
	PLUGIN_MANIFEST_MAX_PERMISSIONS,
	PLUGIN_MANIFEST_MAX_PROVIDERS,
	PLUGIN_MANIFEST_MAX_ROUTES,
	PLUGIN_MANIFEST_MAX_SERVICES,
	PLUGIN_MANIFEST_MAX_VERSION_LENGTH,
	PLUGIN_OPERATION_ID_PATTERN,
	PLUGIN_PROVIDER_KIND_MAXIMA,
	PLUGIN_QUOTA_MAX,
	PLUGIN_QUOTA_MAX_CPU_MS_PER_CALL,
	PLUGIN_QUOTA_MAX_HTTP_REQUESTS_PER_MINUTE,
	PLUGIN_QUOTA_MAX_MEMORY_BYTES,
	PLUGIN_QUOTA_MAX_STORAGE_BYTES,
	PLUGIN_SIGNATURE_PATTERN,
} from "./manifest";
export type { ManifestIssue, ManifestIssueParams, ManifestRuleId } from "./manifest-rules";
export { PLUGIN_MANIFEST_RULE_IDS, validateManifestDocument } from "./manifest-rules";
export type {
	OutgoingNotification,
	PluginAdminNotification,
	PluginNotification,
	PluginNotificationChannel,
	PluginNotificationChannels,
	PluginNotifications,
} from "./notifications";
export type {
	PluginAfterHandler,
	PluginAroundHandler,
	PluginBeforeHandler,
	PluginOperationId,
	PluginOperationInput,
	PluginOperationMap,
	PluginOperationOutput,
	PluginOperations,
	RankedDiscoveryItem,
	RecommendationsRankInput,
	SearchOperationInput,
	TrendingRankInput,
} from "./operations";
export {
	PLUGIN_OPERATION_CAPABILITIES,
	PLUGIN_OPERATION_PHASE_LIST,
	PLUGIN_OPERATION_PHASE_SET,
	PLUGIN_OPERATION_PHASES,
	PluginOperationRejection,
	rejectPluginOperation,
} from "./operations";
export type { PluginPolicyRuleInput, PluginProfilePolicies } from "./profile-policies";

export type { PluginRealtime, PluginRealtimeRooms, PluginRoom, PluginRoomMember, PluginRoomMessage, PluginRoomOptions } from "./realtime";

export type { Ordering, ParsedVersion, PluginServiceDescriptor, PluginServiceErrorCode, PluginServices, ServiceValue } from "./services";
export {
	compareServiceVersions,
	isValidServiceRange,
	isValidServiceVersion,
	matchesServiceRange,
	PluginServiceError,
	SERVICE_ID_PATTERN,
} from "./services";

export type { PluginBlob, PluginBlobMetadata, PluginBlobWriteOptions, PluginStorage } from "./storage";

export { readStored, updateStored } from "./storage";

export * from "./types";

export type {
	PluginUiApi,
	PluginUiApiCallOptions,
	PluginUiBufferedRange,
	PluginUiContext,
	PluginUiDeviceContext,
	PluginUiHost,
	PluginUiPlayerContext,
	PluginUiProfileContext,
	PluginUiProtocolVersion,
	PluginUiToastLevel,
	PluginUiUserContext,
} from "./ui-host";

export { PLUGIN_UI_PROTOCOL_VERSION, PLUGIN_UI_PROTOCOL_VERSION_RECORD } from "./ui-host";

export type {
	PluginDecoration,
	PluginDialogContribution,
	PluginImageDecoration,
	PluginLocalizedText,
	PluginPageContribution,
	PluginParticlesDecoration,
	PluginSeasonalEvent,
	PluginSlotAction,
	PluginSlotContribution,
	PluginSlotName,
	PluginSurface,
	PluginSurfaceDefinition,
	PluginTabContribution,
	PluginTabHostName,
	PluginUiManifest,
	PluginUiManifestResponse,
} from "./ui-manifest";

export { PLUGIN_UI_CUSTOM_ELEMENT_PATTERN, PLUGIN_UI_ID_PATTERN, PLUGIN_UI_PAGE_PATH_PATTERN } from "./ui-manifest";

export type {
	PluginSchemaAction,
	PluginSchemaButtonNode,
	PluginSchemaCondition,
	PluginSchemaDataSource,
	PluginSchemaField,
	PluginSchemaFieldNode,
	PluginSchemaNode,
	PluginSchemaValue,
	PluginUiSchemaSurface,
} from "./ui-node.types";
export type { PluginAuthProviderRegistrationValidation, PluginValidationMessage, PluginValidationRefusal } from "./validation";
export {
	validateCronExpression,
	validateFrameExtractionRequest,
	validatePluginAuthProviderRegistration,
	validatePluginProfilePolicyRuleDefault,
	validateSpriteExtractionRequest,
} from "./validation";
export type {
	PluginCspDirective,
	PluginCspDirectives,
	PluginDecorationAnchor,
	PluginDecorationPlacement,
	PluginDialogSize,
	PluginSchemaActionType,
	PluginSchemaConditionOp,
	PluginSchemaFieldInput,
	PluginSchemaNodeType,
	PluginVersionRecord,
} from "./vocabulary";
export {
	PLUGIN_CAPABILITIES,
	PLUGIN_CAPABILITY_SET,
	PLUGIN_CSP_DIRECTIVE_SET,
	PLUGIN_CSP_DIRECTIVES,
	PLUGIN_DECORATION_ANCHORS,
	PLUGIN_DECORATION_PLACEMENTS,
	PLUGIN_DIALOG_SIZES,
	PLUGIN_MANIFEST_API_VERSION_RECORDS,
	PLUGIN_MANIFEST_API_VERSIONS,
	PLUGIN_PROVIDER_KIND_RECORDS,
	PLUGIN_PROVIDER_KINDS,
	PLUGIN_SCHEMA_ACTION_TYPES,
	PLUGIN_SCHEMA_CONDITION_OPS,
	PLUGIN_SCHEMA_FIELD_INPUTS,
	PLUGIN_SCHEMA_NODE_TYPES,
	PLUGIN_SLOT_NAMES,
	PLUGIN_TAB_HOST_NAMES,
} from "./vocabulary";

export type {
	CreateWebhookVerifierOptions,
	WebhookBody,
	WebhookHeaderSource,
	WebhookVerificationResult,
	WebhookVerifier,
	WebhookVerifyErrorCode,
	WebhookVerifyInput,
} from "./webhook";

export { createWebhookVerifier, WEBHOOK_REPLAY_CACHE_LIMIT, webhookSignatureInput } from "./webhook";
