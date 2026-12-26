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
import type {
  Organization,
  UserProfile,
  UserSettings,
} from "@interview/contracts";
import { workspaceTokens } from "@interview/design-system";
import type { CSSProperties } from "react";
import { useEffect, useState } from "react";
import { useTranslation } from "../../i18n";
import { api } from "../../infrastructure/apiClient";
const { primary, border } = workspaceTokens;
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
  const { locale, setLocale, t } = useTranslation();
  const [tab, setTab] = useState(0);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const availableLocales: Array<{
    locale: string;
    name: string;
  }> = [
    { locale: "vi", name: "Tiếng Việt" },
    { locale: "en", name: "English" },
  ];
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [profile, setProfile] = useState({
    displayName: user?.displayName ?? "",
    phone: user?.phone ?? "",
    bio: user?.bio ?? "",
  });
  const [profileDirty, setProfileDirty] = useState(false);
  const [companyDirty, setCompanyDirty] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingNotifications, setSavingNotifications] = useState(false);
  useEffect(() => {
    if (!user || profileDirty) return;
    setProfile({
      displayName: user.displayName ?? "",
      phone: user.phone ?? "",
      bio: user.bio ?? "",
    });
  }, [user, profileDirty]);
  const [company, setCompany] = useState({ name: "", description: "" });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([api.organizations(token), api.settings(token)])
      .then(([organizations, current]) => {
        if (!active) return;
        const first = organizations[0] ?? null;
        setOrganization(first);
        setCompany((prev) =>
          companyDirty
            ? prev
            : {
                name: first?.name ?? "",
                description: first?.description ?? "",
              },
        );
        setSettings(current);
      })
      .catch((cause) => {
        if (active)
          setMessage(
            cause instanceof Error
              ? cause.message
              : t("recruiter-settings-load-error"),
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);
  useEffect(() => {
    let active = true;
    const refreshOrganization = (event: Event) => {
      const type = (
        event as CustomEvent<{
          type?: string;
        }>
      ).detail?.type;
      if (type !== "organization.status.updated") return;
      void api
        .organizations(token)
        .then((organizations) => {
          if (!active) return;
          const first = organizations[0] ?? null;
          setOrganization(first);
          setCompany((prev) =>
            companyDirty
              ? prev
              : {
                  name: first?.name ?? "",
                  description: first?.description ?? "",
                },
          );
        })
        .catch(() => undefined);
    };
    window.addEventListener("interview:realtime", refreshOrganization);
    return () => {
      active = false;
      window.removeEventListener("interview:realtime", refreshOrganization);
    };
  }, [token, companyDirty]);
  async function saveProfile() {
    if (savingProfile) return;
    setSavingProfile(true);
    try {
      const updated = await api.updateProfile(token, profile);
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
  async function saveCompany() {
    if (!organization || busy) return;
    setBusy(true);
    try {
      setOrganization(
        await api.updateOrganization(token, organization.id, company),
      );
      setCompanyDirty(false);
      setMessage(t("recruiter-company-saved"));
    } catch (cause) {
      void dialog.showErrorDialog(
        cause instanceof Error
          ? cause.message
          : t("recruiter-company-save-error"),
      );
    } finally {
      setBusy(false);
    }
  }
  async function createCompany() {
    if (busy) return;
    setBusy(true);
    try {
      const created = await api.createOrganization(token, company);
      setOrganization(created);
      setCompanyDirty(false);
      setMessage(t("recruiter-company-created"));
    } catch (cause) {
      void dialog.showErrorDialog(
        cause instanceof Error
          ? cause.message
          : t("recruiter-company-create-error"),
      );
    } finally {
      setBusy(false);
    }
  }
  async function toggleNotifications() {
    if (!settings || savingNotifications) return;
    setSavingNotifications(true);
    try {
      setSettings(
        await api.updateSettings(token, {
          notificationsEnabled: !settings.notificationsEnabled,
        }),
      );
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
  if (loading)
    return (
      <BaseLayout className="interview-page">
        {
          <div className={"interview-type interview-body1 iv-811"}>
            {t("web-ui-177")}
          </div>
        }
      </BaseLayout>
    );
  return (
    <BaseLayout className="interview-page">
      {
        <div className={"iv-848"}>
          <div>
            <h1 className={"interview-type interview-h4 iv-812"}>
              {t("web-ui-008")}
            </h1>
            <div className={"interview-type interview-body1 iv-813"}>
              {t("web-ui-178")}
            </div>
          </div>
          {message && (
            <Alert variant={"default"}>
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          )}
          <Card
            className={"interview-card iv-847"}
            style={{ "--iv-847-0": "1px solid " + border } as CSSProperties}
          >
            <Tabs
              value={String(tab)}
              onValueChange={(value) => setTab(Number(value))}
            >
              <TabsList className="interview-tabs">
                <TabsTrigger value="0">{t("web-ui-112")}</TabsTrigger>
                <TabsTrigger value="1">{t("web-ui-179")}</TabsTrigger>
                <TabsTrigger value="2">{t("web-ui-114")}</TabsTrigger>
                <TabsTrigger value="3">{t("web-ui-113")}</TabsTrigger>
              </TabsList>
            </Tabs>
            <Separator></Separator>
            <CardContent className={"iv-846"}>
              {tab === 0 && (
                <div className={"iv-830"}>
                  <Field className="interview-field">
                    <FieldLabel htmlFor={"field-settings-821"}>
                      {t("web-ui-115")}
                    </FieldLabel>
                    <Input
                      id={"field-settings-821"}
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
                    <FieldLabel htmlFor={"field-settings-823"}>
                      {t("web-ui-180")}
                    </FieldLabel>
                    <Input
                      id={"field-settings-823"}
                      value={profile.phone}
                      onChange={(event) => {
                        setProfileDirty(true);
                        setProfile({ ...profile, phone: event.target.value });
                      }}
                      className={"interview-input"}
                    ></Input>
                  </Field>
                  <Field className="interview-field">
                    <FieldLabel htmlFor={"field-settings-825"}>
                      {t("web-ui-013")}
                    </FieldLabel>
                    <Input
                      id={"field-settings-825"}
                      value={user?.email ?? ""}
                      disabled
                      className={"interview-input"}
                    ></Input>
                  </Field>
                  <Field className="interview-field">
                    <FieldLabel htmlFor={"field-settings-827"}>
                      {t("web-ui-116")}
                    </FieldLabel>
                    <Textarea
                      rows={3}
                      id={"field-settings-827"}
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
                    disabled={savingProfile || profile.displayName.trim().length < 2}
                    onClick={saveProfile}
                    className={"iv-829"}
                    style={{ "--iv-829-0": primary } as CSSProperties}
                  >
                    {t("web-ui-181")}
                  </Button>
                </div>
              )}
              {tab === 1 && (
                <div className={"iv-838"}>
                  {!organization && (
                    <Alert variant={"default"}>
                      <AlertDescription>
                        {t("recruiter-company-setup-note")}
                      </AlertDescription>
                    </Alert>
                  )}
                  <Field className="interview-field">
                    <FieldLabel htmlFor={"field-settings-832"}>
                      {t("web-ui-183")}
                    </FieldLabel>
                    <Input
                      id={"field-settings-832"}
                      value={company.name}
                      onChange={(event) => {
                        setCompanyDirty(true);
                        setCompany({ ...company, name: event.target.value });
                      }}
                      className={"interview-input"}
                    ></Input>
                  </Field>
                  <Field className="interview-field">
                    <FieldLabel htmlFor={"field-settings-834"}>
                      {t("web-ui-184")}
                    </FieldLabel>
                    <Textarea
                      rows={4}
                      id={"field-settings-834"}
                      value={company.description}
                      onChange={(event) => {
                        setCompanyDirty(true);
                        setCompany({
                          ...company,
                          description: event.target.value,
                        });
                      }}
                      className={"interview-input"}
                    ></Textarea>
                  </Field>
                  {organization && (
                    <span className={"interview-type interview-caption iv-836"}>
                      {t("web-ui-185")}{" "}
                      {organization.status === "VERIFIED"
                        ? t("web-ui-090")
                        : organization.status === "SUSPENDED"
                          ? t("web-ui-091")
                          : t("web-ui-061")}
                    </span>
                  )}
                  <Button
                    variant={"default"}
                    type={"button"}
                    disabled={busy || company.name.trim().length < 2}
                    onClick={() =>
                      void (organization ? saveCompany() : createCompany())
                    }
                    className={"iv-837"}
                    style={{ "--iv-837-0": primary } as CSSProperties}
                  >
                    {busy
                      ? t("web-extra-ui-015")
                      : organization
                        ? t("web-extra-ui-039")
                        : t("web-extra-ui-040")}
                  </Button>
                </div>
              )}
              {tab === 2 && (
                <div className={"iv-842"}>
                  <div className={"iv-841"}>
                    <div className={"interview-type interview-body1"}>
                      {t("web-ui-186")}
                    </div>
                    <Button
                      variant={
                        settings?.notificationsEnabled ? "default" : "outline"
                      }
                      type={"button"}
                      disabled={!settings || savingNotifications}
                      onClick={() => void toggleNotifications()}
                      className={"iv-840"}
                      style={
                        {
                          "--iv-840-0": settings?.notificationsEnabled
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
              {tab === 3 && (
                <div className={"iv-845"}>
                  <div className={"interview-type interview-body1 iv-843"}>
                    {t("web-ui-187")}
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
              )}
            </CardContent>
          </Card>
        </div>
      }
    </BaseLayout>
  );
}
