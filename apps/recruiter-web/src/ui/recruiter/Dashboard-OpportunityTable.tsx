import {
  BaseLayout,
  DataTable,
  DialogCAS,
  type DataTableColumnDef,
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
} from "@cas/common-ui/shadcn";
import {
  Add01Icon,
  Analytics01Icon,
  Briefcase01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Message01Icon,
  MoreHorizontalIcon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type {
  Conversation,
  Opportunity,
  RecruiterApplication,
} from "@interview/contracts";
import {
  useWorkspaceRefreshListener,
  WorkspaceKpi,
  WorkspaceLoading,
  workspaceTokens,
} from "@interview/design-system";
import type { CSSProperties, ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "../../i18n";
import { api } from "../../infrastructure/apiClient";
const {
  primary,
  border,
  primaryTint,
  success,
  successSoft,
  warningSoft,
  tertiarySoft,
} = workspaceTokens;
type Page = "dashboard" | "opportunities" | "talent" | "inbox" | "settings";
export function Dashboard({
  token,
  userId,
  onGo,
}: {
  token: string;
  userId: string;
  onGo: (page: Page) => void;
}) {
  const { t } = useTranslation();
  const [opps, setOpps] = useState<Opportunity[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [applications, setApplications] = useState<RecruiterApplication[]>([]);
  const [selectedOpportunity, setSelectedOpportunity] =
    useState<Opportunity | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      setError("");
      const [items, chats] = await Promise.all([
        api.opportunities(token),
        api.conversations(token),
      ]);
      setOpps(items);
      setConversations(chats);
      const all = await Promise.all(
        items.map((item) => api.applications(token, item.id).catch(() => [])),
      );
      setApplications(all.flat());
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t("common-something-went-wrong"),
      );
    } finally {
      setBusy(false);
    }
  }, [t, token]);
  useEffect(() => {
    void load();
  }, [load]);
  useWorkspaceRefreshListener(load);
  if (busy)
    return (
      <BaseLayout className="interview-page">{<WorkspaceLoading />}</BaseLayout>
    );
  const published = opps.filter((item) => item.status === "PUBLISHED").length;
  const shortlisted = applications.filter(
    (item) => item.status === "SHORTLISTED",
  ).length;
  const invited = applications.filter(
    (item) =>
      item.status === "SHORTLISTED" &&
      item.practiceSummary.completedSessions > 0,
  ).length;
  const stages = [
    { label: t("web-ui-077"), value: applications.length },
    { label: t("recruiter-shortlisted"), value: shortlisted },
    { label: t("web-ui-132"), value: invited },
  ];
  return (
    <BaseLayout className="interview-page">
      {
        <div className={"iv-605"}>
          <div className={"iv-530"}>
            <div className={"iv-527"}>
              <h1 className={"interview-type interview-h4 iv-525"}>
                {t("web-ui-133")}
              </h1>
              <div className={"interview-type interview-body1 iv-526"}>
                {t("web-ui-134")}
              </div>
            </div>
            <Button
              variant={"default"}
              type={"button"}
              onClick={() => onGo("opportunities")}
              className={"iv-529"}
              style={{ "--iv-529-0": primary } as CSSProperties}
            >
              {<HugeiconsIcon icon={Add01Icon} size={20}></HugeiconsIcon>}
              {t("web-ui-135")}
            </Button>
          </div>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className={"iv-535"}>
            <WorkspaceKpi
              icon={
                <HugeiconsIcon icon={Briefcase01Icon} size={20}></HugeiconsIcon>
              }
              label={t("web-ui-136")}
              value={published}
              trend={t("recruiter-trend-live-data")}
            />
            <WorkspaceKpi
              icon={
                <HugeiconsIcon icon={UserGroupIcon} size={20}></HugeiconsIcon>
              }
              label={t("web-ui-077")}
              value={applications.length}
              trend={t("recruiter-trend-live-data")}
            />
            <WorkspaceKpi
              icon={
                <HugeiconsIcon icon={Analytics01Icon} size={20}></HugeiconsIcon>
              }
              label={t("recruiter-shortlisted")}
              value={shortlisted}
              trend={t("recruiter-trend-live-data")}
            />
            <WorkspaceKpi
              icon={
                <HugeiconsIcon icon={Message01Icon} size={20}></HugeiconsIcon>
              }
              label={t("web-ui-137")}
              value={conversations.length}
              trend={t("recruiter-trend-live-data")}
            />
          </div>
          <div className={"iv-564"}>
            <Card
              className={"interview-card iv-546"}
              style={{ "--iv-546-0": "1px solid " + border } as CSSProperties}
            >
              <CardContent className={"iv-545"}>
                <div className={"interview-type interview-body1 iv-536"}>
                  {t("recruiter-pipeline-performance")}
                </div>
                <div className={"interview-type interview-body2 iv-537"}>
                  {t("recruiter-status-counts")}
                </div>
                <div className={"iv-544"}>
                  {stages.map((stage) => (
                    <div key={stage.label}>
                      <div className={"iv-540"}>
                        <div className={"interview-type interview-body2"}>
                          {stage.label}
                        </div>
                        <div
                          className={"interview-type interview-body1 iv-539"}
                        >
                          {stage.value}
                        </div>
                      </div>
                      <div
                        className={"iv-542"}
                        style={{ "--iv-542-0": primaryTint } as CSSProperties}
                      >
                        <div
                          className={"iv-541"}
                          style={
                            {
                              "--iv-541-0":
                                (applications.length
                                  ? (stage.value / applications.length) * 100
                                  : 0) + "%",
                              "--iv-541-1": primary,
                            } as CSSProperties
                          }
                        ></div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
            <Card
              className={"interview-card iv-563"}
              style={{ "--iv-563-0": "1px solid " + border } as CSSProperties}
            >
              <CardContent className={"iv-562"}>
                <div className={"iv-551"}>
                  <div className={"iv-549"}>
                    <div className={"interview-type interview-body1 iv-547"}>
                      {t("web-ui-140")}
                    </div>
                    <div className={"interview-type interview-body2 iv-548"}>
                      {t("web-ui-141")}
                    </div>
                  </div>
                  <Button
                    variant={"ghost"}
                    size={"sm"}
                    type={"button"}
                    onClick={() => onGo("inbox")}
                    className={"iv-550"}
                    style={
                      { "--iv-550-0": "var(--interview-link)" } as CSSProperties
                    }
                  >
                    {t("web-ui-142")}
                  </Button>
                </div>
                <div className={"iv-561"}>
                  {" "}
                  {conversations.slice(0, 4).map((conversation) => {
                    const lastMessage =
                      conversation.messages[conversation.messages.length - 1];
                    const sentByMe = lastMessage?.senderId === userId;
                    const previewBody =
                      lastMessage?.body?.trim() ||
                      (lastMessage?.attachments?.length ? t("inbox-image") : "");
                    const preview = lastMessage
                      ? `${sentByMe ? `${t("inbox-you-prefix")} ` : ""}${previewBody}`
                      : t("web-extra-ui-034");
                    const participant =
                      conversation.participants.find(
                        (entry) => entry.userId !== userId,
                      ) ?? conversation.participants[0];
                    return (
                      <Card
                        key={conversation.id}
                        className={"interview-card iv-559"}
                      >
                        <div className={"iv-558"}>
                          <Avatar
                            className={"iv-552"}
                            style={
                              {
                                "--iv-552-0": primaryTint,
                                "--iv-552-1": "var(--interview-link)",
                              } as CSSProperties
                            }
                          >
                            <AvatarFallback>
                              {participant?.user.displayName.slice(
                                0,
                                1,
                              ) ?? "U"}
                            </AvatarFallback>
                          </Avatar>
                          <div className={"iv-557"}>
                            <div
                              className={
                                "interview-type interview-body1 interview-truncate iv-553"
                              }
                            >
                              {participant?.user.displayName ??
                                t("recruiter-candidate")}
                            </div>
                            <div className={"iv-556"}>
                              <HugeiconsIcon
                                icon={Message01Icon}
                                size={20}
                                aria-hidden
                                className={"iv-554"}
                              ></HugeiconsIcon>
                              <span
                                className={
                                  "interview-type interview-caption interview-truncate iv-555"
                                }
                              >
                                {preview}
                              </span>
                            </div>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                  {!conversations.length && (
                    <div className={"interview-type interview-body1 iv-560"}>
                      {t("web-ui-143")}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
          <Card
            className={"interview-card iv-571"}
            style={{ "--iv-571-0": "1px solid " + border } as CSSProperties}
          >
            <CardContent className={"iv-570"}>
              <div className={"iv-569"}>
                <div>
                  <div className={"interview-type interview-body1 iv-565"}>
                    {t("web-ui-144")}
                  </div>
                  <div className={"interview-type interview-body2 iv-566"}>
                    {t("web-ui-145")}
                  </div>
                </div>
                <Button
                  variant={"ghost"}
                  size={"sm"}
                  type={"button"}
                  onClick={() => onGo("opportunities")}
                  className={"iv-568"}
                  style={
                    { "--iv-568-0": "var(--interview-link)" } as CSSProperties
                  }
                >
                  {t("web-ui-146")}
                </Button>
              </div>
              <OpportunityTable
                rows={opps.slice(0, 5)}
                onSelect={setSelectedOpportunity}
              />
            </CardContent>
          </Card>
          <Dialog
            open={Boolean(selectedOpportunity)}
            onOpenChange={(open) => {
              if (!open) (() => setSelectedOpportunity(null))();
            }}
          >
            <DialogCAS
              title={<>{selectedOpportunity?.title}</>}
              footer={
                selectedOpportunity && (
                  <>
                    <Button
                      variant={"ghost"}
                      type={"button"}
                      onClick={() => setSelectedOpportunity(null)}
                    >
                      {t("web-ui-087")}
                    </Button>
                    <Button
                      variant={"default"}
                      type={"button"}
                      onClick={() => {
                        setSelectedOpportunity(null);
                        onGo("opportunities");
                      }}
                      className={"iv-603"}
                      style={{ "--iv-603-0": primary } as CSSProperties}
                    >
                      {t("web-ui-146")}
                    </Button>
                  </>
                )
              }
              className="interview-dialog"
            >
              {selectedOpportunity && (
                <>
                  <div className={"interview-dialog-body"}>
                    <div className={"iv-600"}>
                      <div className={"iv-591"}>
                        <div
                          className={"interview-type interview-body2 iv-589"}
                        >
                          {selectedOpportunity.organization.name} ·{" "}
                          {selectedOpportunity.location ??
                            t("web-extra-ui-035")}
                        </div>
                        <Badge
                          data-tone={
                            selectedOpportunity.status === "PUBLISHED"
                              ? "success"
                              : selectedOpportunity.status === "CLOSED"
                                ? "default"
                                : "warning"
                          }
                          className={"interview-status"}
                        >
                          {selectedOpportunity.status === "PUBLISHED"
                            ? t("web-ui-073")
                            : selectedOpportunity.status === "CLOSED"
                              ? t("web-ui-074")
                              : t("web-ui-072")}
                        </Badge>
                      </div>
                      <div className={"interview-type interview-body1 iv-592"}>
                        {t("web-ui-157")}
                      </div>
                      <div className={"interview-type interview-body1 iv-593"}>
                        {selectedOpportunity.description}
                      </div>
                      <div className={"interview-type interview-body2"}>
                        <strong>{t("web-ui-083")}</strong>{" "}
                        {selectedOpportunity.requiredSkills.join(", ") ||
                          t("web-extra-ui-010")}
                      </div>
                      <div className={"interview-type interview-body2"}>
                        <strong>{t("web-ui-084")}</strong>{" "}
                        {selectedOpportunity.preferredSkills.join(", ") ||
                          t("web-extra-ui-010")}
                      </div>
                      <div className={"interview-type interview-body2"}>
                        <strong>{t("recruiter-cv-match-criteria")}:</strong>{" "}
                        {selectedOpportunity.requiredWeight}% ·{" "}
                        {selectedOpportunity.preferredWeight}% ·{" "}
                        {selectedOpportunity.contextWeight}%
                      </div>
                    </div>
                  </div>
                  {null}
                </>
              )}
            </DialogCAS>
          </Dialog>
        </div>
      }
    </BaseLayout>
  );
}
export function OpportunityTable({
  rows,
  onSelect,
  fillHeight = false,
  loading = false,
  tableId = "recruiter-dashboard-opportunities",
  pageSize = 10,
  toolbarLeading,
  toolbarActions,
}: {
  rows: Opportunity[];
  onSelect?: (row: Opportunity) => void;
  fillHeight?: boolean;
  loading?: boolean;
  tableId?: string;
  pageSize?: number;
  toolbarLeading?: ReactNode;
  toolbarActions?: ReactNode;
}) {
  const { t } = useTranslation();
  const columns = useMemo<DataTableColumnDef<Opportunity>[]>(
    () => [
      {
        accessorKey: "title",
        header: t("web-ui-075"),
        minSize: 240,
        enableColumnFilter: true,
        meta: {
          filter: {
            variant: "search",
            placeholder: t("web-ui-153"),
          },
        },
        cell: ({ row: tableRow }) => {
          const row = tableRow.original;
          return (
            <div>
              <div className={"interview-type interview-body1 iv-625"}>
                {row.title}
              </div>
              <span className={"interview-type interview-caption iv-626"}>
                {row.requiredSkills.slice(0, 3).join(" \u00B7 ")}
              </span>
            </div>
          );
        },
      },
      {
        id: "organization",
        accessorFn: (row) => row.organization.name,
        header: t("web-ui-076"),
        minSize: 200,
        enableColumnFilter: true,
        meta: {
          filter: {
            variant: "search",
            placeholder: t("web-ui-076"),
          },
        },
      },
      {
        id: "location",
        accessorFn: (row) => row.location ?? t("web-extra-ui-035"),
        header: t("web-ui-148"),
        minSize: 150,
        enableColumnFilter: true,
        meta: {
          filter: {
            variant: "search",
            placeholder: t("web-ui-148"),
          },
        },
      },
      {
        accessorKey: "status",
        header: t("web-ui-078"),
        textAlign: "center",
        minSize: 145,
        enableColumnFilter: true,
        meta: {
          filter: {
            variant: "faceted",
            placeholder: t("web-ui-078"),
            options: [
              { value: "DRAFT", label: t("web-ui-072") },
              { value: "PUBLISHED", label: t("web-ui-073") },
              { value: "CLOSED", label: t("web-ui-074") },
            ],
          },
        },
        cell: ({ row: tableRow }) => {
          const row = tableRow.original;
          return (
            <Badge
              appearance="raised"
              variant="secondary"
              data-tone={
                row.status === "PUBLISHED"
                  ? "success"
                  : row.status === "CLOSED"
                    ? "neutral"
                    : "warning"
              }
              className={"table-badge interview-status iv-627"}
            >
              <HugeiconsIcon
                icon={
                  row.status === "PUBLISHED"
                    ? CheckmarkCircle02Icon
                    : row.status === "CLOSED"
                      ? Cancel01Icon
                      : Clock01Icon
                }
                size={12}
                aria-hidden="true"
              />
              {row.status === "PUBLISHED"
                ? t("web-ui-073")
                : row.status === "CLOSED"
                  ? t("web-ui-074")
                  : t("web-ui-072")}
            </Badge>
          );
        },
      },
      {
        id: "actions",
        header: t("web-ui-079"),
        textAlign: "center",
        size: 100,
        minSize: 90,
        enableSorting: false,
        cell: () => (
          <HugeiconsIcon icon={MoreHorizontalIcon} size={18} aria-hidden="true" />
        ),
      },
    ],
    [t],
  );
  return (
    <DataTable
      tableId={tableId}
      mobileLayout="scroll"
      pageSize={pageSize}
      pageSizeOptions={[10, 20, 50, 100]}
      getRowId={(row) => row.id}
      data={rows}
      columns={columns}
      loading={loading}
      skeletonRows={8}
      fillHeight={fillHeight}
      stickyHeader
      stripedRows
      enableSorting
      enableColumnPinning
      enableColumnResizing
      enableColumnReordering
      enableRowGrouping
      filterDisplay="popover"
      toolbarLeading={toolbarLeading}
      toolbarActions={toolbarActions}
      onRowClick={(row) => {
        onSelect?.(row);
      }}
      className="interview-data-table"
    />
  );
}
