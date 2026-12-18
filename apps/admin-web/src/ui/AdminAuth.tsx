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
export function AdminAuth({
  onLogin,
}: {
  onLogin: (session: Session) => void;
}) {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const session = await api.login(email, password);
      if (!session.user.roles.includes("UNIVERSITY_ADMIN"))
        throw new Error(t("auth-role-admin-error"));
      sessionStore.write(session);
      onLogin(session);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t("common-something-went-wrong"),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className={"iv-524"}
      style={{ "--iv-524-0": workspaceTokens.background } as CSSProperties}
    >
      <Card className={"interview-card iv-523"}>
        <div
          className={"iv-507"}
          style={{ "--iv-507-0": workspaceTokens.primarySoft } as CSSProperties}
        >
          <div className={"iv-505"}>
            <img
              src={"/brand/logo-horizontal.png"}
              alt={t("web-ui-009")}
              className={"iv-502"}
            />
            <div
              className={"interview-type interview-body1 iv-503"}
              style={{ "--iv-503-0": workspaceTokens.navy } as CSSProperties}
            >
              {t("web-ui-010")}
            </div>
            <div
              className={"interview-type interview-body1 iv-504"}
              style={{ "--iv-504-0": workspaceTokens.muted } as CSSProperties}
            >
              {t("web-ui-011")}
            </div>
          </div>
          <div
            className={"iv-506"}
            style={
              { "--iv-506-0": workspaceTokens.primaryTint } as CSSProperties
            }
          ></div>
        </div>
        <form onSubmit={submit} className={"iv-522"}>
          <div className={"iv-521"}>
            <div>
              <div
                className={"interview-type interview-body1 iv-508"}
                style={{ "--iv-508-0": workspaceTokens.ink } as CSSProperties}
              >
                {t("web-ui-010")}
              </div>
              <div className={"interview-type interview-body1 iv-509"}>
                {t("web-ui-012")}
              </div>
            </div>
            {error && (
              <Alert variant={"destructive"}>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <Field className="interview-field">
              <FieldLabel htmlFor={"field-adminauth-512"}>
                {t("web-ui-013")}
              </FieldLabel>
              <Input
                id={"field-adminauth-512"}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete={"email"}
                className={"interview-input"}
              ></Input>
            </Field>
            <Field className="interview-field">
              <FieldLabel htmlFor={"field-adminauth-514"}>
                {t("web-ui-014")}
              </FieldLabel>
              <Input
                id={"field-adminauth-514"}
                type={"password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={"current-password"}
                className={"interview-input"}
              ></Input>
            </Field>
            <Button
              variant={"default"}
              size={"lg"}
              type={"submit"}
              disabled={busy}
              className={"iv-517"}
              style={{ "--iv-517-0": workspaceTokens.primary } as CSSProperties}
            >
              {busy ? (
                <Spinner aria-hidden={true}></Spinner>
              ) : (
                t("web-extra-ui-047")
              )}
            </Button>
            <FieldSeparator>
              <span className={"interview-type interview-caption iv-518"}>
                {t("web-ui-015")}
              </span>
            </FieldSeparator>
            <Button
              variant={"outline"}
              size={"lg"}
              type={"button"}
              className={"iv-520"}
              style={
                {
                  "--iv-520-0": workspaceTokens.border,
                  "--iv-520-1": workspaceTokens.ink,
                } as CSSProperties
              }
            >
              {t("web-ui-016")}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
