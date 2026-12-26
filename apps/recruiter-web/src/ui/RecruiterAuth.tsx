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
export function RecruiterAuth({
  onLogin,
}: {
  onLogin: (session: Session) => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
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
      if (!session.user.roles.includes("RECRUITER")) {
        void api.logout?.(session.refreshToken)?.catch(() => undefined);
        throw new Error(t("auth-role-recruiter-error"));
      }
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
    <AuthPresentation portalLabel={t("recruiter-role-label")} t={t}>
      <Card className="interview-login-card">
        <form
          onSubmit={submit}
          className="interview-login-form"
          aria-busy={busy}
        >
          <div className="interview-login-heading">
            <p className="interview-auth-eyebrow">
              {t("auth-recruiter-portal")}
            </p>
            <h1>{register ? t("web-extra-ui-027") : t("auth-login-title")}</h1>
            <p>
              {register
                ? t("web-extra-ui-029")
                : t("auth-recruiter-description")}
            </p>
          </div>
          {notice && (
            <Alert>
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          )}
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {register && (
            <Field className="interview-login-field">
              <FieldLabel htmlFor="recruiter-name">
                {t("web-ui-115")}
              </FieldLabel>
              <div className="interview-login-input">
                <HugeiconsIcon icon={UserIcon} size={17} aria-hidden="true" />
                <Input
                  id="recruiter-name"
                  required
                  autoComplete="name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder={t("auth-name-placeholder")}
                  disabled={busy}
                />
              </div>
            </Field>
          )}
          <Field className="interview-login-field">
            <FieldLabel htmlFor="recruiter-email">{t("web-ui-013")}</FieldLabel>
            <div className="interview-login-input">
              <HugeiconsIcon icon={Mail01Icon} size={17} aria-hidden="true" />
              <Input
                id="recruiter-email"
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
            <FieldLabel htmlFor="recruiter-password">
              {t("web-ui-014")}
            </FieldLabel>
            <div className="interview-login-input">
              <HugeiconsIcon
                icon={LockPasswordIcon}
                size={17}
                aria-hidden="true"
              />
              <Input
                id="recruiter-password"
                type="password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={register ? "new-password" : "current-password"}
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
            {register ? t("web-extra-ui-031") : t("web-extra-ui-047")}
          </Button>
          <FieldSeparator>{t("auth-or-continue")}</FieldSeparator>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => toast.info(t("auth-provider-unavailable"))}
          >
            <HugeiconsIcon icon={GoogleIcon} size={19} aria-hidden="true" />
            {t("web-ui-130")}
          </Button>
          <Button
            type="button"
            variant="link"
            disabled={busy}
            className="interview-login-register"
            onClick={() => {
              setRegister(!register);
              setNotice("");
              setError("");
            }}
          >
            {register ? t("web-extra-ui-032") : t("web-extra-ui-033")}
          </Button>
        </form>
      </Card>
    </AuthPresentation>
  );
}
