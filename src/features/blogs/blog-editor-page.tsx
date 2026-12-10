"use client";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Button, Card } from "@/shared/ui";
import {
  ActionLink,
  Choice,
  ConfirmDialog,
  Icon,
} from "@/components/ui/primitives";
import {
  ImageAttachments,
  type Attachment,
} from "@/components/domain/image-attachments";
import { ApiError, getErrorMessage } from "@/shared/api/error";
import { validateUpload } from "@/shared/format";
import { vnd } from "@/features/explore/explore-rules";
import { useRemote } from "@/features/explore/use-remote";
import {
  roadmapService,
  type RoadmapListService,
} from "@/features/roadmaps/roadmap-service";
import type { RoadmapSummaryDto } from "@/features/roadmaps/roadmap-types";
import { blogHref } from "./blog-cards";
import { BlogSkeleton } from "./blog-layout";
import {
  blogError,
  blogProblems,
  htmlToText,
  maxBlogImages,
  maxBlogTitle,
  textToHtml,
} from "./blog-rules";
import { blogService, type BlogService } from "./blog-service";
import type {
  BlogDetailDto,
  CreateBlogRequestDto,
  EditBlogRequestDto,
} from "./blog-types";
import "./blogs.css";
import "./blog-editor.css";

/** Asks before leaving a form that has unsent edits (links, reload and close). */
function useUnsavedGuard(dirty: boolean, onLeave: (target: string) => void) {
  const leave = useRef(onLeave);
  useEffect(() => {
    leave.current = onLeave;
  });
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    const intercept = (event: MouseEvent) => {
      const link = (event.target as HTMLElement).closest("a");
      if (
        link &&
        link.origin === window.location.origin &&
        link.pathname !== window.location.pathname
      ) {
        event.preventDefault();
        leave.current(link.pathname + link.search);
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", intercept, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", intercept, true);
    };
  }, [dirty]);
}

type ImageChoice = "keep" | "replace";

/**
 * The narrowest cover photo that still looks sharp: the cover spans up to about 960px of the
 * page, and a photo narrower than this is stretched and turns soft. Smaller photos are still
 * accepted; the writer is only warned.
 */
const minCoverWidth = 1200;

/**
 * The cover of the post, drawn as the published post draws it: the photo across the page and
 * the title typed straight onto it. Without a photo the same band is a soft panel that asks
 * for one, and the title sits on it in ink. The photo is uploaded as soon as it is picked.
 */
function CoverStage({
  url,
  name,
  canRestore,
  title,
  titleProblem,
  onTitle,
  onPick,
  onRemove,
  onRestore,
  onUploading,
  upload,
}: {
  /** The photo shown on the cover, or null for none. */
  url: string | null;
  /** The file name of a photo picked in this session, for the remove button. */
  name: string | null;
  /** The saved cover was removed in this session and can be brought back. */
  canRestore: boolean;
  title: string;
  titleProblem?: string;
  onTitle: (value: string) => void;
  onPick: (picked: Attachment) => void;
  onRemove: () => void;
  onRestore: () => void;
  onUploading: (uploading: boolean) => void;
  upload: (file: File) => Promise<{ id: number; url: string }>;
}) {
  const fileId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  // The pixel size of the photo on the cover, read once it has loaded.
  const [size, setSize] = useState<{
    url: string;
    width: number;
    height: number;
  } | null>(null);
  const small = size !== null && size.url === url && size.width < minCoverWidth;

  async function pick(file: File | undefined) {
    if (!file || busy) return;
    const invalid = validateUpload(file);
    if (invalid) {
      setProblem(invalid);
      return;
    }
    setProblem("");
    setBusy(true);
    onUploading(true);
    try {
      const media = await upload(file);
      onPick({ mediaId: media.id, url: media.url, name: file.name });
    } catch (caught) {
      setProblem(`Chưa tải được “${file.name}”: ${getErrorMessage(caught)}`);
    } finally {
      setBusy(false);
      onUploading(false);
    }
  }

  return (
    <section className="bw-cover" data-photo={url !== null}>
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="bw-cover-photo"
          src={url}
          alt="Ảnh bìa của bài viết"
          onLoad={(event) =>
            setSize({
              url,
              width: event.currentTarget.naturalWidth,
              height: event.currentTarget.naturalHeight,
            })
          }
        />
      )}
      {small && (
        <p className="bw-cover-warning" role="status">
          <Icon name="warning" />
          <span>
            Ảnh bìa hơi nhỏ ({size.width} × {size.height} px) nên sẽ bị mờ khi
            hiển thị. Nên dùng ảnh rộng từ {minCoverWidth} px trở lên.
          </span>
        </p>
      )}
      <input
        id={fileId}
        ref={input}
        type="file"
        className="sr-only"
        aria-label="Ảnh bìa · Không bắt buộc"
        accept="image/jpeg,image/png,image/webp"
        disabled={busy}
        onChange={(event) => {
          void pick(event.target.files?.[0]);
          event.target.value = "";
        }}
        suppressHydrationWarning
      />
      <div className="bw-cover-tools">
        {url ? (
          <>
            <button
              type="button"
              className="bw-chip"
              disabled={busy}
              onClick={() => input.current?.click()}
            >
              <Icon name="edit" />
              {busy ? "Đang tải ảnh…" : "Đổi ảnh bìa"}
            </button>
            <button
              type="button"
              className="bw-chip"
              disabled={busy}
              aria-label={name ? `Bỏ ảnh ${name}` : "Bỏ ảnh bìa"}
              onClick={onRemove}
            >
              <Icon name="trash" />
              Bỏ ảnh
            </button>
          </>
        ) : (
          <div className="bw-cover-empty">
            <button
              type="button"
              className="bw-cover-add"
              disabled={busy}
              onClick={() => input.current?.click()}
            >
              <span className="bw-cover-add-mark" aria-hidden="true">
                ＋
              </span>
              <span>
                <strong>{busy ? "Đang tải ảnh…" : "Thêm ảnh bìa"}</strong>
                <span>
                  JPG, PNG hoặc WEBP, dưới 5 MB, nên rộng từ {minCoverWidth} px
                </span>
              </span>
            </button>
            {canRestore && (
              <button type="button" className="bw-link" onClick={onRestore}>
                Giữ ảnh bìa cũ
              </button>
            )}
          </div>
        )}
      </div>
      <div className="bw-cover-title">
        <label htmlFor="blog-title" className="sr-only">
          Tiêu đề (bắt buộc)
        </label>
        <textarea
          id="blog-title"
          className="bw-title"
          rows={1}
          placeholder="Đặt tên cho chuyến ăn của bạn…"
          value={title}
          maxLength={maxBlogTitle}
          aria-invalid={!!titleProblem}
          aria-describedby="blog-title-help"
          // A title is one line: Enter must not break it.
          onKeyDown={(event) => {
            if (event.key === "Enter") event.preventDefault();
          }}
          onChange={(event) => onTitle(event.target.value.replace(/\n/g, " "))}
          suppressHydrationWarning
        />
        <p id="blog-title-help" className="bw-title-help">
          {titleProblem ? (
            <span className="bw-error">{titleProblem}</span>
          ) : (
            <span className="num">
              {title.length} / {maxBlogTitle} ký tự
            </span>
          )}
        </p>
      </div>
      {problem && (
        <p role="alert" className="bw-cover-problem">
          {problem}
        </p>
      )}
    </section>
  );
}

/** One roadmap to attach, as a card with its photo and figures. */
function TripCard({
  name,
  value,
  checked,
  onChange,
  title,
  line,
  photo,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  title: string;
  line: string;
  photo: string | null;
}) {
  return (
    <label className="bw-trip" data-checked={checked}>
      <input
        type="radio"
        className="sr-only"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
      />
      <span className="bw-trip-photo" data-empty={!photo}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" loading="lazy" />
        ) : (
          <Icon name="calendar" />
        )}
      </span>
      <span className="bw-trip-text">
        <strong>{title}</strong>
        <span>{line}</span>
      </span>
      <span className="bw-trip-tick" aria-hidden="true">
        {checked ? "✓" : ""}
      </span>
    </label>
  );
}

function EditorForm({
  blog,
  initialRoadmapId,
  roadmaps,
  service,
}: {
  /** The blog being edited, or null to write a new one. */
  blog: BlogDetailDto | null;
  initialRoadmapId: number | null;
  roadmaps: RoadmapSummaryDto[];
  service: BlogService;
}) {
  const router = useRouter();
  const originalText = blog ? htmlToText(blog.content) : "";
  const [title, setTitle] = useState(blog?.title ?? "");
  const [text, setText] = useState(originalText);
  const [cover, setCover] = useState<Attachment[]>([]);
  const [coverChoice, setCoverChoice] = useState<ImageChoice | "remove">(
    "keep",
  );
  const [photos, setPhotos] = useState<Attachment[]>([]);
  const [photoChoice, setPhotoChoice] = useState<ImageChoice>("keep");
  const [roadmapId, setRoadmapId] = useState(
    initialRoadmapId ? String(initialRoadmapId) : "",
  );
  const [refreshSnapshot, setRefreshSnapshot] = useState(false);
  const [problems, setProblems] = useState<{
    title?: string;
    content?: string;
  }>({});
  const [failure, setFailure] = useState("");
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [exit, setExit] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const sending = useRef(false);

  const dirty =
    !saved &&
    (title !== (blog?.title ?? "") ||
      text !== originalText ||
      cover.length > 0 ||
      coverChoice === "remove" ||
      photos.length > 0 ||
      photoChoice === "replace" ||
      refreshSnapshot ||
      (!blog &&
        roadmapId !== (initialRoadmapId ? String(initialRoadmapId) : "")));
  useUnsavedGuard(dirty, setExit);

  async function submit() {
    if (sending.current || uploading) return;
    const found = blogProblems(title, text);
    setProblems(found);
    setFailure("");
    if (found.title || found.content) return;
    sending.current = true;
    setBusy(true);
    try {
      let result: BlogDetailDto;
      if (blog) {
        const request: EditBlogRequestDto = {};
        if (title.trim() !== blog.title) request.title = title.trim();
        if (text !== originalText) request.content = textToHtml(text);
        if (coverChoice === "remove") request.coverMediaId = null;
        else if (cover.length) request.coverMediaId = cover[0].mediaId;
        if (photoChoice === "replace")
          request.imageMediaIds = photos.map((photo) => photo.mediaId);
        if (refreshSnapshot) request.refreshRoadmapSnapshot = true;
        if (!Object.keys(request).length) {
          router.push(blogHref(blog.id));
          return;
        }
        result = await service.edit(blog.id, request);
      } else {
        const request: CreateBlogRequestDto = {
          title: title.trim(),
          content: textToHtml(text),
        };
        if (cover.length) request.coverMediaId = cover[0].mediaId;
        if (photos.length)
          request.imageMediaIds = photos.map((photo) => photo.mediaId);
        if (roadmapId) request.roadmapId = Number(roadmapId);
        result = await service.create(request);
      }
      setSaved(true);
      router.push(blogHref(result.id));
    } catch (caught) {
      setFailure(blogError(caught).message);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  const upload = (file: File) => service.upload(file, "blog");
  const back = blog ? blogHref(blog.id) : "/guides";
  const leave = () => (dirty ? setExit(back) : router.push(back));

  // The cover on screen: a photo picked now, else the saved one unless it was removed.
  const coverUrl =
    cover[0]?.url ??
    (blog?.coverUrl && coverChoice !== "remove" ? blog.coverUrl : null);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const hasRoadmap = blog ? blog.roadmapId !== null : roadmapId !== "";
  const steps = [
    { label: "Tiêu đề", done: title.trim() !== "", required: true },
    { label: "Câu chuyện", done: text.trim() !== "", required: true },
    { label: "Ảnh bìa", done: coverUrl !== null, required: false },
    { label: "Lịch ăn", done: hasRoadmap, required: false },
  ];
  const missing = steps.filter((step) => step.required && !step.done).length;

  // A roadmap given in the link but not in the first page of the list still gets a card.
  const tripChoices = [
    ...(initialRoadmapId &&
    !roadmaps.some((roadmap) => roadmap.id === initialRoadmapId)
      ? [
          {
            value: String(initialRoadmapId),
            title: `Lộ trình #${initialRoadmapId}`,
            line: "Lộ trình bạn chọn để chia sẻ",
            photo: null,
          },
        ]
      : []),
    ...roadmaps.map((roadmap) => ({
      value: String(roadmap.id),
      title: roadmap.title,
      line: `${roadmap.numDays} ngày · ${roadmap.itemCount} món · ${vnd(roadmap.totalEstimatedCost)}`,
      photo: roadmap.coverUrl,
    })),
  ];

  return (
    <div className="bw">
      <form
        className="bw-form"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        noValidate
      >
        <header className="bw-head">
          <nav className="blog-back" aria-label="Quay lại">
            <Link href={back}>
              ← {blog ? "Về bài viết" : "Tất cả cẩm nang"}
            </Link>
          </nav>
          <h1 className="bw-kicker">
            {blog ? "Chỉnh sửa cẩm nang" : "Viết cẩm nang"}
          </h1>
          <p className="bw-lede">
            {blog
              ? "Thay đổi có hiệu lực ngay khi bạn lưu."
              : "Bài được đăng ngay, không cần duyệt trước. Nội dung chưa đăng không được tự động lưu."}
          </p>
        </header>

        <CoverStage
          url={coverUrl}
          name={cover[0]?.name ?? null}
          canRestore={!!blog?.coverUrl && coverChoice === "remove"}
          title={title}
          titleProblem={problems.title}
          onTitle={setTitle}
          onPick={(picked) => {
            setCover([picked]);
            setCoverChoice("replace");
          }}
          onRemove={() => {
            setCover([]);
            setCoverChoice(blog?.coverUrl ? "remove" : "keep");
          }}
          onRestore={() => setCoverChoice("keep")}
          onUploading={setUploading}
          upload={upload}
        />

        {/* The story, in the reading column of the published post. */}
        <section className="bw-section bw-story" aria-labelledby="bw-story">
          <div className="bw-section-head">
            <p className="blog-eyebrow">Mô tả</p>
            <h2 id="bw-story">Câu chuyện của chuyến đi</h2>
          </div>
          <label htmlFor="blog-content" className="sr-only">
            Nội dung (bắt buộc)
          </label>
          <textarea
            id="blog-content"
            className="bw-text"
            rows={12}
            placeholder={
              "Kể về món ăn, quán và trải nghiệm của bạn…\n\nVí dụ: Ngày 1, sáng sớm mình ghé quán bánh cuốn đầu ngõ, bánh mỏng, chả nướng thơm…"
            }
            value={text}
            aria-invalid={!!problems.content}
            aria-describedby="blog-content-help"
            onChange={(event) => setText(event.target.value)}
            suppressHydrationWarning
          />
          <p id="blog-content-help" className="bw-text-help">
            {problems.content ? (
              <span className="bw-error">{problems.content}</span>
            ) : (
              <>
                <span>Để trống một dòng để sang đoạn mới.</span>
                <span className="num">
                  {words} chữ
                  {words > 0 &&
                    ` · khoảng ${Math.max(1, Math.round(words / 200))} phút đọc`}
                </span>
              </>
            )}
          </p>
        </section>

        {/* The roadmap shared with the post: picked from cards, captured when posting. */}
        {!blog && (
          <section className="bw-section" aria-labelledby="bw-trip">
            <div className="bw-section-head">
              <p className="blog-eyebrow">Không bắt buộc</p>
              <h2 id="bw-trip">Lịch ăn đính kèm</h2>
              <p className="blog-line">
                Hệ thống chụp lại lộ trình lúc đăng, nên bài vẫn giữ nguyên khi
                lộ trình gốc thay đổi.
              </p>
            </div>
            <div
              className="bw-trips"
              role="radiogroup"
              aria-labelledby="bw-trip"
            >
              <TripCard
                name="blog-roadmap"
                value=""
                checked={roadmapId === ""}
                onChange={setRoadmapId}
                title="Không đính kèm"
                line="Chỉ đăng câu chuyện và ảnh"
                photo={null}
              />
              {tripChoices.map((trip) => (
                <TripCard
                  key={trip.value}
                  name="blog-roadmap"
                  value={trip.value}
                  checked={roadmapId === trip.value}
                  onChange={setRoadmapId}
                  title={trip.title}
                  line={trip.line}
                  photo={trip.photo}
                />
              ))}
            </div>
            {!tripChoices.length && (
              <p className="blog-line">
                Bạn chưa có lộ trình nào.{" "}
                <Link href="/roadmaps/new">Tạo lộ trình</Link> để chia sẻ kèm
                bài viết.
              </p>
            )}
          </section>
        )}
        {blog && blog.roadmapId !== null && (
          <section className="bw-section" aria-labelledby="bw-trip">
            <div className="bw-section-head">
              <p className="blog-eyebrow">Đang đính kèm</p>
              <h2 id="bw-trip">Lịch ăn đính kèm</h2>
            </div>
            <Choice
              label="Chụp lại lộ trình theo dữ liệu hiện tại"
              checked={refreshSnapshot}
              onChange={setRefreshSnapshot}
            />
          </section>
        )}

        <section className="bw-section" aria-labelledby="bw-photos">
          <div className="bw-section-head">
            <p className="blog-eyebrow">Không bắt buộc</p>
            <h2 id="bw-photos">Ảnh trong bài</h2>
          </div>
          {blog && blog.images.length > 0 && photoChoice === "keep" ? (
            <div className="bw-kept">
              <ul className="bw-kept-grid">
                {blog.images.map((url, index) => (
                  <li key={url}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt={`Ảnh ${index + 1} hiện tại`} />
                  </li>
                ))}
              </ul>
              <div>
                <Button
                  variant="secondary"
                  onClick={() => setPhotoChoice("replace")}
                >
                  Thay toàn bộ ảnh trong bài
                </Button>
              </div>
            </div>
          ) : (
            <ImageAttachments
              label="Ảnh trong bài · Không bắt buộc"
              helper="Tối đa 20 ảnh JPG, PNG hoặc WEBP, mỗi ảnh dưới 5 MB."
              max={maxBlogImages}
              value={photos}
              onChange={setPhotos}
              onUploading={setUploading}
              upload={upload}
              addLabel="Thêm ảnh"
            />
          )}
        </section>

        {/* The dock stays at the bottom of the screen: what is left, and the one action. */}
        <div className="bw-dock">
          <ol className="bw-steps" aria-label="Các phần của bài viết">
            {steps.map((step) => (
              <li
                key={step.label}
                data-done={step.done}
                data-required={step.required}
              >
                <span className="bw-step-mark" aria-hidden="true">
                  {step.done ? "✓" : ""}
                </span>
                {step.label}
                <span className="sr-only">
                  {step.done
                    ? ": đã có"
                    : step.required
                      ? ": bắt buộc, chưa có"
                      : ": không bắt buộc"}
                </span>
              </li>
            ))}
          </ol>
          <p className="bw-dock-state" role="status">
            {uploading
              ? "Đang tải ảnh lên…"
              : missing
                ? `Còn ${missing} phần bắt buộc`
                : dirty
                  ? blog
                    ? "Có thay đổi chưa lưu"
                    : "Sẵn sàng đăng"
                  : blog
                    ? "Chưa có thay đổi"
                    : ""}
          </p>
          <div className="bw-dock-actions">
            <Button variant="secondary" disabled={busy} onClick={leave}>
              Hủy
            </Button>
            <Button type="submit" loading={busy} disabled={uploading}>
              {blog ? "Lưu thay đổi" : "Đăng cẩm nang"}
            </Button>
          </div>
          {failure && (
            <div className="bw-dock-failure">
              <Alert>{failure}</Alert>
            </div>
          )}
        </div>
      </form>
      {exit && (
        <ConfirmDialog
          open
          destructive
          label="Rời trang"
          cancelLabel="Ở lại"
          title="Rời trang khi chưa đăng?"
          onClose={() => setExit(null)}
          onConfirm={() => {
            const target = exit;
            setSaved(true);
            setExit(null);
            router.push(target);
          }}
        >
          <p>Nội dung chưa đăng sẽ bị mất. Ở lại để hoàn thành bài viết.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

/**
 * F-33 Write Blog and F-34 Share My Roadmap (BLOG-04, with `roadmapId`) and F-36 Edit Blog
 * (BLOG-06). New and edited blogs go live at once; `blogId` set means edit.
 */
export function BlogEditorPage({
  blogId,
  roadmapId = null,
  service = blogService,
  roadmaps = roadmapService,
}: {
  blogId?: number;
  roadmapId?: number | null;
  service?: BlogService;
  roadmaps?: RoadmapListService;
}) {
  const [loaded, retry] = useRemote(
    async () => {
      const blog = blogId ? await service.detail(blogId) : null;
      // The roadmap choice is only for a new blog; reading it is best effort.
      const list = blogId
        ? []
        : await roadmaps
            .list(1, 50)
            .then((page) => page.items)
            .catch(() => []);
      return { blog, list };
    },
    String(blogId ?? "new"),
  );
  if (loaded.status === "loading")
    return (
      <div className="blog-page">
        <BlogSkeleton rows={3} />
      </div>
    );
  if (loaded.status === "error") {
    const missing =
      loaded.error instanceof ApiError &&
      (loaded.error.errorCode === "BLOG_NOT_FOUND" ||
        loaded.error.status === 404);
    return (
      <Card
        title={missing ? "Không tìm thấy bài viết" : "Chưa tải được bài viết"}
      >
        {missing ? (
          <p>Bài viết không tồn tại hoặc không còn hiển thị.</p>
        ) : (
          <Alert>{getErrorMessage(loaded.error)}</Alert>
        )}
        <div className="actions">
          {!missing && <Button onClick={retry}>Thử lại</Button>}
          <ActionLink href="/guides/mine" secondary>
            Bài viết của tôi
          </ActionLink>
        </div>
      </Card>
    );
  }
  const { blog, list } = loaded.data;
  if (blog && !blog.isMine)
    return (
      <Card title="Bạn không có bài viết này để chỉnh sửa">
        <p>Chỉ tác giả mới chỉnh sửa được bài viết.</p>
        <ActionLink href="/guides/mine" secondary>
          Bài viết của tôi
        </ActionLink>
      </Card>
    );
  return (
    <EditorForm
      blog={blog}
      initialRoadmapId={roadmapId}
      roadmaps={list}
      service={service}
    />
  );
}
