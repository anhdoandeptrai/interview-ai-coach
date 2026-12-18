import { BaseLayout, DataTable, DialogCAS, useDialog } from "@cas/common-ui";
import {
  Alert,
  AlertDescription,
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  Field,
  Input,
  Progress,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
} from "@cas/common-ui/shadcn";
import { FilterHorizontalIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { Opportunity, RecruiterApplication } from "@interview/contracts";
import {
  useWorkspaceRefreshListener,
  workspaceTokens,
} from "@interview/design-system";
import type { CSSProperties } from "react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "../../i18n";
import { api } from "../../infrastructure/apiClient";
const { primary, border, ink, primarySoft, primaryTint, success, warning } =
  workspaceTokens;
export function Talent({
  token,
  onOpenConversation,
}: {
  token: string;
  onOpenConversation: (conversationId: string) => void;
}) {
  const { t } = useTranslation();
  const [opps, setOpps] = useState<Opportunity[]>([]);
  const [job, setJob] = useState("");
  const [apps, setApps] = useState<RecruiterApplication[]>([]);
  const [selected, setSelected] = useState<RecruiterApplication | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const applyRows = (items: RecruiterApplication[]) => {
    setApps(items);
    setSelected((current) =>
      current
        ? (items.find((item) => item.id === current.id) ?? current)
        : null,
    );
  };
  useEffect(() => {
    api
      .opportunities(token)
      .then((items) => {
        setOpps(items);
        if (items[0]) setJob(items[0].id);
      })
      .catch(() => setOpps([]));
  }, [token]);
  useEffect(() => {
    if (job)
      api
        .applications(token, job)
        .then(applyRows)
        .catch(() => applyRows([]));
  }, [token, job]);
  const refreshFromServer = () => {
    void api
      .opportunities(token)
      .then((items) => {
        setOpps(items);
        if (job && items.some((item) => item.id === job)) {
          return api.applications(token, job).then(applyRows);
        }
        if (!job && items[0]) {
          setJob(items[0].id);
          return api.applications(token, items[0].id).then(applyRows);
        }
        if (!items.length) setApps([]);
        return undefined;
      })
      .catch(() => undefined);
  };
  useWorkspaceRefreshListener(refreshFromServer);
  const filtered = useMemo(
    () =>
      apps.filter(
        (app) =>
          (!query.trim() ||
            `${app.learner.displayName} ${app.learner.email ?? ""}`
              .toLowerCase()
              .includes(query.trim().toLowerCase())) &&
          (!status || app.status === status),
      ),
    [apps, query, status],
  );
  return (
    <BaseLayout className="interview-page">
      {
        <div className={"iv-897"}>
          <div>
            <h1 className={"interview-type interview-h4 iv-849"}>
              {t("web-ui-077")}
            </h1>
            <div className={"interview-type interview-body1 iv-850"}>
              {t("web-ui-188")}
            </div>
          </div>
          <Card
            className={"interview-card iv-864"}
            style={{ "--iv-864-0": "1px solid " + border } as CSSProperties}
          >
            <CardContent className={"iv-863"}>
              <div className={"iv-862"}>
                <Select
                  value={String(job) || "__all__"}
                  onValueChange={(value) =>
                    setJob(value === "__all__" ? "" : value)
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
                      {t("web-ui-189")}
                    </SelectItem>
                    {opps.map((item) => (
                      <SelectItem
                        value={String(item.id) || "__all__"}
                        key={String(item.id) || "__all__"}
                      >
                        {item.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Field className="interview-field">
                  <Input
                    id={"field-talent-talentdrawer-854"}
                    aria-label={t("web-ui-190")}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={t("web-ui-190")}
                    className={"interview-input iv-855"}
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
                      value={String("APPLIED") || "__all__"}
                      key={String("APPLIED") || "__all__"}
                    >
                      {t("web-ui-191")}
                    </SelectItem>
                    <SelectItem
                      value={String("SHORTLISTED") || "__all__"}
                      key={String("SHORTLISTED") || "__all__"}
                    >
                      {t("recruiter-shortlisted")}
                    </SelectItem>
                    <SelectItem
                      value={String("REJECTED") || "__all__"}
                      key={String("REJECTED") || "__all__"}
                    >
                      {t("web-ui-192")}
                    </SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  variant={"outline"}
                  type={"button"}
                  onClick={() => {
                    setQuery("");
                    setStatus("");
                  }}
                  className={"iv-861"}
                  style={
                    { "--iv-861-0": border, "--iv-861-1": ink } as CSSProperties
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
            </CardContent>
          </Card>
          <Card
            className={"interview-card iv-896"}
            style={{ "--iv-896-0": "1px solid " + border } as CSSProperties}
          >
            <DataTable
              mobileLayout="scroll"
              pageSize={Math.max(filtered.length, 1)}
              persistence={{
                enabled: false,
                tableId: "Talent-TalentDrawer.tsx",
              }}
              data={filtered}
              columns={[
                {
                  id: "column-0",
                  header: () => <>{t("web-ui-077")}</>,
                  minSize: 140,
                  enableSorting: false,
                  cell: ({
                    row: tableRow,
                  }: {
                    row: {
                      original: (typeof filtered)[number];
                      index: number;
                    };
                  }) => {
                    const app = tableRow.original;
                    return (
                      <>
                        <div className={"iv-893"}>
                          <Avatar
                            className={"iv-889"}
                            style={
                              {
                                "--iv-889-0": primaryTint,
                                "--iv-889-1": "var(--interview-link)",
                              } as CSSProperties
                            }
                          >
                            <AvatarFallback>
                              {app.learner.displayName.slice(0, 1)}
                            </AvatarFallback>
                          </Avatar>
                          <div className={"iv-892"}>
                            <div
                              className={
                                "interview-type interview-body1 interview-truncate iv-890"
                              }
                            >
                              {app.learner.displayName}
                            </div>
                            <span
                              className={
                                "interview-type interview-caption iv-891"
                              }
                            >
                              {app.learner.email ?? t("web-extra-ui-041")}
                            </span>
                          </div>
                        </div>
                      </>
                    );
                  },
                },
                {
                  id: "column-1",
                  header: () => <>{t("web-ui-193")}</>,
                  minSize: 140,
                  enableSorting: false,
                  cell: ({
                    row: tableRow,
                  }: {
                    row: {
                      original: (typeof filtered)[number];
                      index: number;
                    };
                  }) => {
                    const app = tableRow.original;
                    return (
                      <>
                        <div
                          className={"interview-type interview-body1 iv-894"}
                          style={
                            {
                              "--iv-894-0":
                                app.compatibilityScore != null &&
                                app.compatibilityScore >= app.matchThreshold
                                  ? success
                                  : warning,
                            } as CSSProperties
                          }
                        >
                          {app.compatibilityScore?.toFixed(0) ?? "\u2014"}%
                        </div>
                      </>
                    );
                  },
                },
                {
                  id: "column-2",
                  header: () => <>{t("web-ui-194")}</>,
                  minSize: 140,
                  enableSorting: false,
                  cell: ({
                    row: tableRow,
                  }: {
                    row: {
                      original: (typeof filtered)[number];
                      index: number;
                    };
                  }) => {
                    const app = tableRow.original;
                    return <>{app.readinessScore?.toFixed(0) ?? "\u2014"}</>;
                  },
                },
                {
                  id: "column-3",
                  header: () => <>{t("web-ui-195")}</>,
                  minSize: 140,
                  enableSorting: false,
                  cell: ({
                    row: tableRow,
                  }: {
                    row: {
                      original: (typeof filtered)[number];
                      index: number;
                    };
                  }) => {
                    const app = tableRow.original;
                    return (
                      <>
                        {app.practiceSummary.averageScore?.toFixed(1) ??
                          "\u2014"}
                      </>
                    );
                  },
                },
                {
                  id: "column-4",
                  header: () => <>{t("web-ui-078")}</>,
                  minSize: 140,
                  enableSorting: false,
                  cell: ({
                    row: tableRow,
                  }: {
                    row: {
                      original: (typeof filtered)[number];
                      index: number;
                    };
                  }) => {
                    const app = tableRow.original;
                    return (
                      <>
                        <Badge
                          data-tone={
                            app.status === "SHORTLISTED"
                              ? "success"
                              : app.status === "REJECTED"
                                ? "error"
                                : app.status === "APPLIED"
                                  ? "info"
                                  : "default"
                          }
                          className={"interview-status"}
                        >
                          {app.status === "APPLIED"
                            ? t("web-ui-191")
                            : app.status === "SHORTLISTED"
                              ? t("recruiter-shortlisted")
                              : app.status === "REJECTED"
                                ? t("web-ui-192")
                                : t("web-extra-ui-048")}
                        </Badge>
                      </>
                    );
                  },
                },
              ]}
              onRowClick={(app) => {
                (() => setSelected(app))();
              }}
              pagination="none"
              total="none"
              disableView
              enableRowSelection={false}
              showRowNumber={false}
              className="interview-data-table"
            />
          </Card>
          <TalentDialog
            token={token}
            application={selected}
            onClose={() => setSelected(null)}
            onOpenConversation={onOpenConversation}
            onUpdated={(updated) => {
              setApps((current) =>
                current.map((item) =>
                  item.id === updated.id ? updated : item,
                ),
              );
              setSelected(updated);
            }}
          />
        </div>
      }
    </BaseLayout>
  );
}
export function TalentDialog({
  token,
  application,
  onClose,
  onUpdated,
  onOpenConversation,
}: {
  token: string;
  application: RecruiterApplication | null;
  onClose: () => void;
  onUpdated?: (application: RecruiterApplication) => void;
  onOpenConversation: (conversationId: string) => void;
}) {
  const dialog = useDialog();
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [messageError, setMessageError] = useState("");
  async function updateStatus(status: RecruiterApplication["status"]) {
    if (!application) return;
    setBusy(true);
    setMessageError("");
    try {
      onUpdated?.(
        await api.updateApplicationStatus(token, application.id, status),
      );
    } catch (cause) {
      setMessageError(
        cause instanceof Error
          ? cause.message
          : t("recruiter-application-status-error"),
      );
      void dialog.showErrorDialog(
        cause instanceof Error
          ? cause.message
          : t("recruiter-application-status-error"),
      );
    } finally {
      setBusy(false);
    }
  }
  async function invite() {
    if (!application) return;
    setBusy(true);
    setMessageError("");
    try {
      onUpdated?.(await api.inviteToInterview(token, application.id));
    } catch (cause) {
      setMessageError(
        cause instanceof Error
          ? cause.message
          : t("recruiter-invitation-error"),
      );
      void dialog.showErrorDialog(
        cause instanceof Error
          ? cause.message
          : t("recruiter-invitation-error"),
      );
    } finally {
      setBusy(false);
    }
  }
  async function message() {
    if (!application || busy) return;
    setBusy(true);
    setMessageError("");
    try {
      // Reuse the application's conversation so the recruiter and learner stay in one thread.
      const conversation = await api.createConversation(token, application.id);
      onClose();
      onOpenConversation(conversation.conversationId);
    } catch (cause) {
      setMessageError(
        cause instanceof Error
          ? cause.message
          : t("recruiter-conversation-open-error"),
      );
      void dialog.showErrorDialog(
        cause instanceof Error
          ? cause.message
          : t("recruiter-conversation-open-error"),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open={Boolean(application)}
      onOpenChange={(open) => {
        if (!open)
          (() => {
            if (!busy) onClose();
          })();
      }}
    >
      <DialogCAS
        loadingFooter={busy}
        title={t("web-ui-197")}
        footer={
          application && (
            <>
              <Button
                variant={"default"}
                type={"button"}
                disabled={busy}
                onClick={invite}
                className={"interview-full-width iv-963"}
                style={{ "--iv-963-0": primary } as CSSProperties}
              >
                {t("web-ui-201")}
              </Button>
              <Button
                variant={"outline"}
                type={"button"}
                disabled={busy}
                onClick={() => void updateStatus("SHORTLISTED")}
                className={"interview-full-width iv-964"}
              >
                {t("recruiter-shortlist-action")}
              </Button>
              <Button
                variant={"outline"}
                type={"button"}
                disabled={busy}
                onClick={() => void updateStatus("REJECTED")}
                className={"interview-full-width iv-965"}
              >
                {t("web-ui-203")}
              </Button>
              <Button
                variant={"outline"}
                type={"button"}
                disabled={busy || !application.learner.allowRecruiterMessages}
                onClick={() => void message()}
                className={"interview-full-width iv-966"}
              >
                {busy ? t("web-extra-ui-044") : t("web-extra-ui-045")}
              </Button>
            </>
          )
        }
        className="interview-dialog"
      >
        {application && (
          <>
            <div className={"interview-dialog-body iv-962"}>
              <div className={"iv-961"}>
                <div className={"iv-942"}>
                  <Avatar
                    className={"iv-938"}
                    style={
                      {
                        "--iv-938-0": primaryTint,
                        "--iv-938-1": "var(--interview-link)",
                      } as CSSProperties
                    }
                  >
                    <AvatarFallback>
                      {application.learner.displayName.slice(0, 1)}
                    </AvatarFallback>
                  </Avatar>
                  <div className={"iv-941"}>
                    <div className={"interview-type interview-body1 iv-939"}>
                      {application.learner.displayName}
                    </div>
                    <div className={"interview-type interview-body1 iv-940"}>
                      {application.learner.email ?? t("web-extra-ui-041")}
                    </div>
                  </div>
                </div>
                <Separator></Separator>
                <div>
                  <div className={"interview-type interview-overline iv-944"}>
                    {t("web-ui-198")}
                  </div>
                  <div
                    className={"interview-type interview-body1 iv-945"}
                    style={
                      {
                        "--iv-945-0":
                          application.compatibilityScore != null &&
                          application.compatibilityScore >=
                            application.matchThreshold
                            ? success
                            : warning,
                      } as CSSProperties
                    }
                  >
                    {application.compatibilityScore?.toFixed(0) ?? "\u2014"}%
                  </div>
                  <Progress
                    value={application.compatibilityScore ?? 0}
                    className={"iv-946"}
                    style={{ "--iv-946-0": primarySoft } as CSSProperties}
                  ></Progress>
                </div>
                <div className={"iv-956"}>
                  <Card className={"interview-card"}>
                    <CardContent>
                      <span className={"interview-type interview-caption"}>
                        {t("web-ui-055")}
                      </span>
                      <div className={"interview-type interview-body1 iv-949"}>
                        {application.practiceSummary.averageScore?.toFixed(1) ??
                          "\u2014"}
                      </div>
                    </CardContent>
                  </Card>
                  <Card className={"interview-card"}>
                    <CardContent>
                      <span className={"interview-type interview-caption"}>
                        {t("web-ui-199")}
                      </span>
                      <div className={"interview-type interview-body1 iv-953"}>
                        {application.practiceSummary.evaluatedSessions}
                      </div>
                    </CardContent>
                  </Card>
                </div>
                <Card className={"interview-card iv-959"}>
                  <div className={"interview-type interview-body1 iv-957"}>
                    {t("web-ui-200")}{" "}
                    {application.cv?.filename ?? t("web-extra-ui-042")}
                  </div>
                  <div className={"interview-type interview-body2 iv-958"}>
                    {application.matchingSkills.length
                      ? t("recruiter-matching-skills", {
                          skills: application.matchingSkills.join(", "),
                        })
                      : t("web-extra-ui-043")}
                  </div>
                </Card>
                {messageError && (
                  <Alert variant={"destructive"}>
                    <AlertDescription>{messageError}</AlertDescription>
                  </Alert>
                )}
              </div>
            </div>
            {null}
          </>
        )}
      </DialogCAS>
    </Dialog>
  );
}
export const TalentDrawer = TalentDialog;
