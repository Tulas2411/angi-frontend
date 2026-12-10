import { mealSlotLabels } from "@/features/roadmaps/roadmap-detail-rules";
import { ApiError, getErrorMessage } from "@/shared/api/error";
import type { BlogReportReason, BlogSort, BlogStatus } from "./blog-types";

export const blogPageSize = 9;
/** Bốn thẻ mỗi hàng, ba hàng một trang. */
export const blogListPageSize = 12;
/** Trang "bài viết của tôi" cũng là lưới bốn thẻ mỗi hàng. */
export const blogMinePageSize = 12;
export const commentPageSize = 10;
export const maxBlogTitle = 255;
export const maxBlogImages = 20;
export const maxCommentLength = 1000;

export const blogSortOptions: { value: BlogSort; label: string }[] = [
  { value: "newest", label: "Mới nhất" },
  { value: "popular", label: "Phổ biến" },
];

export const blogStatusLabels: Record<BlogStatus, string> = {
  published: "Đang hiển thị",
  hidden: "Đã bị ẩn",
  removed: "Đã bị gỡ",
};

export const blogStatusTabs: { value: "" | BlogStatus; label: string }[] = [
  { value: "", label: "Tất cả" },
  { value: "published", label: blogStatusLabels.published },
  { value: "hidden", label: blogStatusLabels.hidden },
  { value: "removed", label: blogStatusLabels.removed },
];

export const blogReportReasons: { value: BlogReportReason; label: string }[] = [
  { value: "spam", label: "Nội dung rác hoặc quảng cáo" },
  { value: "offensive", label: "Nội dung xúc phạm" },
  { value: "wrong_info", label: "Thông tin không chính xác" },
  { value: "scam", label: "Lừa đảo" },
  { value: "other", label: "Lý do khác" },
];

/**
 * Names of the meals of a shared roadmap: the roadmap's own list, so a meal added there (as
 * "late_night" was) never shows its raw code here.
 */
export const mealLabels: Record<string, string> = { ...mealSlotLabels };

/** A dish of the shared roadmap placed on the blog map. */
export interface BlogMapStopInput {
  label: string;
  dayNumber: number;
  restaurantName: string;
  latitude: number;
  longitude: number;
}

/** One pin of the blog map: every dish eaten at the same spot, each with its days. */
export interface BlogMapPlace {
  key: string;
  restaurantNames: string[];
  latitude: number;
  longitude: number;
  dishes: { name: string; days: number[] }[];
}

/** Dish labels a spot shows before it folds the rest into "+N món khác". */
export const blogMapSpotDishes = 6;

/** The bent line from a spot to one label, in pixels from the spot (y grows downward). */
export interface BlogMapCallout {
  /** Where the line bends, after leaving the spot on a slant. */
  elbow: { x: number; y: number };
  /** Where the flat part of the line ends and the label starts. */
  end: { x: number; y: number };
  /** The side of the spot the label sits on. */
  side: "left" | "right";
}

/** A small stable number in [-1, 1] from a text, so a label keeps its look between renders. */
function wobble(text: string, salt: number) {
  let hash = 2166136261 ^ salt;
  for (const char of text)
    hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619);
  return ((hash >>> 0) % 2001) / 1000 - 1;
}

/**
 * The lines that join a spot to its labels, drawn like the callouts of a diagram: each line
 * leaves the spot on a slant, bends, then runs flat to its label. Labels alternate right and
 * left, are spread from above the spot to below it on each side, and every line gets a
 * slightly different angle and length (stable per label text) so they do not look ruled.
 */
export function blogMapCallouts(texts: string[]): BlogMapCallout[] {
  const right = Math.ceil(texts.length / 2);
  const left = texts.length - right;
  return texts.map((text, index) => {
    const side = index % 2 === 0 ? "right" : "left";
    const slot = Math.floor(index / 2);
    const count = side === "right" ? right : left;
    // From 70° above the horizon down to 50° below it, evenly per side.
    const base = count === 1 ? -55 : -70 + (slot * 120) / (count - 1);
    const angle = ((base + wobble(text, 1) * 8) * Math.PI) / 180;
    const reach = 40 + 7 * count + wobble(text, 2) * 6;
    const run = 16 + wobble(text, 3) * 5;
    const direction = side === "right" ? 1 : -1;
    const elbow = {
      x: Math.round(direction * Math.cos(angle) * reach),
      y: Math.round(Math.sin(angle) * reach),
    };
    return {
      elbow,
      end: { x: Math.round(elbow.x + direction * run), y: elbow.y },
      side,
    };
  });
}

/**
 * Groups the stops that share a spot (about 1 m apart or closer) into one pin, so their
 * labels never cover each other. A dish eaten on several days is listed once, with its days.
 * Places and dishes keep the order of the roadmap.
 */
export function groupBlogMapStops(stops: BlogMapStopInput[]): BlogMapPlace[] {
  const places = new Map<string, BlogMapPlace>();
  for (const stop of stops) {
    const key = `${stop.latitude.toFixed(5)},${stop.longitude.toFixed(5)}`;
    let place = places.get(key);
    if (!place) {
      place = {
        key,
        restaurantNames: [],
        latitude: stop.latitude,
        longitude: stop.longitude,
        dishes: [],
      };
      places.set(key, place);
    }
    if (!place.restaurantNames.includes(stop.restaurantName))
      place.restaurantNames.push(stop.restaurantName);
    const dish = place.dishes.find((entry) => entry.name === stop.label);
    if (!dish) place.dishes.push({ name: stop.label, days: [stop.dayNumber] });
    else if (!dish.days.includes(stop.dayNumber))
      dish.days.push(stop.dayNumber);
  }
  return [...places.values()];
}

/** "N1" or "N1, N3": the days a dish of a pin is eaten on. */
export function blogMapDays(days: number[]) {
  return [...days]
    .sort((a, b) => a - b)
    .map((day) => `N${day}`)
    .join(", ");
}

/**
 * Room, in screen pixels, that the open labels of a spot take on each side of it. Labels
 * spread mostly sideways, so the room is wider than tall.
 */
export const blogMapSpotRoom = { x: 190, y: 120 };

/**
 * Which spots open their labels at the current zoom. A spot opens only when no spot opened
 * before it sits within the room of its labels; spots with more dishes go first, then the
 * roadmap order. The others stay closed (a dot with the dish count), so labels never pile up
 * when the map is zoomed out, and open one by one as the spots move apart while zooming in.
 *
 * `previous` holds the last answer: spots already open keep their turn first and need 15%
 * less room to stay open, so a spot near the limit does not flicker during a zoom gesture.
 */
export function blogMapOpenSpots(
  spots: { x: number; y: number; dishes: number }[],
  previous: boolean[] = [],
  room: { x: number; y: number } = blogMapSpotRoom,
): boolean[] {
  const wasOpen = (index: number) => previous[index] === true;
  const order = spots
    .map((spot, index) => ({ spot, index }))
    .sort(
      (a, b) =>
        Number(wasOpen(b.index)) - Number(wasOpen(a.index)) ||
        b.spot.dishes - a.spot.dishes ||
        a.index - b.index,
    );
  const open: { x: number; y: number }[] = [];
  const result = spots.map(() => false);
  for (const { spot, index } of order) {
    const scale = wasOpen(index) ? 0.85 : 1;
    const clear = open.every((other) => {
      const dx = (spot.x - other.x) / (room.x * scale);
      const dy = (spot.y - other.y) / (room.y * scale);
      return dx * dx + dy * dy >= 1;
    });
    if (!clear) continue;
    open.push(spot);
    result[index] = true;
  }
  return result;
}

export function blogDate(value: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Bangkok",
    dateStyle: "medium",
  }).format(new Date(value));
}

/** `/guides/45` → 45; anything that is not a positive whole number is not a page. */
export function parseBlogId(value: string): number | null {
  return /^[1-9]\d{0,9}$/.test(value) ? Number(value) : null;
}

export interface BlogFilters {
  q: string;
  sort: BlogSort;
  hasRoadmap: boolean;
  page: number;
}

export function blogFiltersFromParams(params: URLSearchParams): BlogFilters {
  const page = Number(params.get("page"));
  return {
    q: params.get("q") ?? "",
    sort: params.get("sort") === "popular" ? "popular" : "newest",
    hasRoadmap: params.get("roadmap") === "1",
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

export function blogFiltersHref(filters: BlogFilters) {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.sort !== "newest") params.set("sort", filters.sort);
  if (filters.hasRoadmap) params.set("roadmap", "1");
  if (filters.page > 1) params.set("page", String(filters.page));
  const text = params.toString();
  return text ? `/guides?${text}` : "/guides";
}

export function mineHref(status: "" | BlogStatus, page: number) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (page > 1) params.set("page", String(page));
  const text = params.toString();
  return text ? `/guides/mine?${text}` : "/guides/mine";
}

const entities: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
};

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) =>
    char === "&"
      ? "&amp;"
      : char === "<"
        ? "&lt;"
        : char === ">"
          ? "&gt;"
          : char === '"'
            ? "&quot;"
            : "&#39;",
  );

/**
 * The editor is plain text: a blank line starts a paragraph and a line break stays a line break.
 * Everything is escaped, so what is sent is only `<p>` and `<br>`; the backend sanitizes it again.
 */
export function textToHtml(text: string) {
  return text
    .replace(/\r\n/g, "\n")
    .trim()
    .split(/\n{2,}/)
    .filter((paragraph) => paragraph.trim())
    .map(
      (paragraph) =>
        `<p>${escapeHtml(paragraph.trim()).replace(/\n/g, "<br>")}</p>`,
    )
    .join("");
}

/** The editor shows a blog's HTML as plain text again; formatting beyond paragraphs is lost. */
export function htmlToText(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|blockquote)>/gi, "\n\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (entity) => entities[entity])
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function blogProblems(title: string, text: string) {
  const problems: { title?: string; content?: string } = {};
  if (!title.trim()) problems.title = "Nhập tiêu đề cho cẩm nang.";
  else if (title.trim().length > maxBlogTitle)
    problems.title = `Tiêu đề tối đa ${maxBlogTitle} ký tự.`;
  if (!text.trim()) problems.content = "Nhập nội dung cho cẩm nang.";
  return problems;
}

/** BLOG-02..11 failures by `errorCode`. */
export function blogError(error: unknown) {
  const code = error instanceof ApiError ? error.errorCode : "";
  if (code === "BLOG_NOT_FOUND")
    return { gone: true, message: "Bài viết không còn khả dụng." };
  if (code === "COMMENT_NOT_FOUND")
    return { gone: false, message: "Bình luận này không còn nữa." };
  if (code === "NOT_OWNER")
    return { gone: false, message: "Bạn không phải tác giả của bài viết này." };
  if (code === "BLOG_REMOVED")
    return {
      gone: false,
      message: "Bài viết đã bị kiểm duyệt viên gỡ nên không sửa được.",
    };
  if (code === "ROADMAP_NOT_FOUND")
    return {
      gone: false,
      message: "Lộ trình đính kèm không còn hoặc không phải của bạn.",
    };
  return { gone: false, message: getErrorMessage(error) };
}

/** REP-02 failures by `errorCode`; `settled` means there is nothing to retry. */
export function blogReportError(error: unknown) {
  const code = error instanceof ApiError ? error.errorCode : "";
  if (code === "REPORT_ALREADY_PENDING")
    return {
      settled: true,
      message:
        "Báo cáo trước đó của bạn về bài viết này đang chờ xử lý, chưa thể gửi thêm.",
    };
  if (code === "CANNOT_REPORT_OWN_CONTENT")
    return {
      settled: false,
      message: "Bạn không thể báo cáo bài viết của chính mình.",
    };
  if (code === "BLOG_NOT_FOUND")
    return { settled: false, message: "Bài viết không còn khả dụng." };
  return { settled: false, message: getErrorMessage(error) };
}
