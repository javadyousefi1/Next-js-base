"use client";

import { ChevronsLeftRight } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";

import { useLookPreview } from "../hooks/use-look-preview";

import styles from "./studio-landing.module.css";

const looks = {
  olive: { before: "/landing/garment.webp", after: "/landing/editorial.webp", label: "olive" },
  cream: { before: "/landing/cream-flat.webp", after: "/landing/cream-worn.webp", label: "cream" },
} as const;

export function LookPreview() {
  const t = useTranslations("Landing");
  const { look, setLook, position, setPosition } = useLookPreview();
  const selected = looks[look];

  return (
    <div className={styles.preview}>
      <div className={styles.previewBar}>
        <div>
          <h3>{t("chooseSample")}</h3>
          <p>{t("concept")}</p>
        </div>
        <div className={styles.lookOptions}>
          <button type="button" aria-pressed={look === "olive"} onClick={() => setLook("olive")}>
            <span className={styles.lookThumbnail}>
              <Image src={looks.olive.before} alt="" fill sizes="86px" />
            </span>
            {t("olive")}
          </button>
          <button type="button" aria-pressed={look === "cream"} onClick={() => setLook("cream")}>
            <span className={styles.lookThumbnail}>
              <Image src={looks.cream.before} alt="" fill sizes="86px" />
            </span>
            {t("cream")}
          </button>
        </div>
      </div>
      <div className={styles.comparison} dir="ltr">
        <Image src={selected.after} alt={t("styled")} fill sizes="(max-width: 800px) 94vw, 850px" />
        <div className={styles.before} style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}>
          <Image
            src={selected.before}
            alt={t("original")}
            fill
            sizes="(max-width: 800px) 94vw, 850px"
          />
        </div>
        <span className={styles.beforeLabel}>{t("original")}</span>
        <span className={styles.afterLabel}>{t("styled")}</span>
        <span className={styles.divider} style={{ left: `${position}%` }} aria-hidden>
          <span>
            <ChevronsLeftRight size={22} />
          </span>
        </span>
        <input
          className={styles.range}
          type="range"
          min="5"
          max="95"
          value={position}
          aria-label={t("slider")}
          onChange={(event) => setPosition(event.currentTarget.valueAsNumber)}
        />
      </div>
    </div>
  );
}
