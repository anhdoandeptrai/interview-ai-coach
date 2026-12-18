import { BaseLayout, DialogCAS, useDialog } from "@cas/common-ui";
import {
  Alert,
  AlertDescription,
  Button,
  Card,
  CardContent,
  Dialog,
  Field,
  FieldDescription,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "@cas/common-ui/shadcn";
import { Add01Icon, FilterHorizontalIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type {
  Opportunity,
  Organization,
  UpdateOpportunityInput,
} from "@interview/contracts";
import {
  useWorkspaceRefreshListener,
  workspaceTokens,
} from "@interview/design-system";
import type { CSSProperties } from "react";
import { useEffect, useState } from "react";
import { useTranslation } from "../../i18n";
import { api } from "../../infrastructure/apiClient";
import { OpportunityTable } from "./Dashboard-OpportunityTable";
const { primary, border, ink } = workspaceTokens;
type Page = "dashboard" | "opportunities" | "talent" | "inbox" | "settings";
type FormState = {
  title: string;
  description: string;
  location: string;
  workplace: string;
  requiredSkills: string;
  preferredSkills: string;
  requiredWeight: string;
  preferredWeight: string;
  contextWeight: string;
  matchThreshold: string;
};
const emptyForm: FormState = {
  title: "",
  description: "",
  location: "",
  workplace: "",
  requiredSkills: "",
  preferredSkills: "",
  requiredWeight: "70",
  preferredWeight: "20",
  contextWeight: "10",
  matchThreshold: "60",
};
const parseSkills = (value: string) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
const validScoring = (form: FormState) => {
  const values = [
    form.requiredWeight,
    form.preferredWeight,
    form.contextWeight,
    form.matchThreshold,
  ].map(Number);
  return (
    values.every(
      (value) => Number.isInteger(value) && value >= 0 && value <= 100,
    ) && values[0]! + values[1]! + values[2]! === 100
  );
};
export function Opportunities({
  token,
  onGo,
}: {
  token: string;
  onGo: (page: Page) => void;
}) {
  const dialog = useDialog();
  const { t } = useTranslation();
  const [rows, setRows] = useState<Opportunity[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [selected, setSelected] = useState<Opportunity | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    api
      .organizations(token)
      .then((items) => {
        if (active) setOrgs(items);
      })
      .catch((cause) => {
        if (active)
          setMessage(
            cause instanceof Error
              ? cause.message
              : t("recruiter-organizations-load-error"),
          );
      });
    return () => {
      active = false;
    };
  }, [token]);
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      api
        .opportunities(token, search, status)
        .then((items) => {
          if (active) setRows(items);
        })
        .catch((cause) => {
          if (active)
            setMessage(
              cause instanceof Error
                ? cause.message
                : t("recruiter-jobs-load-error"),
            );
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [token, search, status]);
  function openCreate() {
    setSelected({} as Opportunity);
    setForm(emptyForm);
    setMessage("");
  }
  function openEdit(row: Opportunity) {
    setSelected(row);
    setForm({
      title: row.title,
      description: row.description,
      location: row.location ?? "",
      workplace: row.workplace ?? "",
      requiredSkills: row.requiredSkills.join(", "),
      preferredSkills: row.preferredSkills.join(", "),
      requiredWeight: String(row.requiredWeight),
      preferredWeight: String(row.preferredWeight),
      contextWeight: String(row.contextWeight),
      matchThreshold: String(row.matchThreshold),
    });
    setMessage("");
  }
  async function reload() {
    setRows(await api.opportunities(token, search, status));
  }
  const refreshFromServer = () => {
    void Promise.all([
      api.opportunities(token, search, status),
      api.organizations(token),
    ])
      .then(([items, organizations]) => {
        setRows(items);
        setOrgs(organizations);
        setSelected((current) =>
          current?.id
            ? (items.find((item) => item.id === current.id) ?? current)
            : current,
        );
      })
      .catch((cause) =>
        setMessage(
          cause instanceof Error
            ? cause.message
            : t("recruiter-jobs-load-error"),
        ),
      );
  };
  useWorkspaceRefreshListener(refreshFromServer);
  async function create() {
    if (!form.title.trim() || form.description.trim().length < 10 || !orgs[0])
      return;
    setBusy(true);
    try {
      await api.createOpportunity(token, {
        organizationId: orgs[0].id,
        title: form.title.trim(),
        description: form.description.trim(),
        location: form.location.trim() || undefined,
        workplace: form.workplace || undefined,
        requiredSkills: parseSkills(form.requiredSkills),
        preferredSkills: parseSkills(form.preferredSkills),
        requiredWeight: Number(form.requiredWeight),
        preferredWeight: Number(form.preferredWeight),
        contextWeight: Number(form.contextWeight),
        matchThreshold: Number(form.matchThreshold),
      });
      setSelected(null);
      setForm(emptyForm);
      await reload();
      setMessage(t("recruiter-draft-created"));
    } catch (cause) {
      void dialog.showErrorDialog(
        cause instanceof Error
          ? cause.message
          : t("recruiter-job-create-error"),
      );
    } finally {
      setBusy(false);
    }
  }
  async function update(input: UpdateOpportunityInput) {
    if (!selected?.id) return;
    setBusy(true);
    try {
      await api.updateOpportunity(token, selected.id, input);
      await reload();
      setSelected(null);
      setMessage(t("recruiter-job-saved"));
    } catch (cause) {
      void dialog.showErrorDialog(
        cause instanceof Error
          ? cause.message
          : t("recruiter-job-update-error"),
      );
    } finally {
      setBusy(false);
    }
  }
  async function mutate(action: () => Promise<unknown>) {
    setBusy(true);
    try {
      await action();
      await reload();
      setSelected(null);
    } catch (cause) {
      void dialog.showErrorDialog(
        cause instanceof Error
          ? cause.message
          : t("recruiter-status-update-error"),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <BaseLayout className="interview-page">
      {
        <div className={"iv-810"}>
          <div className={"iv-708"}>
            <div>
              <h1 className={"interview-type interview-h4 iv-703"}>
                {t("web-ui-094")}
              </h1>
              <div className={"interview-type interview-body1 iv-704"}>
                {t("recruiter-create-role-description")}
              </div>
            </div>
            <Button
              variant={"default"}
              type={"button"}
              onClick={openCreate}
              disabled={!orgs.length}
              className={"iv-707"}
              style={{ "--iv-707-0": primary } as CSSProperties}
            >
              {<HugeiconsIcon icon={Add01Icon} size={20}></HugeiconsIcon>}
              {t("web-ui-150")}
            </Button>
          </div>
          {!orgs.length && (
            <Alert variant={"default"}>
              <AlertDescription>
                {t("recruiter-company-setup-note")}
              </AlertDescription>
              {
                <Button
                  variant={"ghost"}
                  size={"sm"}
                  type={"button"}
                  onClick={() => onGo("settings")}
                >
                  {t("web-ui-151")}
                </Button>
              }
            </Alert>
          )}
          {message && (
            <Alert variant={"default"}>
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          )}
          <div className={"iv-809"}>
            <Card
              className={"interview-card iv-723"}
              style={{ "--iv-723-0": "1px solid " + border } as CSSProperties}
            >
              <CardContent className={"iv-722"}>
                <div className={"iv-720"}>
                  <Field className="interview-field">
                    <Input
                      id={"field-opportunities-712"}
                      aria-label={t("web-ui-153")}
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder={t("web-ui-153")}
                      className={"interview-input iv-713"}
                    ></Input>
                  </Field>
                  <Select
                    value={String(status) || "__all__"}
                    onValueChange={(value) =>
                      setStatus(value === "__all__" ? "" : value)
                    }
                  >
                    <SelectTrigger
                      className="interview-select"
                      aria-label={t("web-ui-078")}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem
                        value={String("") || "__all__"}
                        key={String("") || "__all__"}
                      >
                        {t("web-ui-071")}
                      </SelectItem>
                      <SelectItem
                        value={String("DRAFT") || "__all__"}
                        key={String("DRAFT") || "__all__"}
                      >
                        {t("web-ui-072")}
                      </SelectItem>
                      <SelectItem
                        value={String("PUBLISHED") || "__all__"}
                        key={String("PUBLISHED") || "__all__"}
                      >
                        {t("web-ui-073")}
                      </SelectItem>
                      <SelectItem
                        value={String("CLOSED") || "__all__"}
                        key={String("CLOSED") || "__all__"}
                      >
                        {t("web-ui-074")}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    variant={"outline"}
                    type={"button"}
                    onClick={() => {
                      setSearch("");
                      setStatus("");
                    }}
                    className={"iv-719"}
                    style={
                      {
                        "--iv-719-0": border,
                        "--iv-719-1": ink,
                      } as CSSProperties
                    }
                  >
                    {
                      <HugeiconsIcon
                        icon={FilterHorizontalIcon}
                        size={20}
                      ></HugeiconsIcon>
                    }
                    {t("web-ui-062")}
                  </Button>
                </div>
                {loading ? (
                  <div className={"interview-type interview-body1 iv-721"}>
                    {t("web-ui-154")}
                  </div>
                ) : (
                  <OpportunityTable rows={rows} onSelect={openEdit} />
                )}
              </CardContent>
            </Card>
            <Dialog
              open={Boolean(selected)}
              onOpenChange={(open) => {
                if (!open)
                  (() => {
                    if (!busy) setSelected(null);
                  })();
              }}
            >
              <DialogCAS
                loadingFooter={busy}
                title={
                  selected?.id ? t("web-extra-ui-036") : t("web-extra-ui-037")
                }
                footer={
                  selected && (
                    <>
                      {selected?.id ? (
                        <>
                          <Button
                            variant={"default"}
                            type={"button"}
                            disabled={
                              busy ||
                              !validScoring(form) ||
                              selected.status === "CLOSED" ||
                              form.title.trim().length < 2 ||
                              form.description.trim().length < 10
                            }
                            onClick={() =>
                              void update({
                                title: form.title.trim(),
                                description: form.description.trim(),
                                location: form.location.trim() || null,
                                workplace: form.workplace || null,
                                requiredSkills: parseSkills(
                                  form.requiredSkills,
                                ),
                                preferredSkills: parseSkills(
                                  form.preferredSkills,
                                ),
                                requiredWeight: Number(form.requiredWeight),
                                preferredWeight: Number(form.preferredWeight),
                                contextWeight: Number(form.contextWeight),
                                matchThreshold: Number(form.matchThreshold),
                              })
                            }
                            className={"iv-802"}
                            style={{ "--iv-802-0": primary } as CSSProperties}
                          >
                            {t("web-ui-175")}
                          </Button>
                          {selected.status === "DRAFT" && (
                            <Button
                              variant={"outline"}
                              type={"button"}
                              disabled={
                                busy ||
                                selected.organization.status !== "VERIFIED"
                              }
                              onClick={() =>
                                void mutate(() =>
                                  api.publish(token, selected.id),
                                )
                              }
                            >
                              {t("web-ui-081")}
                            </Button>
                          )}
                          {selected.status !== "CLOSED" && (
                            <Button
                              variant={"outline"}
                              type={"button"}
                              disabled={busy}
                              onClick={() =>
                                void mutate(() =>
                                  api.closeOpportunity(token, selected.id),
                                )
                              }
                            >
                              {t("web-ui-176")}
                            </Button>
                          )}
                        </>
                      ) : (
                        <Button
                          variant={"default"}
                          type={"button"}
                          onClick={() => void create()}
                          disabled={
                            busy ||
                            !validScoring(form) ||
                            !orgs.length ||
                            form.title.trim().length < 2 ||
                            form.description.trim().length < 10
                          }
                          className={"iv-805"}
                          style={{ "--iv-805-0": primary } as CSSProperties}
                        >
                          {busy ? t("web-extra-ui-046") : t("web-extra-ui-038")}
                        </Button>
                      )}
                      <Button
                        variant={"outline"}
                        type={"button"}
                        disabled={busy}
                        onClick={() => setSelected(null)}
                      >
                        {t("web-ui-087")}
                      </Button>
                    </>
                  )
                }
                className="interview-dialog"
              >
                {selected && (
                  <>
                    <div className={"interview-dialog-body iv-801"}>
                      <div className={"iv-800"}>
                        <Field className="interview-field">
                          <FieldLabel htmlFor={"field-opportunities-771"}>
                            {t("web-ui-156")}
                          </FieldLabel>
                          <Input
                            id={"field-opportunities-771"}
                            value={form.title}
                            onChange={(event) =>
                              setForm({ ...form, title: event.target.value })
                            }
                            required
                            className={"interview-input"}
                          ></Input>
                        </Field>
                        <Field className="interview-field">
                          <FieldLabel htmlFor={"field-opportunities-773"}>
                            {t("web-ui-157")}
                          </FieldLabel>
                          <Textarea
                            rows={4}
                            id={"field-opportunities-773"}
                            aria-describedby={"field-opportunities-773-help"}
                            value={form.description}
                            onChange={(event) =>
                              setForm({
                                ...form,
                                description: event.target.value,
                              })
                            }
                            required
                            className={"interview-input"}
                          ></Textarea>
                          <FieldDescription id={"field-opportunities-773-help"}>
                            {t("web-ui-158")}
                          </FieldDescription>
                        </Field>
                        <div className={"iv-783"}>
                          <Field className="interview-field">
                            <FieldLabel htmlFor={"field-opportunities-775"}>
                              {t("web-ui-148")}
                            </FieldLabel>
                            <Input
                              id={"field-opportunities-775"}
                              value={form.location}
                              onChange={(event) =>
                                setForm({
                                  ...form,
                                  location: event.target.value,
                                })
                              }
                              className={"interview-input"}
                            ></Input>
                          </Field>
                          <Select
                            value={String(form.workplace) || "__all__"}
                            onValueChange={(value) =>
                              setForm({
                                ...form,
                                workplace: value === "__all__" ? "" : value,
                              })
                            }
                          >
                            <SelectTrigger
                              className="interview-select"
                              aria-label={t("web-ui-160")}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem
                                value={String("") || "__all__"}
                                key={String("") || "__all__"}
                              >
                                <em>{t("web-ui-159")}</em>
                              </SelectItem>
                              <SelectItem
                                value={String("Hybrid") || "__all__"}
                                key={String("Hybrid") || "__all__"}
                              >
                                {t("recruiter-workplace-hybrid")}
                              </SelectItem>
                              <SelectItem
                                value={String("Onsite") || "__all__"}
                                key={String("Onsite") || "__all__"}
                              >
                                {t("web-ui-161")}
                              </SelectItem>
                              <SelectItem
                                value={String("Remote") || "__all__"}
                                key={String("Remote") || "__all__"}
                              >
                                {t("web-ui-162")}
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <Field className="interview-field">
                          <FieldLabel htmlFor={"field-opportunities-784"}>
                            {t("web-ui-163")}
                          </FieldLabel>
                          <Input
                            id={"field-opportunities-784"}
                            aria-describedby={"field-opportunities-784-help"}
                            value={form.requiredSkills}
                            onChange={(event) =>
                              setForm({
                                ...form,
                                requiredSkills: event.target.value,
                              })
                            }
                            className={"interview-input"}
                          ></Input>
                          <FieldDescription id={"field-opportunities-784-help"}>
                            {t("web-ui-164")}
                          </FieldDescription>
                        </Field>
                        <Field className="interview-field">
                          <FieldLabel htmlFor={"field-opportunities-786"}>
                            {t("web-ui-165")}
                          </FieldLabel>
                          <Input
                            id={"field-opportunities-786"}
                            aria-describedby={"field-opportunities-786-help"}
                            value={form.preferredSkills}
                            onChange={(event) =>
                              setForm({
                                ...form,
                                preferredSkills: event.target.value,
                              })
                            }
                            className={"interview-input"}
                          ></Input>
                          <FieldDescription id={"field-opportunities-786-help"}>
                            {t("web-ui-166")}
                          </FieldDescription>
                        </Field>
                        <div
                          className={"interview-type interview-body1 iv-788"}
                        >
                          {t("recruiter-cv-match-criteria")}
                        </div>
                        <div className={"iv-797"}>
                          <Field className="interview-field">
                            <FieldLabel htmlFor={"field-opportunities-789"}>
                              {t("recruiter-required-skill-weight")}
                            </FieldLabel>
                            <Input
                              {...{ min: 0, max: 100, step: 1 }}
                              id={"field-opportunities-789"}
                              type={"number"}
                              value={form.requiredWeight}
                              onChange={(event) =>
                                setForm({
                                  ...form,
                                  requiredWeight: event.target.value,
                                })
                              }
                              className={"interview-input"}
                            ></Input>
                          </Field>
                          <Field className="interview-field">
                            <FieldLabel htmlFor={"field-opportunities-791"}>
                              {t("recruiter-preferred-skill-weight")}
                            </FieldLabel>
                            <Input
                              {...{ min: 0, max: 100, step: 1 }}
                              id={"field-opportunities-791"}
                              type={"number"}
                              value={form.preferredWeight}
                              onChange={(event) =>
                                setForm({
                                  ...form,
                                  preferredWeight: event.target.value,
                                })
                              }
                              className={"interview-input"}
                            ></Input>
                          </Field>
                          <Field className="interview-field">
                            <FieldLabel htmlFor={"field-opportunities-793"}>
                              {t("recruiter-role-context-weight")}
                            </FieldLabel>
                            <Input
                              {...{ min: 0, max: 100, step: 1 }}
                              id={"field-opportunities-793"}
                              type={"number"}
                              value={form.contextWeight}
                              onChange={(event) =>
                                setForm({
                                  ...form,
                                  contextWeight: event.target.value,
                                })
                              }
                              className={"interview-input"}
                            ></Input>
                          </Field>
                          <Field className="interview-field">
                            <FieldLabel htmlFor={"field-opportunities-795"}>
                              {t("recruiter-match-threshold")}
                            </FieldLabel>
                            <Input
                              {...{ min: 0, max: 100, step: 1 }}
                              id={"field-opportunities-795"}
                              type={"number"}
                              value={form.matchThreshold}
                              onChange={(event) =>
                                setForm({
                                  ...form,
                                  matchThreshold: event.target.value,
                                })
                              }
                              className={"interview-input"}
                            ></Input>
                          </Field>
                        </div>
                        <span
                          className={"interview-type interview-caption iv-798"}
                          style={
                            {
                              "--iv-798-0": validScoring(form)
                                ? "var(--muted-foreground)"
                                : "var(--destructive)",
                            } as CSSProperties
                          }
                        >
                          {t("recruiter-weights-total-helper")}
                        </span>
                        {selected.id &&
                          selected.organization.status !== "VERIFIED" && (
                            <Alert variant={"default"}>
                              <AlertDescription>
                                {t("web-ui-173")}{" "}
                                {selected.organization.status === "SUSPENDED"
                                  ? t("web-ui-091")
                                  : t("web-ui-061")}
                                {t("web-ui-174")}
                              </AlertDescription>
                            </Alert>
                          )}
                      </div>
                    </div>
                    {null}
                  </>
                )}
              </DialogCAS>
            </Dialog>
          </div>
        </div>
      }
    </BaseLayout>
  );
}
