"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Avatar } from "@/components/ui/primitives";
import { blogHref } from "@/features/blogs/blog-cards";
import { CommentIcon, HeartIcon } from "@/features/blogs/blog-icons";
import {
  blogDate,
  blogFiltersHref,
  htmlToText,
  mealLabels,
} from "@/features/blogs/blog-rules";
import { blogService, type BlogService } from "@/features/blogs/blog-service";
import type { BlogCardDto, BlogDetailDto } from "@/features/blogs/blog-types";
import { vnd } from "@/features/explore/explore-rules";
import { useRemote } from "@/features/explore/use-remote";
import "@/features/blogs/blogs.css";

/** How many guides the homepage lists before "Xem thêm". */
export const homeGuideCount = 4;

/** Characters of the story the reader shows before "Đọc tiếp". */
const previewLength = 900;

/** The full guide list, sorted the same way (likes plus comments, highest first). */
const moreHref = blogFiltersHref({
  q: "",
  sort: "popular",
  hasRoadmap: false,
  page: 1,
});

/**
 * The opening paragraphs of a guide, as plain text, cut at a word near `previewLength`.
 * `cut` says whether there is more to read on the guide's page.
 */
export function guidePreview(content: string, length = previewLength) {
  const text = htmlToText(content);
  if (text.length <= length)
    return { paragraphs: text.split(/\n{2,}/), cut: false };
  const end = text.lastIndexOf(" ", length);
  const shown = `${text.slice(0, end > length * 0.6 ? end : length).trimEnd()}…`;
  return { paragraphs: shown.split(/\n{2,}/), cut: true };
}

function Counts({ blog }: { blog: BlogCardDto }) {
  return (
    <span className="blog-counts">
      <span aria-label={`${blog.likeCount} lượt thích`}>
        <HeartIcon />
        {blog.likeCount}
      </span>
      <span aria-label={`${blog.commentCount} bình luận`}>
        <CommentIcon />
        {blog.commentCount}
      </span>
    </span>
  );
}

/** The guide being read: its cover, title, author, opening paragraphs and its roadmap. */
function GuideReader({
  blog,
  detail,
}: {
  blog: BlogCardDto;
  detail: BlogDetailDto | "loading" | "error";
}) {
  const preview =
    typeof detail === "object" ? guidePreview(detail.content) : null;
  const trip = typeof detail === "object" ? detail.roadmapSnapshot : null;
  return (
    <article className="hp-reader" aria-labelledby="hp-reader-title">
      {blog.coverUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="hp-reader-cover" src={blog.coverUrl} alt="" />
      )}
      <div className="hp-reader-body">
        <h3 id="hp-reader-title" className="hp-reader-title">
          {blog.title}
        </h3>
        <p className="hp-reader-byline">
          <Avatar
            name={blog.author.displayName}
            image={blog.author.avatarUrl}
          />
          <strong>{blog.author.displayName}</strong>
          <span aria-hidden>·</span>
          <span>{blogDate(blog.publishedAt)}</span>
          <Counts blog={blog} />
        </p>
        {detail === "loading" && (
          <div className="hp-reader-lines" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </div>
        )}
        {detail === "error" && (
          // Without the full story, the list's own excerpt still says what it is about.
          <p className="hp-reader-text">{blog.excerpt}</p>
        )}
        {preview && (
          <div className="hp-reader-text" data-cut={preview.cut}>
            {preview.paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        )}
        {trip && (
          <section className="hp-reader-trip" aria-label="Lịch ăn đính kèm">
            <p className="hp-reader-trip-head">
              <strong>{trip.title}</strong>
              <span>
                {trip.numDays} ngày ·{" "}
                {trip.days.reduce((sum, day) => sum + day.items.length, 0)} món
                · {vnd(trip.totalCost)}
              </span>
            </p>
            <ol className="hp-reader-days">
              {trip.days.slice(0, 3).map((day) => (
                <li key={day.dayNumber}>
                  <span className="hp-reader-day">Ngày {day.dayNumber}</span>
                  <span>
                    {day.items
                      .map(
                        (item) =>
                          `${mealLabels[item.mealSlot] ?? item.mealSlot}: ${item.dishName}`,
                      )
                      .join(" · ")}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}
        <Link
          href={blogHref(blog.id)}
          prefetch={false}
          className="hp-action hp-reader-more"
        >
          Đọc tiếp bài viết
        </Link>
      </div>
    </article>
  );
}

/**
 * The most engaged public guides (BLOG-01, `sort=popular`: likes plus comments) with a
 * reader beside them: pick a guide on the left, read its opening and its roadmap on the
 * right (BLOG-03), then open the full guide. Read in the browser so the rest of the
 * homepage never waits on them; if they cannot be read, only the link to the list stays.
 */
export function HomePopularGuides({
  service = blogService,
}: {
  service?: BlogService;
}) {
  const [loaded] = useRemote(
    () => service.list({ sort: "popular", page: 1, pageSize: homeGuideCount }),
    "home-popular-guides",
  );
  const guides = loaded.status === "ready" ? loaded.data.items : [];
  const [chosenId, setChosenId] = useState<number | null>(null);
  const chosen = guides.find((blog) => blog.id === chosenId) ?? guides[0];
  // Each guide's full text is read once, the first time it is opened.
  const [details, setDetails] = useState<
    Record<number, BlogDetailDto | "error">
  >({});
  const chosenKey = chosen?.id;
  const known = chosenKey !== undefined && chosenKey in details;
  useEffect(() => {
    if (chosenKey === undefined || known) return;
    let ignore = false;
    service
      .detail(chosenKey)
      .then((detail) => {
        if (!ignore) setDetails((all) => ({ ...all, [chosenKey]: detail }));
      })
      .catch(() => {
        if (!ignore) setDetails((all) => ({ ...all, [chosenKey]: "error" }));
      });
    return () => {
      ignore = true;
    };
  }, [chosenKey, known, service]);

  return (
    <div className="hp-guides">
      {loaded.status === "loading" && (
        <div className="hp-guides-shelf" aria-hidden="true">
          <div className="hp-guide-skeleton hp-guide-skeleton-list" />
          <div className="hp-guide-skeleton" />
        </div>
      )}
      {chosen && (
        <div className="hp-guides-shelf">
          <div className="hp-guides-side">
            <ul
              className="hp-guides-list"
              aria-label="Cẩm nang được quan tâm nhất"
            >
              {guides.map((blog) => (
                <li key={blog.id}>
                  <button
                    type="button"
                    className="hp-guide-pick"
                    aria-pressed={blog.id === chosen.id}
                    onClick={() => setChosenId(blog.id)}
                  >
                    {blog.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={blog.coverUrl} alt="" />
                    ) : (
                      <span
                        className="hp-guide-pick-initial"
                        aria-hidden="true"
                      >
                        {blog.title.trim().charAt(0).toUpperCase()}
                      </span>
                    )}
                    <span className="hp-guide-pick-text">
                      <strong>{blog.title}</strong>
                      <span>
                        {blog.author.displayName} · {blog.likeCount} lượt thích
                        · {blog.commentCount} bình luận
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {/* The rest of the guides, right under the ones listed here. */}
            <Link
              href={moreHref}
              prefetch={false}
              className="hp-action hp-action-light hp-guides-more-link"
            >
              Xem thêm cẩm nang
            </Link>
          </div>
          <GuideReader
            key={chosen.id}
            blog={chosen}
            detail={details[chosen.id] ?? "loading"}
          />
        </div>
      )}
      {loaded.status === "ready" && guides.length === 0 && (
        <p className="hp-guides-empty">
          Chưa có bài cẩm nang nào. Hãy là người đầu tiên kể lại chuyến đi của
          mình.
        </p>
      )}
      {/* Without the list (still loading, empty or unreadable) the link stands alone. */}
      {!chosen && (
        <div className="hp-guides-more">
          <Link
            href={moreHref}
            prefetch={false}
            className="hp-action hp-action-light"
          >
            Xem thêm cẩm nang
          </Link>
        </div>
      )}
    </div>
  );
}
