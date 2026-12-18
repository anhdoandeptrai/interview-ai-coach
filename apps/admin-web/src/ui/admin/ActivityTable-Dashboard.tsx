import { BaseLayout, DataTable } from "@cas/common-ui";
import {
  Alert,
  AlertDescription,
  Avatar,
  AvatarFallback,
  Badge,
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
  AiBrain01Icon,
  Analytics01Icon,
  Download01Icon,
  Shield01Icon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type {
  AdminLearner,
  AnalyticsActivityPoint,
  AnalyticsOverview,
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
const {
  primary,
  border,
  ink,
  primaryTint,
  success,
  successSoft,
  warning,
  warningSoft,
} = workspaceTokens;
export function ActivityTable({ rows }: { rows: AdminLearner[] }) {
  const { t, locale } = useTranslation();
  if (!rows.length)
    return (
      <div className={"interview-type interview-body1 iv-1"}>
        {t("web-ui-017")}
      </div>
    );
  return (
    <DataTable
      mobileLayout="scroll"
      pageSize={Math.max(rows.length, 1)}
      persistence={{ enabled: false, tableId: "ActivityTable-Dashboard.tsx" }}
      data={rows}
      columns={[
        {
          id: "column-0",
          header: () => <>{t("web-ui-002")}</>,
          minSize: 140,
          enableSorting: false,
          cell: ({
            row: tableRow,
          }: {
            row: {
              original: (typeof rows)[number];
              index: number;
            };
          }) => {
            const row = tableRow.original;
            return (
              <>
                <div className={"iv-26"}>
                  <Avatar
                    className={"iv-22"}
                    style={
                      {
                        "--iv-22-0": primaryTint,
                        "--iv-22-1": "var(--interview-link)",
                      } as CSSProperties
                    }
                  >
                    <AvatarFallback>
                      {row.displayName.slice(0, 1)}
                    </AvatarFallback>
                  </Avatar>
                  <div className={"iv-25"}>
                    <div
                      className={
                        "interview-type interview-body1 interview-truncate iv-23"
                      }
                    >
                      {row.displayName}
                    </div>
                    <span className={"interview-type interview-caption iv-24"}>
                      {row.email}
                    </span>
                  </div>
                </div>
              </>
            );
          },
        },
        {
          id: "column-1",
          header: () => <>{t("web-ui-018")}</>,
          minSize: 140,
          enableSorting: false,
          cell: ({
            row: tableRow,
          }: {
            row: {
              original: (typeof rows)[number];
              index: number;
            };
          }) => {
            const row = tableRow.original;
            return (
              <>
                {row.completedSessions}/{row.sessions}
              </>
            );
          },
        },
        {
          id: "column-2",
          header: () => <>{t("web-ui-019")}</>,
          minSize: 140,
          enableSorting: false,
          cell: ({
            row: tableRow,
          }: {
            row: {
              original: (typeof rows)[number];
              index: number;
            };
          }) => {
            const row = tableRow.original;
            return (
              <>
                {row.averageScore == null
                  ? "\u2014"
                  : row.averageScore.toFixed(1)}
              </>
            );
          },
        },
        {
          id: "column-3",
          header: () => <>{t("web-ui-020")}</>,
          minSize: 140,
          enableSorting: false,
          cell: ({
            row: tableRow,
          }: {
            row: {
              original: (typeof rows)[number];
              index: number;
            };
          }) => {
            const row = tableRow.original;
            return (
              <>
                <Badge
                  data-tone={
                    row.mediaReadiness === "READY"
                      ? "success"
                      : row.mediaReadiness === "PENDING"
                        ? "warning"
                        : "default"
                  }
                  className={"interview-status iv-27"}
                >
                  {row.mediaReadiness === "READY"
                    ? t("web-extra-ui-001")
                    : row.mediaReadiness === "PENDING"
                      ? t("web-ui-061")
                      : t("web-ui-060")}
                </Badge>
              </>
            );
          },
        },
        {
          id: "column-4",
          header: () => <>{t("web-ui-021")}</>,
          minSize: 140,
          enableSorting: false,
          cell: ({
            row: tableRow,
          }: {
            row: {
              original: (typeof rows)[number];
              index: number;
            };
          }) => {
            const row = tableRow.original;
            return <>{new Date(row.lastActiveAt).toLocaleDateString(locale)}</>;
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
  );
}
function ActivityChart({ points }: { points: AnalyticsActivityPoint[] }) {
  const max = Math.max(...points.map((point) => point.completedSessions), 1);
  const values = points.length
    ? points
    : [
        {
          date: new Date().toISOString().slice(0, 10),
          completedSessions: 0,
          evaluationsSucceeded: 0,
          averageScore: null,
        },
      ];
  const coordinates = values
    .map(
      (point, index) =>
        `${(index * 600) / Math.max(values.length - 1, 1)},${230 - (point.completedSessions / max) * 190}`,
    )
    .join(" ");
  return (
    <div className={"iv-30"}>
      <svg
        viewBox={"0 0 600 230"}
        width={"100%"}
        height={"100%"}
        preserveAspectRatio={"none"}
      >
        <polyline
          points={coordinates}
          fill={"none"}
          stroke={workspaceTokens.primary}
          strokeWidth={"3"}
          strokeLinecap={"round"}
          strokeLinejoin={"round"}
        ></polyline>
      </svg>
    </div>
  );
}
export function Dashboard({ token }: { token: string }) {
  const { t } = useTranslation();
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [activity, setActivity] = useState<AnalyticsActivityPoint[]>([]);
  const [learners, setLearners] = useState<AdminLearner[]>([]);
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const load = useCallback(
    (showLoading = false) => {
      if (showLoading) setBusy(true);
      setError("");
      Promise.all([
        api.analytics(token),
        api.activity(token, days),
        api.learners(token),
      ])
        .then(([overview, points, rows]) => {
          setAnalytics(overview);
          setActivity(points);
          setLearners(rows);
        })
        .catch((cause) =>
          setError(
            cause instanceof Error
              ? cause.message
              : t("admin-dashboard-load-error"),
          ),
        )
        .finally(() => setBusy(false));
    },
    [days, t, token],
  );
  useEffect(() => {
    load(true);
  }, [load]);
  useWorkspaceRefreshListener(load);
  async function exportReport() {
    setExporting(true);
    try {
      const blob = await api.exportOverview(token, days);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `interview-ai-overview-${days}d.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }
  if (busy)
    return (
      <BaseLayout className="interview-page">{<WorkspaceLoading />}</BaseLayout>
    );
  if (error)
    return (
      <BaseLayout className="interview-page">
        {
          <Alert variant={"destructive"}>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        }
      </BaseLayout>
    );
  const percent = Math.min(
    100,
    Math.round(
      ((analytics?.coachingReady ?? 0) /
        Math.max(analytics?.coachingSessions ?? 1, 1)) *
        100,
    ),
  );
  const lastActivity = activity.length
    ? activity[activity.length - 1]
    : undefined;
  return (
    <BaseLayout className="interview-page">
      {
        <div className={"iv-75"}>
          <div className={"iv-37"}>
            <div>
              <h1 className={"interview-type interview-h4 iv-32"}>
                {t("web-ui-022")}
              </h1>
              <div className={"interview-type interview-body1 iv-33"}>
                {t("web-ui-023")}
              </div>
            </div>
            <Button
              variant={"outline"}
              type={"button"}
              onClick={exportReport}
              disabled={exporting}
              className={"iv-36"}
              style={{ "--iv-36-0": border, "--iv-36-1": ink } as CSSProperties}
            >
              {<HugeiconsIcon icon={Download01Icon} size={20}></HugeiconsIcon>}
              {exporting ? t("web-extra-ui-002") : t("web-extra-ui-003")}
            </Button>
          </div>
          <div className={"iv-42"}>
            <WorkspaceKpi
              icon={
                <HugeiconsIcon icon={UserGroupIcon} size={20}></HugeiconsIcon>
              }
              label={t("web-ui-024")}
              value={analytics?.activeLearners ?? 0}
              trend={t("admin-trend-live-data")}
            />
            <WorkspaceKpi
              icon={
                <HugeiconsIcon icon={Analytics01Icon} size={20}></HugeiconsIcon>
              }
              label={t("web-ui-025")}
              value={analytics?.completedSessions ?? 0}
              trend={t("admin-trend-live-data")}
            />
            <WorkspaceKpi
              icon={
                <HugeiconsIcon icon={Shield01Icon} size={20}></HugeiconsIcon>
              }
              label={t("web-ui-026")}
              value={analytics?.evaluationsSucceeded ?? 0}
              trend={t("admin-trend-worker-data")}
            />
            <WorkspaceKpi
              icon={
                <HugeiconsIcon icon={AiBrain01Icon} size={20}></HugeiconsIcon>
              }
              label={t("web-ui-027")}
              value={`${percent}%`}
              trend={t("admin-trend-excludes-raw-media")}
            />
          </div>
          <div className={"iv-70"}>
            <Card
              className={"interview-card iv-54"}
              style={{ "--iv-54-0": "1px solid " + border } as CSSProperties}
            >
              <CardContent className={"iv-53"}>
                <div className={"iv-49"}>
                  <div className={"iv-45"}>
                    <div className={"interview-type interview-body1 iv-43"}>
                      {t("web-ui-028")}
                    </div>
                    <div className={"interview-type interview-body2 iv-44"}>
                      {t("web-ui-029")}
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
                <ActivityChart points={activity} />
                <div className={"iv-52"}>
                  <span className={"interview-type interview-caption iv-50"}>
                    {activity[0]?.date ?? "\u2014"}
                  </span>
                  <span className={"interview-type interview-caption iv-51"}>
                    {lastActivity?.date ?? "\u2014"}
                  </span>
                </div>
              </CardContent>
            </Card>
            <Card
              className={"interview-card iv-69"}
              style={{ "--iv-69-0": "1px solid " + border } as CSSProperties}
            >
              <CardContent className={"iv-68"}>
                <div className={"interview-type interview-body1 iv-55"}>
                  {t("web-ui-033")}
                </div>
                <div className={"interview-type interview-body2 iv-56"}>
                  {t("web-ui-034")}
                </div>
                <div className={"iv-60"}>
                  <div
                    className={"iv-59"}
                    style={
                      {
                        "--iv-59-0": `conic-gradient(${primary} ${percent * 3.6}deg, ${primaryTint} 0deg)`,
                      } as CSSProperties
                    }
                  >
                    <div className={"iv-58"}>
                      <div className={"interview-type interview-body1 iv-57"}>
                        {percent}%
                      </div>
                    </div>
                  </div>
                </div>
                <div className={"iv-67"}>
                  <div className={"iv-63"}>
                    <div className={"interview-type interview-body2"}>
                      {t("web-ui-035")}
                    </div>
                    <div className={"interview-type interview-body1 iv-62"}>
                      {analytics?.coachingReady ?? 0}
                    </div>
                  </div>
                  <div className={"iv-66"}>
                    <div className={"interview-type interview-body2"}>
                      {t("web-ui-036")}
                    </div>
                    <div className={"interview-type interview-body1 iv-65"}>
                      {Math.max(
                        0,
                        (analytics?.coachingSessions ?? 0) -
                          (analytics?.coachingReady ?? 0),
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
          <Card
            className={"interview-card iv-74"}
            style={{ "--iv-74-0": "1px solid " + border } as CSSProperties}
          >
            <CardContent className={"iv-73"}>
              <div className={"interview-type interview-body1 iv-71"}>
                {t("web-ui-037")}
              </div>
              <div className={"interview-type interview-body2 iv-72"}>
                {t("web-ui-038")}
              </div>
              <ActivityTable rows={learners.slice(0, 5)} />
            </CardContent>
          </Card>
        </div>
      }
    </BaseLayout>
  );
}
