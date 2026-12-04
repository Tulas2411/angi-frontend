import type { MealSlot, RoadmapOriginMode } from "./roadmap-types";

/** AGENT-01..04, API Design v1.8 supplied on 2026-10-26 (DTO rows 349–435). */
export interface AgentState {
  schemaVersion: number;
  province: string | null;
  numDays: number | null;
  title: string;
  startDate: string | null;
  budgetAmount: number | null;
  budgetUnrestricted: boolean;
  maxPricePerMeal: number | null;
  tagIds: number[];
  excludeTagIds: number[];
  originMode: RoadmapOriginMode;
  originLatitude: number | null;
  originLongitude: number | null;
  originLabel: string | null;
  radiusKm: number | null;
  note: string | null;
  pendingQuestion: string | null;
  focusDay: number | null;
  focusMeal: MealSlot | null;
  /** Backend-owned stage of the questions asked before a new plan; absent once they are done. */
  planningIntake?: "details" | "scope" | "preferences" | null;
  /** Backend-owned places of the user's itinerary, one per day. */
  dayAreas?: {
    dayNumber: number;
    label: string;
    latitude: number;
    longitude: number;
    radiusKm: number;
  }[];
}
export interface AgentItem {
  itemKey: string;
  sourceItemId: number | null;
  dayNumber: number;
  mealSlot: MealSlot;
  sortOrder: number;
  dishId: number;
  requestId: string | null;
  price: number;
  dishName: string | null;
  restaurantName: string | null;
  latitude: number | null;
  longitude: number | null;
}
export interface AgentValidation {
  errors: string[];
  warnings: string[];
  totalCost: number;
  routes: {
    dayNumber: number;
    isEstimated: boolean;
    originSkipped: boolean;
    legs: { distanceMeters: number; durationSeconds: number }[];
    totalDistanceMeters: number;
    totalDurationSeconds: number;
  }[];
}
export interface AgentProposal {
  proposalId: number;
  version: number;
  operation: "create" | "update";
  status:
    "ready" | "invalid" | "superseded" | "committed" | "discarded" | "expired";
  snapshot: {
    state: AgentState;
    items: AgentItem[];
    grants: {
      dayNumber: number | null;
      mealSlot: MealSlot | null;
      dishIds: number[];
      requestId: string | null;
      constraints: AgentState;
    }[];
    baseRoadmapId: number | null;
    baseRoadmapVersion: number | null;
    changes:
      | {
          type: "add" | "replace" | "remove" | "move";
          targetItemKey: string | null;
          item: AgentItem | null;
        }[]
      | null;
    scope: { dayNumber: number | null; mealSlot: MealSlot | null } | null;
    retainedItems: AgentItem[] | null;
    /** Backend-checked wording; older drafts have none, and a dish or day may be missing. */
    dishNotes?:
      { dishId: number; intro: string | null; reason: string | null }[] | null;
    daySummaries?: { dayNumber: number; summary: string }[] | null;
    /** What to know before saving; written by the backend. Older drafts have none. */
    notes?: string[] | null;
    /** How the dishes were chosen: by the user's taste, community likes, rating (no taste ranking) or a mix. Older drafts have none. */
    basis?: "personalized" | "community" | "rating" | "mixed" | null;
  };
  validation: AgentValidation;
  expiresAt: string;
}
export interface AgentTranscript {
  role: "user" | "assistant";
  content: string;
}
export interface AgentConversation {
  conversationId: number;
  version: number;
  status: "active" | "closed" | "expired";
  state: AgentState;
  processing: boolean;
  messages: AgentTranscript[];
  currentProposal: AgentProposal | null;
  /** Messages left for this user in the last 24 hours, across all conversations. */
  quota?: AgentQuota | null;
}
export interface AgentQuota {
  remaining: number;
  limit: number;
  /** When the oldest counted message comes back; null while none is counted. */
  resetsAt?: string | null;
}
/** The starter buttons above an empty chat; the backend runs the search each one means instead of having the model read the label. */
export type AgentStarterCommand =
  | "plan_trip"
  | "suggest_lunch"
  | "suggest_specialty";
export type AgentCommand =
  | "chat"
  | "alternative"
  | "discard"
  | "reset"
  | AgentStarterCommand;
export interface AgentMessageRequest {
  clientMessageId: number;
  expectedConversationVersion: number;
  content: string;
  selectedItemKey?: string;
  command?: AgentCommand;
  confirmedState?: AgentState;
  /** The composer web switch: this message also runs one bounded web search, shown as reference under the reply. */
  webSearch?: boolean;
}
export interface AgentTurn {
  status: "completed" | "processing";
  reply: string;
  conversationVersion: number;
  proposal: AgentProposal | null;
  validation: AgentValidation | null;
  replayed: boolean;
  /** Present when this chat turn saved the proposal. */
  commit?: AgentCommit | null;
}
export interface AgentConfirmRequest {
  proposalId: number;
  proposalVersion: number;
  /** Chosen in the save dialog; omitted keeps the date the conversation already holds. */
  startDate?: string;
}
export interface AgentCommit {
  roadmapId: number;
  roadmapVersion: number;
  committedProposalId: number;
  itemIds: Record<string, number>;
}
