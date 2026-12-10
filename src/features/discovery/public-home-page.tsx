import Image from "next/image";
import Link from "next/link";
import { AccountMenu } from "@/components/site/account-menu";
import { navigationFor } from "@/components/site/navigation";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { SiteNav } from "@/components/site/site-nav";
import type { AuthUserDto } from "@/features/auth/types";
import { HomeReveal } from "./home-reveal";
import { HomeRoadmapStart } from "./home-roadmap-start";
import "./public-home.css";

/** One stage of how ANGI works: a verb over a photograph, with a piece of the product. */
interface HomeStage {
  id: string;
  verb: string;
  text: string;
  photo: { src: string; alt: string };
}

const stages: readonly HomeStage[] = [
  {
    id: "nem",
    verb: "Nếm",
    text: "Trả lời vài câu về khẩu vị. Mỗi lần bạn thích hay không thích một món, ANGI chỉnh lại gu của bạn, nên gợi ý sát dần theo thời gian.",
    photo: {
      src: "/assets/figma/roll-3.png",
      alt: "Đĩa cơm tấm với sườn nướng, trứng ốp la, dưa leo và đồ chua",
    },
  },
  {
    id: "xep",
    verb: "Xếp",
    text: "Chọn điểm đến và số ngày. ANGI gom những quán gần nhau vào từng ngày, chia theo bữa, và tính quãng đường, thời gian đi giữa các điểm.",
    photo: {
      src: "/assets/figma/roll-2.png",
      alt: "Bún thịt nướng với rau xanh, đồ chua và lạc rang",
    },
  },
  {
    id: "hoi",
    verb: "Hỏi",
    text: "Kể cho trợ lý AI nơi bạn đến, mấy ngày, bao nhiêu tiền. Trợ lý chỉ chọn món có thật trong danh mục và chỉ lưu khi bạn đồng ý.",
    photo: {
      src: "/assets/figma/roll-4.png",
      alt: "Bánh cuốn nhân thịt với hành phi, chả lụa, rau thơm và nước chấm",
    },
  },
  {
    id: "di",
    verb: "Đi",
    text: "Quán do chính chủ quán cập nhật thực đơn và được kiểm duyệt viên xác minh. Đi xong, viết cẩm nang để chia sẻ lộ trình cho người sau.",
    photo: {
      src: "/assets/figma/restaurant.png",
      alt: "Không gian một quán ăn",
    },
  },
];

/**
 * Three photos beside the community section, chosen by the owner. `focus` is the
 * object-position that keeps the subject in the square crop.
 */
const communityPhotos = [
  {
    src: "/assets/community/am-thuc-ha-noi.jpg",
    alt: "Tranh minh họa tinh hoa ẩm thực Hà Nội với phở, bánh cuốn và chợ Đồng Xuân",
    focus: "72% 50%",
  },
  {
    src: "/assets/community/pho-co.jpg",
    alt: "Một con phố cổ Hà Nội rợp cờ đỏ",
    focus: "50% 45%",
  },
  {
    src: "/assets/community/pho-bo.jpg",
    alt: "Bát phở bò trên bàn gỗ, bên cạnh quẩy và hoa giấy",
    focus: "50% 50%",
  },
] as const;

/** The four features listed under the hero, each linking to its stage below. */
const features: readonly {
  id: string;
  title: string;
  line: string;
  photo: string | null;
}[] = [
  {
    id: "nem",
    title: "Gợi ý theo khẩu vị",
    line: "Học gu của bạn từ khảo sát và mỗi lượt thích, không thích.",
    photo: "/assets/figma/dish-1.png",
  },
  {
    id: "xep",
    title: "Lộ trình từng ngày",
    line: "Gom quán gần nhau theo bữa, có quãng đường và thời gian đi.",
    photo: "/assets/figma/roadmap-map.png",
  },
  {
    id: "hoi",
    title: "Trợ lý AI",
    line: "Lên kế hoạch qua trò chuyện, chỉ dùng món có trong danh mục.",
    photo: null,
  },
  {
    id: "di",
    title: "Quán đã xác minh",
    line: "Thực đơn do chủ quán cập nhật, được kiểm duyệt viên duyệt.",
    photo: "/assets/figma/restaurant.png",
  },
];

/**
 * The piece of the product each stage shows, drawn as the app draws it (`data-ui`). The
 * values are labelled examples; nothing here is read from or written to the backend.
 */
function StageFragment({ id }: { id: string }) {
  if (id === "nem")
    return (
      <div className="hp-ui" data-ui aria-label="Ví dụ hồ sơ khẩu vị">
        <p className="hp-ui-title">Gu của bạn</p>
        <ul className="hp-ui-tags">
          <li data-on="true">Đậm đà</li>
          <li data-on="true">Cay vừa</li>
          <li>Thanh nhẹ</li>
          <li data-on="true">Món nước</li>
          <li>Ngọt</li>
        </ul>
        <div className="hp-ui-vote">
          <span>Bún bò Huế</span>
          <span className="hp-ui-vote-buttons">
            <span data-on="true">Thích</span>
            <span>Không thích</span>
          </span>
        </div>
        <p className="hp-ui-note">Ví dụ minh họa</p>
      </div>
    );
  if (id === "xep")
    return (
      <div className="hp-ui" data-ui aria-label="Ví dụ một ngày trong lộ trình">
        <p className="hp-ui-title">Ngày 1</p>
        <ol className="hp-ui-day">
          <li>
            <span className="hp-ui-slot">Sáng</span>
            <span>Bánh cuốn chả nướng</span>
          </li>
          <li className="hp-ui-leg">1,2 km · khoảng 6 phút đi xe máy</li>
          <li>
            <span className="hp-ui-slot">Trưa</span>
            <span>Bún chả</span>
          </li>
          <li className="hp-ui-leg">0,8 km · khoảng 4 phút đi xe máy</li>
          <li>
            <span className="hp-ui-slot">Tối</span>
            <span>Phở bò</span>
          </li>
        </ol>
        <p className="hp-ui-note">Ví dụ minh họa</p>
      </div>
    );
  if (id === "hoi")
    return (
      <div
        className="hp-ui"
        data-ui
        aria-label="Ví dụ trò chuyện với trợ lý AI"
      >
        <p className="hp-ui-title">Trợ lý món ăn</p>
        <p className="hp-ui-bubble" data-from="me">
          3 ngày ở Hà Nội, khoảng 1 triệu, mình thích ăn cay.
        </p>
        <p className="hp-ui-bubble">
          Mình đã xếp 3 ngày với 9 món trong danh mục, ước tính 940.000 đ. Bạn
          muốn lưu vào lộ trình không?
        </p>
        <span className="hp-ui-actions">
          <span data-on="true">Lưu lộ trình</span>
          <span>Sửa tiếp</span>
        </span>
        <p className="hp-ui-note">Ví dụ minh họa</p>
      </div>
    );
  return (
    <div className="hp-ui" data-ui aria-label="Ví dụ quán đã xác minh">
      <p className="hp-ui-title">Quán đã xác minh</p>
      <p className="hp-ui-place">
        <strong>Quán phở đầu ngõ</strong>
        <span>Thực đơn do chủ quán cập nhật</span>
      </p>
      <p className="hp-ui-verified">Đã được kiểm duyệt viên xác minh</p>
      <p className="hp-ui-note">Ví dụ minh họa</p>
    </div>
  );
}

/**
 * Public homepage. The page asks ANGI's own question, "Hôm nay ăn gì?", and answers it at
 * four scales: the real quick planner (RM-01) right under the question, then what ANGI
 * does, how it works in four verbs, the dish roll, and a closing choice. Examples inside
 * the stage fragments are labelled; every link goes to a real route.
 */
export function PublicHomePage({ user = null }: { user?: AuthUserDto | null }) {
  // The same header items as the Traveler pages (`PublicShell` / `AppShell`).
  const menu = navigationFor(user?.role ?? null);
  return (
    <div className="home-page hp">
      <a className="skip-link" href="#noi-dung">
        Đến nội dung chính
      </a>
      <SiteHeader
        nav={menu && <SiteNav items={menu.items} label={menu.label} />}
      >
        {user ? (
          <AccountMenu user={user} />
        ) : (
          <>
            <Link
              href="/login"
              prefetch={false}
              className="button button-secondary"
            >
              Đăng nhập
            </Link>
            <Link
              href="/register"
              prefetch={false}
              className="button button-primary site-join"
            >
              Tham gia ANGI
            </Link>
          </>
        )}
      </SiteHeader>
      <HomeReveal />
      <main id="noi-dung" tabIndex={-1}>
        {/* The real planner (RM-01), with the dotted route running behind it. */}
        <HomeRoadmapStart role={user?.role ?? null} />

        {/* What ANGI does: the promise on the left, the four features on the right, each a
            way into its own stage below. */}
        <section className="hp-says" aria-labelledby="hp-says-title">
          <div className="hp-says-lead" data-reveal>
            <h2 id="hp-says-title" className="hp-says-title">
              ANGI có thể giúp bạn
            </h2>
            <p>
              Từ bữa sáng đầu tiên đến quán cuối cùng trước khi về, ANGI lo phần
              ăn gì, ăn ở đâu, đi thế nào. Bắt đầu bằng bài khảo sát khẩu vị
              ngắn để gợi ý theo gu bạn ngay từ lần đầu.
            </p>
            <Link href="/survey" prefetch={false} className="hp-action">
              Làm khảo sát khẩu vị
            </Link>
          </div>
          <ul className="hp-features">
            {features.map((feature) => (
              <li key={feature.id} data-reveal>
                <a href={`#hp-${feature.id}`} className="hp-feature">
                  <span className="hp-feature-thumb" data-ai={!feature.photo}>
                    {feature.photo ? (
                      <Image src={feature.photo} alt="" fill sizes="88px" />
                    ) : (
                      // The assistant has no photo: a tiny chat, a question and a reply on its way.
                      <span className="hp-ai-chat" aria-hidden="true">
                        <span className="hp-ai-ask">Ăn gì?</span>
                        <span className="hp-ai-reply">
                          <span className="hp-ai-spark">✦</span>
                          <span className="hp-ai-dots">
                            <span />
                            <span />
                            <span />
                          </span>
                        </span>
                      </span>
                    )}
                  </span>
                  <span className="hp-feature-text">
                    <strong>{feature.title}</strong>
                    <span>{feature.line}</span>
                  </span>
                  <span className="hp-feature-go" aria-hidden="true">
                    →
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        {/* How it works in four verbs: the dish on one half, the verb and the product on the other. */}
        <section className="hp-stages" aria-label="ANGI hoạt động thế nào">
          {stages.map((stage) => (
            <article
              key={stage.id}
              id={`hp-${stage.id}`}
              className="hp-stage"
              aria-labelledby={`hp-${stage.id}-verb`}
            >
              <figure className="hp-stage-photo">
                <Image
                  src={stage.photo.src}
                  alt={stage.photo.alt}
                  fill
                  sizes="(max-width: 860px) 100vw, 50vw"
                />
              </figure>
              <div className="hp-stage-body">
                <h2
                  id={`hp-${stage.id}-verb`}
                  className="hp-stage-verb"
                  data-reveal
                >
                  {stage.verb}
                </h2>
                <p className="hp-stage-text" data-reveal>
                  {stage.text}
                </p>
                <div className="hp-stage-ui" data-reveal>
                  <StageFragment id={stage.id} />
                </div>
              </div>
            </article>
          ))}
        </section>

        {/* The dish roll: prints dropped on the question it answers. */}
        <section className="hp-roll" aria-labelledby="hp-roll-title">
          <h2 id="hp-roll-title" className="hp-roll-title">
            <span>Chưa biết</span>
            <span>ăn gì?</span>
          </h2>
          <figure className="hp-print hp-print-a" data-reveal>
            <Image
              src="/assets/figma/dish-0.png"
              alt="Bát phở bò với hành, rau thơm và đĩa giá bên cạnh"
              fill
              sizes="(max-width: 700px) 52vw, 26vw"
            />
          </figure>
          <figure className="hp-print hp-print-b" data-reveal>
            <Image
              src="/assets/figma/dish-2.png"
              alt="Chả nướng trong bát nước chấm, ăn cùng bún trắng và rau sống"
              fill
              sizes="(max-width: 700px) 52vw, 26vw"
            />
          </figure>
          <div className="hp-roll-foot">
            <p>Bấm quay, ANGI chọn giúp một món hợp gu cho bữa tới.</p>
            <Link href="/roll" prefetch={false} className="hp-action">
              Quay một món
            </Link>
          </div>
        </section>

        {/* The community: the guides other travellers wrote after their trips. */}
        <section className="hp-close" aria-labelledby="hp-close-title">
          <div className="hp-close-copy" data-reveal>
            <h2 id="hp-close-title" className="hp-close-title">
              <span>Người đi trước</span>
              <span>đã ăn gì?</span>
            </h2>
            <p className="hp-close-note">
              Đọc cẩm nang thành viên ANGI viết sau mỗi chuyến đi, kèm lộ trình
              họ đã ăn theo từng ngày. Tìm cảm hứng cho chuyến của bạn, rồi kể
              lại chuyến đi của chính mình.
            </p>
            <div className="hp-close-choice">
              <Link
                href="/guides"
                prefetch={false}
                className="hp-action hp-action-light"
              >
                Khám phá cẩm nang
              </Link>
              <Link
                href="/guides/new"
                prefetch={false}
                className="hp-action hp-action-ghost"
              >
                Viết cẩm nang của bạn
              </Link>
            </div>
          </div>
          {/* Three photos, tilted like prints laid on a table. */}
          <ul className="hp-cities">
            {communityPhotos.map((photo) => (
              <li key={photo.src} className="hp-city" data-reveal>
                <figure>
                  <Image
                    src={photo.src}
                    alt={photo.alt}
                    fill
                    sizes="(max-width: 860px) 30vw, 16vw"
                    style={{ objectPosition: photo.focus }}
                  />
                </figure>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <SiteFooter
        role={user?.role ?? null}
        links={[
          { href: "/dishes", label: "Tất cả món ăn" },
          { href: "/restaurants", label: "Quán ăn" },
          { href: "/guides", label: "Cẩm nang ẩm thực" },
          { href: "/roll", label: "Hôm nay ăn gì?" },
          user
            ? { href: "/account", label: "Tài khoản của tôi" }
            : { href: "/login", label: "Dành cho chủ nhà hàng" },
        ]}
      />
    </div>
  );
}
