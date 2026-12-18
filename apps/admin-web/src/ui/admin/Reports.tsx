import { BaseLayout, DataTable } from "@cas/common-ui";
import {
  Alert,
  AlertDescription,
  Button,
  Card,
  CardContent,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cas/common-ui/shadcn";
import {
  Analytics01Icon,
  CheckmarkCircle01Icon,
  Download01Icon,
  StarIcon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type {
  AnalyticsActivityPoint,
  AnalyticsOverview,
  AuditLog,
} from "@interview/contracts";
import {
  useWorkspaceRefreshListener,
  WorkspaceKpi,
  WorkspaceLoading,
  workspaceTokens,
} from "@interview/design-system";
import type { CSSProperties } from "react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "../../i18n";
import { api } from "../../infrastructure/apiClient";
const { border, primary } = workspaceTokens;
function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function Reports({ token }: { token: string }) {
  const { t, locale } = useTranslation();
  const [days, setDays] = useState(30);
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [activity, setActivity] = useState<AnalyticsActivityPoint[]>([]);
  const [audit, setAudit] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const load = useCallback(() => {
    setError("");
    Promise.all([
      api.analytics(token),
      api.activity(token, days),
      api.audit(token),
    ])
      .then(([summary, points, logs]) => {
        setOverview(summary);
        setActivity(points);
        setAudit(logs);
      })
      .catch((cause) =>
        setError(
          cause instanceof Error
            ? cause.message
            : t("admin-reports-load-error"),
        ),
      )
      .finally(() => setLoading(false));
  }, [days, t, token]);
  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);
  useWorkspaceRefreshListener(load);
  async function exportFile(kind: "overview" | "learners" | "audit") {
    setBusy(kind);
    setError("");
    try {
      const blob =
        kind === "overview"
          ? await api.exportOverview(token, days)
          : kind === "learners"
            ? await api.exportLearners(token)
            : await api.exportAudit(token);
      download(
        blob,
        kind === "overview"
          ? "interview-ai-overview.csv"
          : kind === "learners"
            ? "interview-ai-learners.csv"
            : "interview-ai-audit.csv",
      );
      setMessage(t("common-report-downloaded"));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("admin-report-export-error"),
      );
    } finally {
      setBusy("");
    }
  }
  if (loading)
    return (
      <BaseLayout className="interview-page">{<WorkspaceLoading />}</BaseLayout>
    );
  if (error && !overview)
    return (
      <BaseLayout className="interview-page">
        {
          <Alert variant={"destructive"}>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        }
      </BaseLayout>
    );
  return (
    <BaseLayout className="interview-page">
      {
        <div className={"iv-461"}>
          <div className={"iv-401"}>
            <div>
              <h1 className={"interview-type interview-h4 iv-395"}>
                {t("web-ui-097")}
              </h1>
              <div className={"interview-type interview-body1 iv-396"}>
                {t("web-ui-098")}
              </div>
            </div>
            <Select
              value={String(days) || "__all__"}
              onValueChange={(value) =>
                setDays(Number(value === "__all__" ? "" : value))
              }
            >
              <SelectTrigger
                className="interview-select"
                aria-label={t("interview-period")}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  value={String(7) || "__all__"}
                  key={String(7) || "__all__"}
                >
                  {t("admin-date-range-7d")}
                </SelectItem>
                <SelectItem
                  value={String(30) || "__all__"}
                  key={String(30) || "__all__"}
                >
                  {t("admin-date-range-30d")}
                </SelectItem>
                <SelectItem
                  value={String(90) || "__all__"}
                  key={String(90) || "__all__"}
                >
                  {t("admin-date-range-90d")}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          {error && (
            <Alert variant={"destructive"}>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {message && (
            <Alert variant={"default"}>
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          )}
          <div className={"iv-408"}>
            <WorkspaceKpi
              icon={
                <HugeiconsIcon icon={UserGroupIcon} size={20}></HugeiconsIcon>
              }
              label={t("web-ui-002")}
              value={overview?.activeLearners ?? 0}
              trend={t("admin-report-learner-accounts")}
            />
            <WorkspaceKpi
              icon={
                <HugeiconsIcon
                  icon={CheckmarkCircle01Icon}
                  size={20}
                ></HugeiconsIcon>
              }
              label={t("web-ui-056")}
              value={overview?.completedSessions ?? 0}
              trend={t("admin-report-whole-system")}
            />
            <WorkspaceKpi
              icon={
                <HugeiconsIcon icon={Analytics01Icon} size={20}></HugeiconsIcon>
              }
              label={t("web-ui-026")}
              value={overview?.evaluationsSucceeded ?? 0}
              trend={t("admin-report-worker-results")}
            />
            <WorkspaceKpi
              icon={<HugeiconsIcon icon={StarIcon} size={20}></HugeiconsIcon>}
              label={t("web-ui-019")}
              value={
                overview?.averageScore == null
                  ? "\u2014"
                  : overview.averageScore.toFixed(1)
              }
              trend={t("admin-report-current-score-scale")}
            />
          </div>
          <Card
            className={"interview-card iv-422"}
            style={{ "--iv-422-0": "1px solid " + border } as CSSProperties}
          >
            <CardContent>
              <div className={"iv-419"}>
                <div>
                  <div className={"interview-type interview-body1 iv-409"}>
                    {t("web-ui-063")}
                  </div>
                  <div className={"interview-type interview-body2 iv-410"}>
                    {t("web-ui-099")}
                  </div>
                </div>
                <div className={"iv-418"}>
                  <Button
                    variant={"ghost"}
                    size={"sm"}
                    type={"button"}
                    disabled={Boolean(busy)}
                    onClick={() => void exportFile("overview")}
                    className={"iv-413"}
                    style={
                      { "--iv-413-0": "var(--interview-link)" } as CSSProperties
                    }
                  >
                    {
                      <HugeiconsIcon
                        icon={Download01Icon}
                        size={20}
                      ></HugeiconsIcon>
                    }
                    {busy === "overview"
                      ? t("web-extra-ui-002")
                      : t("web-extra-ui-020")}
                  </Button>
                  <Button
                    variant={"ghost"}
                    size={"sm"}
                    type={"button"}
                    disabled={Boolean(busy)}
                    onClick={() => void exportFile("learners")}
                    className={"iv-415"}
                    style={
                      { "--iv-415-0": "var(--interview-link)" } as CSSProperties
                    }
                  >
                    {
                      <HugeiconsIcon
                        icon={Download01Icon}
                        size={20}
                      ></HugeiconsIcon>
                    }
                    {busy === "learners"
                      ? t("web-extra-ui-002")
                      : t("web-ui-002")}
                  </Button>
                  <Button
                    variant={"ghost"}
                    size={"sm"}
                    type={"button"}
                    disabled={Boolean(busy)}
                    onClick={() => void exportFile("audit")}
                    className={"iv-417"}
                    style={
                      { "--iv-417-0": "var(--interview-link)" } as CSSProperties
                    }
                  >
                    {
                      <HugeiconsIcon
                        icon={Download01Icon}
                        size={20}
                      ></HugeiconsIcon>
                    }
                    {busy === "audit"
                      ? t("web-extra-ui-002")
                      : t("web-extra-ui-021")}
                  </Button>
                </div>
              </div>
              <span className={"interview-type interview-caption iv-420"}>
                {t("web-ui-100")} {days} {t("web-ui-101")}
              </span>
            </CardContent>
          </Card>
          <Card
            className={"interview-card iv-440"}
            style={{ "--iv-440-0": "1px solid " + border } as CSSProperties}
          >
            <CardContent>
              <div className={"interview-type interview-body1 iv-423"}>
                {t("web-ui-102")}
              </div>
              <DataTable
                mobileLayout="scroll"
                pageSize={Math.max(activity.length, 1)}
                persistence={{ enabled: false, tableId: "Reports.tsx" }}
                data={activity}
                columns={[
                  {
                    id: "column-0",
                    header: () => <>{t("web-ui-103")}</>,
                    minSize: 140,
                    enableSorting: false,
                    cell: ({
                      row: tableRow,
                    }: {
                      row: {
                        original: (typeof activity)[number];
                        index: number;
                      };
                    }) => {
                      const point = tableRow.original;
                      return (
                        <>
                          {new Date(
                            point.date + "T00:00:00",
                          ).toLocaleDateString(locale)}
                        </>
                      );
                    },
                  },
                  {
                    id: "column-1",
                    header: () => <>{t("web-ui-056")}</>,
                    minSize: 140,
                    enableSorting: false,
                    cell: ({
                      row: tableRow,
                    }: {
                      row: {
                        original: (typeof activity)[number];
                        index: number;
                      };
                    }) => {
                      const point = tableRow.original;
                      return <>{point.completedSessions}</>;
                    },
                  },
                  {
                    id: "column-2",
                    header: () => <>{t("web-ui-026")}</>,
                    minSize: 140,
                    enableSorting: false,
                    cell: ({
                      row: tableRow,
                    }: {
                      row: {
                        original: (typeof activity)[number];
                        index: number;
                      };
                    }) => {
                      const point = tableRow.original;
                      return <>{point.evaluationsSucceeded}</>;
                    },
                  },
                  {
                    id: "column-3",
                    header: () => <>{t("web-ui-019")}</>,
                    minSize: 140,
                    enableSorting: false,
                    cell: ({
                      row: tableRow,
                    }: {
                      row: {
                        original: (typeof activity)[number];
                        index: number;
                      };
                    }) => {
                      const point = tableRow.original;
                      return (
                        <>
                          {point.averageScore == null
                            ? "\u2014"
                            : point.averageScore.toFixed(1)}
                        </>
                      );
                    },
                  },
                ]}
                pagination="none"
                total="none"
                disableView
                enableRowSelection={false}
                showRowNumber={false}
                className="interview-data-table"
              />
            </CardContent>
          </Card>
          <Card
            className={"interview-card iv-460"}
            style={{ "--iv-460-0": "1px solid " + border } as CSSProperties}
          >
            <CardContent>
              <div className={"interview-type interview-body1 iv-441"}>
                {t("web-ui-105")}
              </div>
              <DataTable
                mobileLayout="scroll"
                pageSize={Math.max(audit.slice(0, 50).length, 1)}
                persistence={{ enabled: false, tableId: "Reports.tsx" }}
                data={audit.slice(0, 50)}
                columns={[
                  {
                    id: "column-0",
                    header: () => <>{t("web-ui-106")}</>,
                    minSize: 140,
                    enableSorting: false,
                    cell: ({
                      row: tableRow,
                    }: {
                      row: {
                        original: (typeof audit)[number];
                        index: number;
                      };
                    }) => {
                      const entry = tableRow.original;
                      return (
                        <>{new Date(entry.createdAt).toLocaleString(locale)}</>
                      );
                    },
                  },
                  {
                    id: "column-1",
                    header: () => <>{t("web-ui-107")}</>,
                    minSize: 140,
                    enableSorting: false,
                    cell: ({
                      row: tableRow,
                    }: {
                      row: {
                        original: (typeof audit)[number];
                        index: number;
                      };
                    }) => {
                      const entry = tableRow.original;
                      return (
                        <>
                          {entry.actor?.displayName ??
                            entry.actor?.email ??
                            t("web-extra-ui-022")}
                        </>
                      );
                    },
                  },
                  {
                    id: "column-2",
                    header: () => <>{t("web-ui-079")}</>,
                    minSize: 140,
                    enableSorting: false,
                    cell: ({
                      row: tableRow,
                    }: {
                      row: {
                        original: (typeof audit)[number];
                        index: number;
                      };
                    }) => {
                      const entry = tableRow.original;
                      return <>{entry.action}</>;
                    },
                  },
                  {
                    id: "column-3",
                    header: () => <>{t("web-ui-108")}</>,
                    minSize: 140,
                    enableSorting: false,
                    cell: ({
                      row: tableRow,
                    }: {
                      row: {
                        original: (typeof audit)[number];
                        index: number;
                      };
                    }) => {
                      const entry = tableRow.original;
                      return <>{entry.target ?? "\u2014"}</>;
                    },
                  },
                  {
                    id: "column-4",
                    header: () => <>{t("web-ui-109")}</>,
                    minSize: 140,
                    enableSorting: false,
                    cell: ({
                      row: tableRow,
                    }: {
                      row: {
                        original: (typeof audit)[number];
                        index: number;
                      };
                    }) => {
                      const entry = tableRow.original;
                      return <>{entry.result ?? "\u2014"}</>;
                    },
                  },
                ]}
                pagination="none"
                total="none"
                disableView
                enableRowSelection={false}
                showRowNumber={false}
                className="interview-data-table"
              />
            </CardContent>
          </Card>
        </div>
      }
    </BaseLayout>
  );
}
