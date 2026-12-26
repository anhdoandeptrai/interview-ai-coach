import { BaseLayout, useDialog } from "@cas/common-ui";
import {
  Alert,
  AlertDescription,
  Button,
  Card,
  CardContent,
  Field,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@cas/common-ui/shadcn";
import { LanguageCircleIcon, Upload01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { UserProfile, UserSettings } from "@interview/contracts";
import { workspaceTokens } from "@interview/design-system";
import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "../../i18n";
import { api } from "../../infrastructure/apiClient";
const { primary, border } = workspaceTokens;
const kebabCase = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
export function Settings({
  token,
  user,
  onProfileUpdated,
}: {
  token: string;
  user: UserProfile | null;
  onProfileUpdated?: (profile: UserProfile) => void;
}) {
  const dialog = useDialog();
  const { locale, setLocale, refreshCatalog, t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const availableLocales: Array<{
    locale: string;
    name: string;
  }> = [
    { locale: "vi", name: "Tiếng Việt" },
    { locale: "en", name: "English" },
  ];
  const [tab, setTab] = useState(0);
  const [profile, setProfile] = useState({
    displayName: user?.displayName ?? "",
    bio: user?.bio ?? "",
  });
  const [profileDirty, setProfileDirty] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingNotifications, setSavingNotifications] = useState(false);
  const [importingCatalog, setImportingCatalog] = useState(false);
  const [settingsError, setSettingsError] = useState("");
  useEffect(() => {
    if (!user || profileDirty) return;
    setProfile({
      displayName: user.displayName ?? "",
      bio: user.bio ?? "",
    });
  }, [user, profileDirty]);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    setSettingsError("");
    api
      .settings(token)
      .then((next) => {
        if (active) setSettings(next);
      })
      .catch((cause) => {
        if (active)
          setSettingsError(
            cause instanceof Error
              ? cause.message
              : t("common-notifications-error"),
          );
      });
    return () => {
      active = false;
    };
  }, [token]);
  async function saveProfile() {
    if (savingProfile) return;
    setSavingProfile(true);
    setMessage("");
    try {
      const updated = await api.updateProfile(token, {
        displayName: profile.displayName.trim(),
        bio: profile.bio,
      });
      setProfileDirty(false);
      onProfileUpdated?.(updated);
      setMessage(t("common-profile-saved"));
    } catch (cause) {
      void dialog.showErrorDialog(
        cause instanceof Error ? cause.message : t("common-profile-save-error"),
      );
    } finally {
      setSavingProfile(false);
    }
  }
  async function toggleNotifications() {
    if (!settings || savingNotifications) return;
    setSavingNotifications(true);
    setMessage("");
    try {
      setSettings(
        await api.updateSettings(token, {
          notificationsEnabled: !settings.notificationsEnabled,
        }),
      );
      setMessage(t("common-notifications-updated"));
    } catch (cause) {
      void dialog.showErrorDialog(
        cause instanceof Error
          ? cause.message
          : t("common-notifications-error"),
      );
    } finally {
      setSavingNotifications(false);
    }
  }
  async function importCatalog(file: File) {
    if (importingCatalog) return;
    setImportingCatalog(true);
    setMessage("");
    let importedLocales: string[] = [];
    try {
      let rows: Record<string, unknown>[];
      if (file.name.toLowerCase().endsWith(".json")) {
        const parsed = JSON.parse(await file.text()) as unknown;
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          throw new Error(t("admin-catalog-import-error"));
        }
        const record = parsed as Record<string, unknown>;
        if (
          "entries" in record &&
          record.entries &&
          typeof record.entries === "object" &&
          !Array.isArray(record.entries)
        ) {
          const localeColumn =
            typeof record.locale === "string" && record.locale.trim()
              ? record.locale.trim().toLowerCase()
              : locale;
          rows = Object.entries(record.entries as Record<string, unknown>).map(
            ([key, value]) => ({
              key,
              [localeColumn]: value,
            }),
          );
        } else {
          rows = Object.entries(record).map(([key, value]) => ({
            key,
            [locale]: value,
          }));
        }
      } else {
        const XLSX = await import("xlsx");
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: "array" });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        if (!firstSheet) throw new Error(t("admin-catalog-no-sheet"));
        rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {
          defval: "",
        });
      }
      const entriesByLocale: Record<string, Record<string, string>> = {};
      const issues: string[] = [];
      rows.forEach((row, index) => {
        const line = index + 2;
        const keyEntry = Object.entries(row).find(
          ([column]) => column.trim().toLowerCase() === "key",
        );
        const key = String(keyEntry?.[1] ?? "").trim();
        if (!key) {
          issues.push(t("admin-catalog-missing-key", { line }));
          return;
        }
        if (!kebabCase.test(key)) {
          issues.push(t("admin-catalog-invalid-key", { line, key }));
          return;
        }
        let translated = false;
        for (const [column, rawValue] of Object.entries(row)) {
          const localeCode = column.trim().toLowerCase();
          if (
            localeCode === "key" ||
            !/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/u.test(localeCode)
          )
            continue;
          const value = String(rawValue ?? "").trim();
          if (!value) continue;
          if (localeCode !== "vi" && localeCode !== "en") {
            issues.push(
              t("admin-catalog-unsupported-locale", {
                line,
                locale: localeCode,
              }),
            );
            continue;
          }
          (entriesByLocale[localeCode] ??= {})[key] = value;
          translated = true;
        }
        if (!translated)
          issues.push(t("admin-catalog-missing-translation", { line }));
      });
      const locales = Object.keys(entriesByLocale);
      if (!locales.length)
        throw new Error(
          t("admin-catalog-empty", { details: issues.slice(0, 5).join("; ") }),
        );
      for (const catalogLocale of locales) {
        const name =
          catalogLocale === "vi"
            ? "Tiếng Việt"
            : catalogLocale === "en"
              ? "English"
              : catalogLocale;
        await api.importTranslationCatalog(token, {
          locale: catalogLocale,
          name,
          entries: entriesByLocale[catalogLocale],
          sourceFile: file.name,
        });
        importedLocales.push(catalogLocale);
      }
      const count = locales.reduce(
        (sum, code) => sum + Object.keys(entriesByLocale[code]).length,
        0,
      );
      const warning = issues.length
        ? ` ${t("admin-catalog-skipped-rows", { count: issues.length, details: issues.slice(0, 3).join("; ") })}`
        : "";
      setMessage(
        t("admin-catalog-import-success", {
          count,
          locales: locales.join(", "),
          warning,
        }),
      );
    } catch (cause) {
      void dialog.showErrorDialog(
        cause instanceof Error
          ? cause.message
          : t("admin-catalog-import-error"),
      );
    } finally {
      if (importedLocales.includes(locale)) refreshCatalog();
      setImportingCatalog(false);
    }
  }
  return (
    <BaseLayout className="interview-page">
      {
        <div className={"iv-501"}>
          <div>
            <h1 className={"interview-type interview-h4 iv-462"}>
              {t("web-ui-008")}
            </h1>
            <div className={"interview-type interview-body1 iv-463"}>
              {t("web-ui-111")}
            </div>
          </div>
          {message && (
            <Alert variant={"default"}>
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          )}
          <Card
            className={"interview-card iv-500"}
            style={{ "--iv-500-0": "1px solid " + border } as CSSProperties}
          >
            <Tabs
              value={String(tab)}
              onValueChange={(value) => setTab(Number(value))}
            >
              <TabsList className="interview-tabs">
                <TabsTrigger value="0">{t("web-ui-112")}</TabsTrigger>
                <TabsTrigger value="1">{t("web-ui-113")}</TabsTrigger>
                <TabsTrigger value="2">{t("web-ui-114")}</TabsTrigger>
              </TabsList>
            </Tabs>
            <Separator></Separator>
            <CardContent className={"iv-499"}>
              {tab === 0 && (
                <div className={"iv-477"}>
                  <Field className="interview-field">
                    <FieldLabel htmlFor={"field-settings-470"}>
                      {t("web-ui-115")}
                    </FieldLabel>
                    <Input
                      id={"field-settings-470"}
                      value={profile.displayName}
                      onChange={(event) => {
                        setProfileDirty(true);
                        setProfile({
                          ...profile,
                          displayName: event.target.value,
                        });
                      }}
                      className={"interview-input"}
                    ></Input>
                  </Field>
                  <Field className="interview-field">
                    <FieldLabel htmlFor={"field-settings-472"}>
                      {t("web-ui-013")}
                    </FieldLabel>
                    <Input
                      id={"field-settings-472"}
                      value={user?.email ?? ""}
                      disabled
                      className={"interview-input"}
                    ></Input>
                  </Field>
                  <Field className="interview-field">
                    <FieldLabel htmlFor={"field-settings-474"}>
                      {t("web-ui-116")}
                    </FieldLabel>
                    <Textarea
                      rows={3}
                      id={"field-settings-474"}
                      value={profile.bio}
                      onChange={(event) => {
                        setProfileDirty(true);
                        setProfile({ ...profile, bio: event.target.value });
                      }}
                      className={"interview-input"}
                    ></Textarea>
                  </Field>
                  <Button
                    variant={"default"}
                    type={"button"}
                    disabled={savingProfile}
                    onClick={saveProfile}
                    className={"iv-476"}
                    style={{ "--iv-476-0": primary } as CSSProperties}
                  >
                    {t("web-ui-117")}
                  </Button>
                </div>
              )}
              {tab === 1 && (
                <div className={"iv-492"}>
                  <div className={"iv-482"}>
                    <div>
                      <div className={"interview-type interview-body1 iv-478"}>
                        {t("web-ui-118")}
                      </div>
                      <div className={"interview-type interview-body2 iv-479"}>
                        {t("web-ui-119")}
                      </div>
                    </div>
                    <Select
                      value={String(locale) || "__all__"}
                      onValueChange={(value) =>
                        setLocale(value === "__all__" ? "" : value)
                      }
                    >
                      <SelectTrigger
                        className="interview-select"
                        aria-label={t("web-ui-118")}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {availableLocales.map((item) => (
                          <SelectItem
                            value={String(item.locale) || "__all__"}
                            key={String(item.locale) || "__all__"}
                          >
                            {item.locale === "vi"
                              ? t("web-ui-120")
                              : item.locale === "en"
                                ? t("web-ui-121")
                                : item.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Card className={"interview-card iv-491"}>
                    <div className={"iv-490"}>
                      <HugeiconsIcon
                        icon={LanguageCircleIcon}
                        size={20}
                        className={"iv-483"}
                        style={
                          {
                            "--iv-483-0": "var(--interview-link)",
                          } as CSSProperties
                        }
                      ></HugeiconsIcon>
                      <div className={"iv-486"}>
                        <div
                          className={"interview-type interview-body1 iv-484"}
                        >
                          {t("web-ui-122")}
                        </div>
                        <span
                          className={"interview-type interview-caption iv-485"}
                        >
                          {t("web-ui-123")}
                        </span>
                      </div>
                      <Button
                        variant={"ghost"}
                        type={"button"}
                        disabled={importingCatalog}
                        onClick={() => inputRef.current?.click()}
                        className={"iv-488"}
                        style={
                          {
                            "--iv-488-0": "var(--interview-link)",
                          } as CSSProperties
                        }
                      >
                        {
                          <HugeiconsIcon
                            icon={Upload01Icon}
                            size={20}
                          ></HugeiconsIcon>
                        }
                        {t("web-ui-124")}
                      </Button>
                      <input
                        ref={inputRef}
                        hidden
                        type={"file"}
                        accept={".xlsx,.xls,.csv,.json"}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) void importCatalog(file);
                          event.target.value = "";
                        }}
                      />
                    </div>
                  </Card>
                </div>
              )}
              {tab === 2 && (
                <div className={"iv-498"}>
                  <div className={"iv-497"}>
                    <div>
                      <div className={"interview-type interview-body1 iv-493"}>
                        {t("web-ui-125")}
                      </div>
                      <div className={"interview-type interview-body2 iv-494"}>
                        {t("web-ui-126")}
                      </div>
                    </div>
                    {settingsError && (
                      <Alert variant={"destructive"}>
                        <AlertDescription>{settingsError}</AlertDescription>
                      </Alert>
                    )}
                    <Button
                      variant={
                        settings?.notificationsEnabled ? "default" : "outline"
                      }
                      size={"sm"}
                      type={"button"}
                      disabled={!settings || savingNotifications}
                      onClick={() => void toggleNotifications()}
                      className={"iv-496"}
                      style={
                        {
                          "--iv-496-0": settings?.notificationsEnabled
                            ? primary
                            : undefined,
                        } as CSSProperties
                      }
                    >
                      {settings?.notificationsEnabled
                        ? t("web-extra-ui-023")
                        : t("web-extra-ui-024")}
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      }
    </BaseLayout>
  );
}
