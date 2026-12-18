import {
  Alert,
  AlertDescription,
  Button,
  Card,
  Field,
  FieldLabel,
  FieldSeparator,
  Input,
  Spinner,
} from "@cas/common-ui/shadcn";
import type { Session } from "@interview/contracts";
import { workspaceTokens } from "@interview/design-system";
import type { CSSProperties } from "react";
import { useState } from "react";
import { useTranslation } from "../i18n";
import { api, sessionStore } from "../infrastructure/apiClient";
export function RecruiterAuth({
  onLogin,
}: {
  onLogin: (session: Session) => void;
}) {
  const { t } = useTranslation();
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (register) {
        await api.register({ email, password, displayName });
        setRegister(false);
        setNotice(t("recruiter-registration-pending"));
        return;
      }
      const session = await api.login(email, password);
      if (!session.user.roles.includes("RECRUITER"))
        throw new Error(t("auth-role-recruiter-error"));
      sessionStore.write(session);
      onLogin(session);
    } catch (cause) {
      setError(
        cause instanceof Error && "status" in cause && cause.status === 403
          ? t("recruiter-account-pending")
          : cause instanceof Error
            ? cause.message
            : t("common-something-went-wrong"),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className={"iv-995"}
      style={{ "--iv-995-0": workspaceTokens.background } as CSSProperties}
    >
      <Card className={"interview-card iv-994"}>
        <div
          className={"iv-974"}
          style={{ "--iv-974-0": workspaceTokens.primarySoft } as CSSProperties}
        >
          <div className={"iv-972"}>
            <img
              src={"/brand/logo-horizontal.png"}
              alt={t("web-ui-009")}
              className={"iv-969"}
            />
            <div
              className={"interview-type interview-body1 iv-970"}
              style={{ "--iv-970-0": workspaceTokens.navy } as CSSProperties}
            >
              {register ? t("web-extra-ui-025") : t("web-extra-ui-026")}
            </div>
            <div
              className={"interview-type interview-body1 iv-971"}
              style={{ "--iv-971-0": workspaceTokens.muted } as CSSProperties}
            >
              {t("web-ui-129")}
            </div>
          </div>
          <div
            className={"iv-973"}
            style={
              { "--iv-973-0": workspaceTokens.primaryTint } as CSSProperties
            }
          ></div>
        </div>
        <form onSubmit={submit} className={"iv-993"}>
          <div className={"iv-992"}>
            <div>
              <div
                className={"interview-type interview-body1 iv-975"}
                style={{ "--iv-975-0": workspaceTokens.ink } as CSSProperties}
              >
                {register ? t("web-extra-ui-027") : t("web-extra-ui-028")}
              </div>
              <div className={"interview-type interview-body1 iv-976"}>
                {register ? t("web-extra-ui-029") : t("web-extra-ui-030")}
              </div>
            </div>
            {notice && (
              <Alert variant={"default"}>
                <AlertDescription>{notice}</AlertDescription>
              </Alert>
            )}
            {error && (
              <Alert variant={"destructive"}>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            {register && (
              <Field className="interview-field">
                <FieldLabel htmlFor={"field-recruiterauth-980"}>
                  {t("web-ui-115")}
                </FieldLabel>
                <Input
                  id={"field-recruiterauth-980"}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className={"interview-input"}
                ></Input>
              </Field>
            )}
            <Field className="interview-field">
              <FieldLabel htmlFor={"field-recruiterauth-982"}>
                {t("web-ui-013")}
              </FieldLabel>
              <Input
                id={"field-recruiterauth-982"}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete={"email"}
                className={"interview-input"}
              ></Input>
            </Field>
            <Field className="interview-field">
              <FieldLabel htmlFor={"field-recruiterauth-984"}>
                {t("web-ui-014")}
              </FieldLabel>
              <Input
                id={"field-recruiterauth-984"}
                type={"password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={register ? "new-password" : "current-password"}
                className={"interview-input"}
              ></Input>
            </Field>
            <Button
              variant={"default"}
              size={"lg"}
              type={"submit"}
              disabled={busy}
              className={"iv-987"}
              style={{ "--iv-987-0": workspaceTokens.primary } as CSSProperties}
            >
              {busy ? (
                <Spinner aria-hidden={true}></Spinner>
              ) : register ? (
                t("web-extra-ui-031")
              ) : (
                t("web-extra-ui-047")
              )}
            </Button>
            <FieldSeparator>
              <span className={"interview-type interview-caption iv-988"}>
                {t("web-ui-015")}
              </span>
            </FieldSeparator>
            <Button
              variant={"outline"}
              size={"lg"}
              type={"button"}
              className={"iv-990"}
              style={
                {
                  "--iv-990-0": workspaceTokens.border,
                  "--iv-990-1": workspaceTokens.ink,
                } as CSSProperties
              }
            >
              {t("web-ui-130")}
            </Button>
            <Button
              variant={"ghost"}
              type={"button"}
              onClick={() => {
                setRegister(!register);
                setNotice("");
                setError("");
              }}
              className={"iv-991"}
              style={{ "--iv-991-0": "var(--interview-link)" } as CSSProperties}
            >
              {register ? t("web-extra-ui-032") : t("web-extra-ui-033")}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
