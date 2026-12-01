import { Badge } from "@repo/ui/components/badge";
import { buttonVariants } from "@repo/ui/components/button";
import { Card } from "@repo/ui/components/card";
import {
  ArrowDown,
  ArrowUpRight,
  Images,
  LockKeyhole,
  ScanLine,
  SlidersHorizontal,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";

import { ROUTES } from "@/config/routes";
import { Link } from "@/i18n/navigation";

import { LookPreview } from "./look-preview";

import styles from "./studio-landing.module.css";

const steps = [
  { title: "upload", text: "uploadText", icon: Images },
  { title: "select", text: "selectText", icon: SlidersHorizontal },
  { title: "compare", text: "compareText", icon: ScanLine },
] as const;

const questions = [
  { title: "privacyQ", text: "privacyA" },
  { title: "processingQ", text: "processingA" },
  { title: "inputQ", text: "inputA" },
  { title: "originalQ", text: "originalA" },
] as const;

export function StudioLanding() {
  const t = useTranslations("Landing");

  return (
    <div className={styles.site}>
      <div className={styles.dark}>
        <header className={styles.header}>
          <Link href={ROUTES.landing} className={styles.brand}>
            <span className={styles.mark} aria-hidden>
              R.
            </span>
            {t("brand")}
          </Link>
          <nav className={styles.nav}>
            <a href="#examples">{t("examples")}</a>
            <a href="#workflow">{t("workflow")}</a>
            <a href="#faq">{t("faq")}</a>
          </nav>
          <Link
            href={ROUTES.login}
            className={buttonVariants({ variant: "outline", size: "lg", className: styles.login })}
          >
            {t("login")}
            <ArrowUpRight size={16} aria-hidden />
          </Link>
        </header>

        <section className={styles.hero} aria-labelledby="studio-title">
          <div className={styles.heroContent}>
            <Badge variant="outline" className={styles.eyebrow}>
              {t("eyebrow")}
            </Badge>
            <h1 id="studio-title">
              {t("title")}
              <br />
              <em>{t("accent")}</em>
            </h1>
            <p className={styles.intro}>{t("intro")}</p>
            <div className={styles.actions}>
              <Link
                href={ROUTES.login}
                className={buttonVariants({
                  variant: "default",
                  size: "lg",
                  className: styles.primary,
                })}
              >
                {t("primary")}
                <ArrowUpRight size={17} aria-hidden />
              </Link>
              <a
                href="#examples"
                className={buttonVariants({
                  variant: "ghost",
                  size: "lg",
                  className: styles.ghost,
                })}
              >
                {t("secondary")}
                <ArrowDown size={16} aria-hidden />
              </a>
            </div>
          </div>
          <figure className={styles.heroImages}>
            <div className={styles.heroLead}>
              <Image
                src="/landing/cream-worn.webp"
                alt={t("creamWornAlt")}
                fill
                sizes="(max-width: 700px) 90vw, 46vw"
                preload
              />
              <span className={styles.heroCaption}>{t("styled")}</span>
            </div>
            <div className={styles.heroSide}>
              <Image
                src="/landing/cream-flat.webp"
                alt={t("creamFlatAlt")}
                fill
                sizes="(max-width: 700px) 30vw, 160px"
              />
              <span>{t("original")}</span>
            </div>
            <figcaption>{t("concept")}</figcaption>
          </figure>
        </section>
      </div>

      <main>
        <section className={styles.examples} id="examples">
          <div className={styles.sectionHead}>
            <h2>{t("showcaseTitle")}</h2>
            <p>{t("showcaseText")}</p>
          </div>
          <LookPreview />
        </section>

        <aside className={styles.assurance} aria-label={t("privacyTitle")}>
          <LockKeyhole size={24} strokeWidth={1.5} aria-hidden />
          <div>
            <h2>{t("privacyTitle")}</h2>
            <p>{t("privacyText")}</p>
          </div>
          <a href="#faq">
            {t("faq")}
            <ArrowDown size={15} aria-hidden />
          </a>
        </aside>

        <section className={styles.workflow} id="workflow">
          <div className={styles.workflowPhoto}>
            <Image
              src="/landing/cream-worn.webp"
              alt={t("creamWornAlt")}
              fill
              sizes="(max-width: 780px) 92vw, 42vw"
            />
          </div>
          <Card className={styles.flowCopy}>
            <h2>{t("workflowTitle")}</h2>
            <div className={styles.steps}>
              {steps.map(({ title, text, icon: Icon }) => (
                <article className={styles.step} key={title}>
                  <Icon size={22} strokeWidth={1.5} aria-hidden />
                  <div>
                    <h3>{t(title)}</h3>
                    <p>{t(text)}</p>
                  </div>
                </article>
              ))}
            </div>
          </Card>
        </section>

        <section className={styles.contactSheet} id="shot-list">
          <div className={styles.sectionHead}>
            <h2>{t("shotsTitle")}</h2>
            <p>{t("shotsText")}</p>
          </div>
          <div className={styles.frames}>
            {(["silhouette", "lapel", "cut"] as const).map((shot) => (
              <figure key={shot} className={styles[shot]}>
                <div>
                  <Image
                    src={shot === "cut" ? "/landing/cream-flat.webp" : "/landing/cream-worn.webp"}
                    fill
                    sizes="(max-width: 650px) 90vw, 38vw"
                    alt={t(shot)}
                  />
                </div>
                <figcaption>
                  <strong>{t(shot)}</strong>
                  <p>{t(`${shot}Text`)}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
        <section className={styles.output} aria-labelledby="output-title">
          <div className={styles.sectionHead}>
            <h2 id="output-title">{t("outputsTitle")}</h2>
            <p>{t("outputsText")}</p>
          </div>
          <div className={styles.outputGrid}>
            <figure>
              <div>
                <Image
                  src="/landing/editorial.webp"
                  alt={t("styledAlt")}
                  fill
                  sizes="(max-width: 600px) 46vw, 33vw"
                />
              </div>
              <figcaption>
                <strong>{t("store")}</strong>
                <span>{t("storeUse")}</span>
              </figcaption>
            </figure>
            <figure>
              <div>
                <Image
                  src="/landing/noir.webp"
                  alt={t("campaignAlt")}
                  fill
                  sizes="(max-width: 600px) 46vw, 33vw"
                />
              </div>
              <figcaption>
                <strong>{t("campaign")}</strong>
                <span>{t("campaignUse")}</span>
              </figcaption>
            </figure>
            <figure>
              <div>
                <Image
                  src="/landing/cream-flat.webp"
                  alt={t("creamFlatAlt")}
                  fill
                  sizes="(max-width: 600px) 92vw, 33vw"
                />
              </div>
              <figcaption>
                <strong>{t("catalog")}</strong>
                <span>{t("catalogUse")}</span>
              </figcaption>
            </figure>
          </div>
        </section>

        <section className={styles.brief}>
          <div>
            <h2>{t("briefTitle")}</h2>
            <p>{t("briefIntro")}</p>
          </div>
          <div>
            {(["boutique", "social", "wholesale"] as const).map((use) => (
              <details key={use} className={styles.question} open={use === "boutique"}>
                <summary>{t(use)}</summary>
                <p>{t(`${use}Text`)}</p>
              </details>
            ))}
          </div>
        </section>
        <section className={styles.startGuide}>
          <Image
            src="/landing/garment.webp"
            width={400}
            height={480}
            sizes="(max-width: 650px) 80vw, 32vw"
            alt={t("guideAlt")}
          />
          <div>
            <h2>{t("guideTitle")}</h2>
            <ul>
              {(["lightTip", "angleTip", "fitTip"] as const).map((tip) => (
                <li key={tip}>{t(tip)}</li>
              ))}
            </ul>
            <Link
              href={ROUTES.login}
              className={buttonVariants({
                variant: "default",
                size: "lg",
                className: styles.primary,
              })}
            >
              {t("guideAction")} <ArrowUpRight size={17} aria-hidden />
            </Link>
          </div>
        </section>
        <section className={styles.faq} id="faq">
          <h2>{t("faq")}</h2>
          <div>
            {questions.map(({ title, text }) => (
              <details className={styles.question} key={title}>
                <summary>{t(title)}</summary>
                <p>{t(text)}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div>
          <h2>{t("finalTitle")}</h2>
          <p>{t("finalText")}</p>
        </div>
        <Link
          href={ROUTES.login}
          className={buttonVariants({ variant: "default", size: "lg", className: styles.primary })}
        >
          {t("primary")}
          <ArrowUpRight size={18} aria-hidden />
        </Link>
      </footer>
    </div>
  );
}
