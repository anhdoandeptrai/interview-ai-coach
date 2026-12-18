import { useLocale } from "@cas/common-ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cas/common-ui/shadcn";
import {
  AiBrain01Icon,
  Analytics01Icon,
  Briefcase01Icon,
  CheckmarkCircle01Icon,
  Mic01Icon,
  UserGroupIcon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useState, type PropsWithChildren } from "react";

type Translate = (key: string) => string;

/** Interview-owned branding and introduction; controls come directly from CAS. */
export function AuthPresentation({
  children,
  portalLabel,
  t,
}: PropsWithChildren<{ portalLabel: string; t: Translate }>) {
  const { locale, pendingLocale, changeLanguage } = useLocale();
  const language = locale.startsWith("vi") ? "vi-VN" : "en-US";
  return (
    <main className="interview-auth-page">
      <header className="interview-auth-header">
        <div className="interview-auth-brand">
          <img src="/brand/logo-horizontal.png" alt={t("web-ui-009")} />
          <div>
            <strong>Interview AI Coach</strong>
            <span>{portalLabel}</span>
          </div>
        </div>
        <Select
          value={language}
          onValueChange={(value) => {
            void changeLanguage(value).catch(() => undefined);
          }}
        >
          <SelectTrigger
            className="interview-auth-language"
            aria-label={t("auth-language")}
            disabled={Boolean(pendingLocale)}
            aria-busy={Boolean(pendingLocale)}
          >
            <SelectValue>
              <span className="interview-language-option">
                <LanguageFlag vietnamese={language === "vi-VN"} />
                <span>{language === "vi-VN" ? "VI" : "EN"}</span>
              </span>
            </SelectValue>
          </SelectTrigger>
          <SelectContent align="end">
            <SelectItem value="vi-VN">
              <span className="interview-language-option">
                <LanguageFlag vietnamese />
                <span>Tiếng Việt</span>
              </span>
            </SelectItem>
            <SelectItem value="en-US">
              <span className="interview-language-option">
                <LanguageFlag vietnamese={false} />
                <span>English</span>
              </span>
            </SelectItem>
          </SelectContent>
        </Select>
      </header>
      <div className="interview-auth-columns">
        <section className="interview-auth-form-panel" aria-label={portalLabel}>
          {children}
        </section>
        <aside
          className="interview-auth-introduction"
          aria-label={t("auth-system-introduction")}
        >
          <InterviewScene t={t} />
          <div className="interview-auth-hero-copy">
            <p className="interview-auth-eyebrow">Interview AI Coach</p>
            <h2>{t("auth-hero-title")}</h2>
            <p>{t("auth-hero-description")}</p>
            <div className="interview-auth-hero-note">
              <HugeiconsIcon
                icon={CheckmarkCircle01Icon}
                size={17}
                aria-hidden="true"
              />
              {t("auth-hero-note")}
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

function LanguageFlag({ vietnamese }: { vietnamese: boolean }) {
  return vietnamese ? (
    <svg
      className="interview-language-flag"
      viewBox="0 0 30 20"
      aria-hidden="true"
    >
      <rect width="30" height="20" rx="2" fill="#da251d" />
      <path
        fill="#ffdf00"
        d="m15 3 1.65 5.1H22l-4.33 3.15 1.66 5.1L15 13.2l-4.33 3.15 1.66-5.1L8 8.1h5.35Z"
      />
    </svg>
  ) : (
    <svg
      className="interview-language-flag"
      viewBox="0 0 30 20"
      aria-hidden="true"
    >
      <rect width="30" height="20" rx="2" fill="white" />
      <path
        stroke="#bf0a30"
        strokeWidth="2"
        d="M0 1h30M0 5h30M0 9h30M0 13h30M0 17h30"
      />
      <path fill="#002868" d="M0 0h14v11H0z" />
      <path
        fill="white"
        d="M2 2h2v2H2zm4 0h2v2H6zm4 0h2v2h-2zM2 6h2v2H2zm4 0h2v2H6zm4 0h2v2h-2z"
      />
    </svg>
  );
}

function InterviewScene({ t }: { t: Translate }) {
  const features = [
    { key: "auth-feature-practice", icon: Mic01Icon },
    { key: "auth-feature-feedback", icon: AiBrain01Icon },
    { key: "auth-feature-progress", icon: Analytics01Icon },
    { key: "auth-feature-recruitment", icon: Briefcase01Icon },
  ];
  return (
    <div className="interview-auth-scene" aria-hidden="true">
      <div className="interview-auth-orbit interview-auth-orbit-one" />
      <div className="interview-auth-orbit interview-auth-orbit-two" />
      <span className="interview-auth-spark interview-auth-spark-one" />
      <span className="interview-auth-spark interview-auth-spark-two" />
      <div className="interview-auth-session">
        <div className="interview-auth-session-bar">
          <span>
            <i />
            <i />
            <i />
          </span>
          <span>Interview AI Coach</span>
          <HugeiconsIcon icon={AiBrain01Icon} size={16} />
        </div>
        <div className="interview-auth-video-grid">
          <div className="interview-auth-video-tile interview-auth-video-person">
            <div className="interview-auth-avatar">
              <HugeiconsIcon icon={UserIcon} size={62} strokeWidth={1.3} />
            </div>
            <span>{t("auth-scene-candidate")}</span>
          </div>
          <div className="interview-auth-video-tile interview-auth-video-ai">
            <div className="interview-auth-avatar">
              <HugeiconsIcon icon={AiBrain01Icon} size={62} strokeWidth={1.3} />
            </div>
            <span>{t("auth-scene-coach")}</span>
          </div>
        </div>
        <div className="interview-auth-session-bottom">
          <div className="interview-auth-wave">
            {Array.from({ length: 19 }, (_, index) => (
              <i
                key={index}
                style={{
                  animationDelay: `${index * -0.12}s`,
                  height: `${8 + ((index * 7) % 23)}px`,
                }}
              />
            ))}
          </div>
          <span className="interview-auth-microphone">
            <HugeiconsIcon icon={Mic01Icon} size={19} />
          </span>
        </div>
      </div>
      {features.map((feature, index) => (
        <div
          key={feature.key}
          className={`interview-auth-feature interview-auth-feature-${index + 1}`}
        >
          <span>
            <HugeiconsIcon icon={feature.icon} size={23} strokeWidth={1.6} />
          </span>
          <strong>{t(feature.key)}</strong>
        </div>
      ))}
      <div className="interview-auth-connection">
        <HugeiconsIcon icon={UserGroupIcon} size={19} />
        <span>{t("auth-scene-connection")}</span>
      </div>
    </div>
  );
}

export function AppStartup({
  ready,
  loadingLabel,
  children,
}: PropsWithChildren<{ ready: boolean; loadingLabel: string }>) {
  const [elapsed, setElapsed] = useState(false);
  const [visible, setVisible] = useState(true);
  const [booted, setBooted] = useState(ready);
  const leaving = ready && elapsed;
  useEffect(() => {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const timer = window.setTimeout(() => setElapsed(true), reduced ? 0 : 500);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (ready) setBooted(true);
  }, [ready]);
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setVisible(false), 200);
    return () => window.clearTimeout(timer);
  }, [leaving]);
  return (
    <>
      {visible && <AppSplash label={loadingLabel} leaving={leaving} />}
      <div
        className="interview-startup-content"
        inert={visible || undefined}
        aria-hidden={visible || undefined}
      >
        {(ready || booted) && children}
      </div>
    </>
  );
}

export function AppSplash({
  label,
  leaving = false,
}: {
  label: string;
  leaving?: boolean;
}) {
  return (
    <div
      className="interview-app-splash"
      data-leaving={leaving}
      role="status"
      aria-label={label}
      aria-live="polite"
    >
      <div className="interview-splash-orbits" aria-hidden="true">
        <i />
        <i />
        <i />
        <b />
        <b />
        <b />
      </div>
      <div className="interview-splash-center" aria-hidden="true">
        <div className="interview-splash-mark">
          <span />
          <span />
          <img src="/brand/logo-horizontal.png" alt="" />
        </div>
        <p>
          Interview <strong>AI Coach</strong>
        </p>
        <div className="interview-splash-progress">
          <span />
        </div>
      </div>
    </div>
  );
}
