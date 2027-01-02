import type { Metadata } from "next";
import Link from "next/link";
import { requireMerchant } from "@/auth/session";
import { describeGitHubError, findGitHubToken } from "@/updates/connection";
import { findStoreHost } from "@/updates/host";
import { listNewReleases, type Release } from "@/updates/releases";
import { readHead } from "@/updates/update";
import { isNewer, VERSION } from "@/updates/version";
import styles from "../../admin.module.css";
import { ConnectForm } from "./connect-form";
import { ReleaseNotes } from "./release-notes";
import { UpdateForm } from "./update-form";
import { WaitForUpdate } from "./wait-for-update";

export const metadata: Metadata = { title: "עדכון גרסה" };

// For the Server Actions too. The longest that Vercel's free plan allows.
export const maxDuration = 300;

/** Long after a build on Vercel should have ended. */
const BUILD_MS = 10 * 60 * 1000;

export default async function UpdatePage({ searchParams }: PageProps<"/admin/update">) {
  await requireMerchant();
  const host = findStoreHost();
  const [{ connected, updated }, releases, token] = await Promise.all([
    searchParams,
    listNewReleases(VERSION).catch((error) => {
      console.warn("The new Releases can't be read:", error);
      return undefined;
    }),
    findGitHubToken(),
  ]);

  return (
    <>
      <div className={styles.titleRow}>
        <h1>עדכון גרסה</h1>
      </div>
      <div className={styles.wideForm}>
        {updated && (
          <p role="status" className={styles.notice}>
            העדכון הסתיים, והחנות עובדת עכשיו עם גרסה {VERSION}.
          </p>
        )}
        {connected && token && (
          <p role="status" className={styles.notice}>
            החנות מחוברת ל-GitHub, ומעכשיו אפשר לעדכן אותה מכאן.
          </p>
        )}
        <p>
          הגרסה המותקנת היא <strong>{VERSION}</strong>.{" "}
          {releases?.length === 0 && "זו הגרסה החדשה ביותר."}
        </p>
        {!releases && (
          <p className={styles.warning}>
            לא הצלחנו לבדוק מול GitHub אם יש גרסה חדשה. כדאי לנסות שוב בעוד כמה דקות.
          </p>
        )}
        {releases && <ReleaseNotes releases={releases} />}
        {host.kind === "automatic" && (
          <p>החנות הזו מתעדכנת לבד. כל גרסה חדשה עולה אליה כמה דקות אחרי שהיא יוצאת.</p>
        )}
        {host.kind === "manual" && releases && releases.length > 0 && <ManualUpdate />}
        {host.kind === "repository" &&
          (token ? (
            <Connected {...host} token={token} releases={releases ?? []} />
          ) : (
            <Connect repository={host.repository} />
          ))}
      </div>
    </>
  );
}

function ManualUpdate() {
  return (
    <section className={styles.panel}>
      <h2>איך מעדכנים</h2>
      <p>
        החנות הזו לא יכולה לעדכן את עצמה, ולכן מי שמנהל את השרת צריך לעשות את זה. כדאי{" "}
        <Link href="/admin/backup">להוריד גיבוי</Link> לפני כן. בשרת עם Docker מריצים בתיקייה של
        כלבו:
      </p>
      <pre dir="ltr" className={styles.scroll}>
        git pull{"\n"}docker compose up --build --detach
      </pre>
    </section>
  );
}

function Connect({ repository }: { repository: string }) {
  const [owner, name] = repository.split("/");
  const params = new URLSearchParams({
    name: "Kolbo updates",
    description: `Lets the Store update its own code in ${repository}`,
    target_name: owner!,
    expires_in: "366",
    contents: "write",
  });
  return (
    <section className={styles.panel}>
      <h2>חיבור ל-GitHub</h2>
      <p>
        הקוד של החנות נמצא ב-GitHub, במאגר <bdi dir="ltr">{repository}</bdi>. כדי לעדכן אותו מכאן
        צריך לתת לחנות מפתח, פעם אחת:
      </p>
      <ol>
        <li>
          <a
            href={`https://github.com/settings/personal-access-tokens/new?${params}`}
            target="_blank"
            rel="noreferrer"
          >
            פותחים את העמוד ליצירת מפתח ב-GitHub
          </a>
          . רוב הפרטים כבר מלאים בו.
        </li>
        <li>
          תחת Repository access בוחרים ב-Only select repositories, ואז במאגר{" "}
          <bdi dir="ltr">{name}</bdi>.
        </li>
        <li>לוחצים על Generate token, ומעתיקים את המפתח שמופיע.</li>
        <li>מדביקים אותו כאן.</li>
      </ol>
      <ConnectForm />
      <p className={styles.hint}>
        המפתח נשמר במסד הנתונים של החנות ולא נכנס לקובץ הגיבוי. הוא תקף לשנה, ואפשר לבטל אותו
        ב-GitHub בכל רגע.
      </p>
    </section>
  );
}

async function Connected(props: {
  repository: string;
  branch: string;
  token: string;
  releases: Release[];
}) {
  const { repository, releases } = props;
  let head;
  try {
    head = await readHead(props);
  } catch (error) {
    console.error("The Store's repository can't be read:", error);
    return (
      <>
        <p role="alert" className={styles.error}>
          {describeGitHubError(error, repository)}
        </p>
        <Connect repository={repository} />
      </>
    );
  }
  const isOnItsWay = isNewer(head.version, VERSION);
  const until = head.committedAt.getTime() + BUILD_MS;
  const isLate = isOnItsWay && isPast(until);
  // After an update that didn't go live, a later Release can still fix it.
  const next = releases.find(({ version }) => isNewer(version, head.version));

  return (
    <>
      {isOnItsWay && !isLate && <WaitForUpdate from={VERSION} to={head.version} until={until} />}
      {isLate && (
        <p role="alert" className={styles.error}>
          <strong>העדכון לגרסה {head.version} לא עלה לאוויר.</strong> החנות ממשיכה לעבוד עם הגרסה
          הקודמת. הסיבה מופיעה{" "}
          <a href="https://vercel.com/dashboard" target="_blank" rel="noreferrer">
            ב-Vercel
          </a>
          , תחת Deployments, ומשם אפשר גם לנסות שוב עם Redeploy.
        </p>
      )}
      {next && (!isOnItsWay || isLate) && (
        <>
          <p>
            כדאי <Link href="/admin/backup">להוריד גיבוי</Link> לפני העדכון. הוא לוקח בדרך כלל דקה
            או שתיים, והחנות ממשיכה לעבוד בינתיים.
          </p>
          <UpdateForm version={next.version} />
        </>
      )}
      <p className={styles.hint}>
        החנות מחוברת למאגר <bdi dir="ltr">{repository}</bdi> ב-GitHub.{" "}
        <Link href="/admin/update/disconnect">ניתוק</Link>
      </p>
    </>
  );
}

const isPast = (time: number) => time < Date.now();
