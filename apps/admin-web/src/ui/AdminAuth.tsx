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
import { useToast } from "@cas/common-ui";
import {
  GoogleIcon,
  LockPasswordIcon,
  Mail01Icon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { AuthPresentation } from "@interview/design-system";
import type { Session } from "@interview/contracts";
import { useState } from "react";
import { useTranslation } from "../i18n";
import { api, sessionStore } from "../infrastructure/apiClient";
export function AdminAuth({
  onLogin,
}: {
  onLogin: (session: Session) => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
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
      if (!session.user.roles.includes("UNIVERSITY_ADMIN")) {
        void api.logout?.(session.refreshToken)?.catch(() => undefined);
        throw new Error(t("auth-role-admin-error"));
      }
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
    <AuthPresentation portalLabel={t("admin-role-label")} t={t}>
      <Card className="interview-login-card">
        <form
          onSubmit={submit}
          className="interview-login-form"
          aria-busy={busy}
        >
          <div className="interview-login-heading">
            <p className="interview-auth-eyebrow">{t("auth-admin-portal")}</p>
            <h1>{t("auth-login-title")}</h1>
            <p>{t("auth-admin-description")}</p>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Field className="interview-login-field">
            <FieldLabel htmlFor="admin-email">{t("web-ui-013")}</FieldLabel>
            <div className="interview-login-input">
              <HugeiconsIcon icon={Mail01Icon} size={17} aria-hidden="true" />
              <Input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                placeholder={t("auth-email-placeholder")}
                disabled={busy}
              />
            </div>
          </Field>
          <Field className="interview-login-field">
            <FieldLabel htmlFor="admin-password">{t("web-ui-014")}</FieldLabel>
            <div className="interview-login-input">
              <HugeiconsIcon
                icon={LockPasswordIcon}
                size={17}
                aria-hidden="true"
              />
              <Input
                id="admin-password"
                type="password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={"current-password"}
                placeholder={t("auth-password-placeholder")}
                disabled={busy}
              />
            </div>
          </Field>
          <Button
            type="submit"
            disabled={busy}
            className="interview-login-submit"
          >
            {busy && <Spinner aria-hidden="true" />}
            {t("web-extra-ui-047")}
          </Button>
          <FieldSeparator>{t("auth-or-continue")}</FieldSeparator>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => toast.info(t("auth-provider-unavailable"))}
          >
            <HugeiconsIcon icon={GoogleIcon} size={19} aria-hidden="true" />
            {t("web-ui-016")}
          </Button>
        </form>
      </Card>
    </AuthPresentation>
  );
}
