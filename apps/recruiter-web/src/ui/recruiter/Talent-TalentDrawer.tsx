import {
  BaseLayout,
  DataTable,
  DialogCAS,
  type DataTableColumnDef,
  useDialog,
} from "@cas/common-ui";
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
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Progress,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
} from "@cas/common-ui/shadcn";
import {
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  InformationCircleIcon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { Opportunity, RecruiterApplication } from "@interview/contracts";
import {
  useWorkspaceRefreshListener,
  workspaceTokens,
} from "@interview/design-system";
import type { CSSProperties, ChangeEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "../../i18n";
import { api } from "../../infrastructure/apiClient";
const { primary, primarySoft, primaryTint, success, warning } = workspaceTokens;
const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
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
      current ? (items.find((item) => item.id === current.id) ?? null) : null,
    );
  };
  useEffect(() => {
    let active = true;
    api
      .opportunities(token)
      .then((items) => {
        if (!active) return;
        setOpps(items);
        setJob((current) =>
          current && items.some((item) => item.id === current)
            ? current
            : (items[0]?.id ?? ""),
        );
      })
      .catch(() => {
        if (active) setOpps([]);
      });
    return () => {
      active = false;
    };
  }, [token]);
  useEffect(() => {
    if (!job) {
      applyRows([]);
      return undefined;
    }
    let active = true;
    api
      .applications(token, job)
      .then((items) => {
        if (active) applyRows(items);
      })
      .catch(() => {
        if (active) applyRows([]);
      });
    return () => {
      active = false;
    };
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
  const columns = useMemo<DataTableColumnDef<RecruiterApplication>[]>(
    () => [
      {
        id: "applicant",
        accessorFn: (app) => `${app.learner.displayName} ${app.learner.email ?? ""}`,
        header: t("web-ui-077"),
        minSize: 220,
        enableColumnFilter: true,
        meta: {
          filter: {
            variant: "search",
            placeholder: t("web-ui-190"),
          },
        },
        cell: ({ row: tableRow }) => {
          const app = tableRow.original;
          return (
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
                <span className={"interview-type interview-caption iv-891"}>
                  {app.learner.email ?? t("web-extra-ui-041")}
                </span>
              </div>
            </div>
          );
        },
      },
      {
        id: "compatibilityScore",
        accessorFn: (app) => app.compatibilityScore ?? -1,
        header: t("web-ui-193"),
        type: "number",
        minSize: 130,
        cell: ({ row: tableRow }) => {
          const app = tableRow.original;
          return (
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
              {app.compatibilityScore == null
                ? "\u2014"
                : `${app.compatibilityScore.toFixed(0)}%`}
            </div>
          );
        },
      },
      {
        id: "readinessScore",
        accessorFn: (app) => app.readinessScore ?? -1,
        header: t("web-ui-194"),
        type: "number",
        minSize: 130,
        cell: ({ row: tableRow }) => (
          <>{tableRow.original.readinessScore?.toFixed(0) ?? "\u2014"}</>
        ),
      },
      {
        id: "practiceScore",
        accessorFn: (app) => app.practiceSummary.averageScore ?? -1,
        header: t("web-ui-195"),
        type: "number",
        minSize: 140,
        cell: ({ row: tableRow }) => (
          <>
            {tableRow.original.practiceSummary.averageScore?.toFixed(1) ??
              "\u2014"}
          </>
        ),
      },
      {
        accessorKey: "status",
        header: t("web-ui-078"),
        textAlign: "center",
        minSize: 155,
        enableColumnFilter: true,
        meta: {
          filter: {
            variant: "faceted",
            placeholder: t("web-ui-078"),
            options: [
              { value: "APPLIED", label: t("web-ui-191") },
              { value: "SHORTLISTED", label: t("recruiter-shortlisted") },
              { value: "REJECTED", label: t("web-ui-192") },
            ],
          },
        },
        cell: ({ row: tableRow }) => {
          const app = tableRow.original;
          return (
            <Badge
              appearance="raised"
              variant="secondary"
              data-tone={
                app.status === "SHORTLISTED"
                  ? "success"
                  : app.status === "REJECTED"
                    ? "danger"
                    : app.status === "APPLIED"
                      ? "info"
                      : "neutral"
              }
              className={"table-badge interview-status"}
            >
              <HugeiconsIcon
                icon={
                  app.status === "SHORTLISTED"
                    ? CheckmarkCircle02Icon
                    : app.status === "REJECTED"
                      ? Cancel01Icon
                      : app.status === "APPLIED"
                        ? InformationCircleIcon
                        : Clock01Icon
                }
                size={12}
                aria-hidden="true"
              />
              {app.status === "APPLIED"
                ? t("web-ui-191")
                : app.status === "SHORTLISTED"
                  ? t("recruiter-shortlisted")
                  : app.status === "REJECTED"
                    ? t("web-ui-192")
                    : t("web-extra-ui-048")}
            </Badge>
          );
        },
      },
    ],
    [t],
  );

  return (
    <BaseLayout fillHeight className="interview-page">
      <div className="interview-table-shell">
        <DataTable
          tableId="recruiter-talent"
          mobileLayout="scroll"
          pageSize={20}
          pageSizeOptions={DEFAULT_PAGE_SIZE_OPTIONS}
          getRowId={(app) => app.id}
          data={filtered}
          columns={columns}
          fillHeight
          stickyHeader
          stripedRows
          enableSorting
          enableColumnPinning
          enableColumnResizing
          enableColumnReordering
          enableRowGrouping
          filterDisplay="popover"
          onRowClick={(app) => setSelected(app)}
          className="interview-data-table"
          toolbarLeading={
            <div className="interview-table-toolbar">
              <Select
                value={String(job) || "__all__"}
                onValueChange={(value) =>
                  setJob(value === "__all__" ? "" : value)
                }
              >
                <SelectTrigger
                  className="interview-select"
                  aria-label={t("web-ui-189")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">{t("web-ui-189")}</SelectItem>
                  {opps.map((item) => (
                    <SelectItem value={String(item.id)} key={item.id}>
                      {item.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <InputGroup className="app-search-field">
                <InputGroupInput
                  id={"field-talent-talentdrawer-854"}
                  aria-label={t("web-ui-190")}
                  value={query}
                  onChange={(event: ChangeEvent<HTMLInputElement>) =>
                    setQuery(event.target.value)
                  }
                  placeholder={t("web-ui-190")}
                />
                <InputGroupAddon align="inline-end">
                  <HugeiconsIcon icon={Search01Icon} size={16} />
                </InputGroupAddon>
              </InputGroup>
            </div>
          }
        />
        <TalentDialog
          token={token}
          application={selected}
          onClose={() => setSelected(null)}
          onOpenConversation={onOpenConversation}
          onUpdated={(updated) => {
            setApps((current) =>
              current.map((item) => (item.id === updated.id ? updated : item)),
            );
            setSelected(updated);
          }}
        />
      </div>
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
  useEffect(() => {
    setMessageError("");
  }, [application?.id]);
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
                    {application.compatibilityScore == null
                      ? "\u2014"
                      : `${application.compatibilityScore.toFixed(0)}%`}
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
