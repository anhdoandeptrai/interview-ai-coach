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
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@cas/common-ui/shadcn";
import {
  CheckmarkCircle02Icon,
  Clock01Icon,
  Download01Icon,
  InformationCircleIcon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { AdminLearner, LeaderboardEntry } from "@interview/contracts";
import {
  useWorkspaceRefreshListener,
  workspaceTokens,
} from "@interview/design-system";
import type { CSSProperties, ChangeEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "../../i18n";
import { api } from "../../infrastructure/apiClient";
const { primary, primaryTint, primarySoft } = workspaceTokens;
const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
type LearnerRow = AdminLearner | LeaderboardEntry;
export function LearnerDialog({
  learner,
  onClose,
}: {
  learner: LearnerRow | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const coachingStatus =
    learner?.coachingStatus ?? learner?.mediaReadiness ?? "PENDING";
  return (
    <Dialog
      open={Boolean(learner)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogCAS
        title={t("web-ui-054")}
        footer={
          <>
            <Button variant={"ghost"} type={"button"} onClick={onClose}>
              {t("web-ui-086")}
            </Button>
          </>
        }
        className="interview-dialog"
      >
        <div className={"interview-dialog-body iv-162"}>
          {learner && (
            <div className={"iv-161"}>
              <div className={"iv-147"}>
                <Avatar
                  className={"iv-142"}
                  style={
                    {
                      "--iv-142-0": primaryTint,
                      "--iv-142-1": "var(--interview-link)",
                    } as CSSProperties
                  }
                >
                  <AvatarFallback>
                    {learner.displayName.slice(0, 1)}
                  </AvatarFallback>
                </Avatar>
                <div className={"iv-146"}>
                  <div className={"interview-type interview-body1 iv-143"}>
                    {learner.displayName}
                  </div>
                  <div className={"interview-type interview-body1 iv-144"}>
                    {learner.email}
                  </div>
                  <Badge
                    className={"interview-status iv-145"}
                    style={
                      {
                        "--iv-145-0": primarySoft,
                        "--iv-145-1": "var(--interview-link)",
                      } as CSSProperties
                    }
                  >
                    {"#" + ("rank" in learner ? learner.rank : "\u2014")}
                  </Badge>
                </div>
              </div>
              <div className={"iv-156"}>
                <Card className={"interview-card"}>
                  <CardContent>
                    <span className={"interview-type interview-caption"}>
                      {t("web-ui-055")}
                    </span>
                    <div className={"interview-type interview-body1 iv-149"}>
                      {learner.averageScore?.toFixed(1) ?? "\u2014"}
                    </div>
                  </CardContent>
                </Card>
                <Card className={"interview-card"}>
                  <CardContent>
                    <span className={"interview-type interview-caption"}>
                      {t("web-ui-056")}
                    </span>
                    <div className={"interview-type interview-body1 iv-153"}>
                      {learner.completedSessions}
                    </div>
                  </CardContent>
                </Card>
              </div>
              <Card className={"interview-card"}>
                <CardContent>
                  <div className={"interview-type interview-body1 iv-157"}>
                    {t("web-ui-020")}
                  </div>
                  <div className={"interview-type interview-body1 iv-158"}>
                    {coachingStatus === "READY"
                      ? t("web-extra-ui-001")
                      : coachingStatus === "PENDING"
                        ? t("web-ui-061")
                        : t("web-ui-060")}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </DialogCAS>
    </Dialog>
  );
}
export const LearnerDrawer = LearnerDialog;
export function Learners({
  token,
  leaderboard = false,
}: {
  token: string;
  leaderboard?: boolean;
}) {
  const { t } = useTranslation();
  const [rows, setRows] = useState<LearnerRow[]>([]);
  const [query, setQuery] = useState("");
  const [readiness, setReadiness] = useState("");
  const [selected, setSelected] = useState<LearnerRow | null>(null);
  const [busy, setBusy] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [exportError, setExportError] = useState("");
  const requestIdRef = useRef(0);
  const load = useCallback(
    (searchValue = "") => {
      const reqId = ++requestIdRef.current;
      setError("");
      (leaderboard ? api.leaderboard(token) : api.learners(token, searchValue))
        .then((items) => {
          if (reqId !== requestIdRef.current) return;
          setRows(items);
          setSelected((current) =>
            current
              ? (items.find((item) => item.id === current.id) ?? current)
              : null,
          );
        })
        .catch((cause) => {
          if (reqId !== requestIdRef.current) return;
          setError(
            cause instanceof Error
              ? cause.message
              : t("admin-learners-load-error"),
          );
        })
        .finally(() => {
          if (reqId === requestIdRef.current) setBusy(false);
        });
    },
    [leaderboard, token],
  );
  useEffect(() => {
    if (!leaderboard) return undefined;
    setBusy(true);
    load();
    return undefined;
  }, [leaderboard, load]);
  useEffect(() => {
    if (leaderboard) return undefined;
    setBusy(true);
    const timer = setTimeout(() => load(query), query ? 250 : 0);
    return () => clearTimeout(timer);
  }, [leaderboard, load, query]);
  useWorkspaceRefreshListener(() => load(leaderboard ? "" : query));
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = leaderboard
    ? rows.filter(
        (row) =>
          !normalizedQuery ||
          `${row.displayName} ${row.email ?? ""}`
            .toLowerCase()
            .includes(normalizedQuery),
      )
    : rows.filter(
        (row) =>
          !readiness ||
          row.coachingStatus === readiness ||
          row.mediaReadiness === readiness,
      );
  async function exportRows() {
    if (exporting) return;
    setExporting(true);
    setExportError("");
    try {
      const blob = await api.exportLearners(token, query);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "interview-ai-learners.csv";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      setExportError(
        cause instanceof Error
          ? cause.message
          : t("admin-learners-export-error"),
      );
    } finally {
      setExporting(false);
    }
  }
  const columns = useMemo<DataTableColumnDef<LearnerRow>[]>(() => {
    const statusOptions = [
      { value: "READY", label: t("web-extra-ui-001") },
      { value: "PENDING", label: t("web-ui-061") },
      { value: "INSUFFICIENT_DATA", label: t("web-ui-060") },
    ];
    const baseColumns: DataTableColumnDef<LearnerRow>[] = [
      {
        id: "learner",
        accessorFn: (row) => `${row.displayName} ${row.email}`,
        header: t("web-ui-002"),
        minSize: 220,
        enableColumnFilter: true,
        meta: {
          filter: {
            variant: "search",
            placeholder: t("web-ui-057"),
          },
        },
        cell: ({ row: tableRow }) => {
          const row = tableRow.original;
          if (leaderboard) {
            return (
              <div className={"interview-type interview-body1 iv-213"}>
                {row.displayName}
              </div>
            );
          }
          return (
            <div className={"iv-212"}>
              <Avatar
                className={"iv-208"}
                style={
                  {
                    "--iv-208-0": primaryTint,
                    "--iv-208-1": "var(--interview-link)",
                  } as CSSProperties
                }
              >
                <AvatarFallback>{row.displayName.slice(0, 1)}</AvatarFallback>
              </Avatar>
              <div className={"iv-211"}>
                <div
                  className={
                    "interview-type interview-body1 interview-truncate iv-209"
                  }
                >
                  {row.displayName}
                </div>
                <span className={"interview-type interview-caption iv-210"}>
                  {row.email}
                </span>
              </div>
            </div>
          );
        },
      },
      {
        id: "sessions",
        accessorFn: (row) => row.completedSessions,
        header: t("web-ui-064"),
        type: "number",
        minSize: 130,
        cell: ({ row: tableRow }) => (
          <>
            {tableRow.original.completedSessions}/{tableRow.original.sessions}
          </>
        ),
      },
      {
        id: "averageScore",
        accessorFn: (row) => row.averageScore ?? -1,
        header: t("web-ui-055"),
        type: "number",
        minSize: 130,
        cell: ({ row: tableRow }) => (
          <>{tableRow.original.averageScore?.toFixed(1) ?? "\u2014"}</>
        ),
      },
      {
        id: "bestScore",
        accessorFn: (row) => row.bestScore ?? -1,
        header: t("web-ui-065"),
        type: "number",
        minSize: 130,
        cell: ({ row: tableRow }) => (
          <>{tableRow.original.bestScore?.toFixed(1) ?? "\u2014"}</>
        ),
      },
      {
        id: "coachingStatus",
        accessorFn: (row) => row.coachingStatus ?? "PENDING",
        header: t("web-ui-066"),
        textAlign: "center",
        minSize: 155,
        enableColumnFilter: true,
        meta: {
          filter: {
            variant: "faceted",
            options: statusOptions,
            placeholder: t("web-ui-066"),
          },
        },
        cell: ({ row: tableRow }) => {
          const status = tableRow.original.coachingStatus;
          return (
            <Badge
              appearance="raised"
              variant="secondary"
              data-tone={
                status === "READY"
                  ? "success"
                  : status === "PENDING"
                    ? "warning"
                    : "neutral"
              }
              className={"table-badge interview-status iv-214"}
            >
              <HugeiconsIcon
                icon={
                  status === "READY"
                    ? CheckmarkCircle02Icon
                    : status === "PENDING"
                      ? Clock01Icon
                      : InformationCircleIcon
                }
                size={12}
                aria-hidden="true"
              />
              {status === "READY"
                ? t("web-extra-ui-001")
                : status === "PENDING"
                  ? t("web-ui-061")
                  : t("web-ui-060")}
            </Badge>
          );
        },
      },
    ];
    if (!leaderboard) return baseColumns;
    return [
      {
        id: "rank",
        accessorFn: (row) => ("rank" in row ? row.rank : 0),
        header: t("web-extra-ui-009"),
        type: "number",
        textAlign: "center",
        size: 90,
        minSize: 80,
        cell: ({ row: tableRow }) => {
          const rank = "rank" in tableRow.original ? tableRow.original.rank : 0;
          return (
            <div
              className={"interview-type interview-body1 iv-207"}
              style={
                {
                  "--iv-207-0":
                    rank > 0 && rank <= 3
                      ? "var(--interview-link)"
                      : "var(--foreground)",
                } as CSSProperties
              }
            >
              #{rank}
            </div>
          );
        },
      },
      ...baseColumns,
    ];
  }, [leaderboard, t]);

  return (
    <BaseLayout fillHeight className="interview-page">
      <div className="interview-table-shell">
        {error && (
          <Alert variant={"destructive"}>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {exportError && (
          <Alert variant={"destructive"}>
            <AlertDescription>{exportError}</AlertDescription>
          </Alert>
        )}
        <DataTable
          tableId={leaderboard ? "admin-leaderboard" : "admin-learners"}
          data={filtered}
          columns={columns}
          getRowId={(row) => row.id}
          loading={busy}
          skeletonRows={10}
          fillHeight
          stickyHeader
          stripedRows
          enableSorting
          enableColumnPinning
          enableColumnResizing
          enableColumnReordering
          enableRowGrouping
          filterDisplay="popover"
          mobileLayout="scroll"
          pageSize={20}
          pageSizeOptions={DEFAULT_PAGE_SIZE_OPTIONS}
          onRowClick={(row) => setSelected(row)}
          className="interview-data-table"
          toolbarLeading={
            <div className="interview-table-toolbar">
              <InputGroup className="app-search-field">
                <InputGroupInput
                  id={"field-learnerdrawer-learners-166"}
                  aria-label={t("web-ui-057")}
                  placeholder={t("web-ui-057")}
                  value={query}
                  onChange={(event: ChangeEvent<HTMLInputElement>) =>
                    setQuery(event.target.value)
                  }
                />
                <InputGroupAddon align="inline-end">
                  <HugeiconsIcon icon={Search01Icon} size={16} />
                </InputGroupAddon>
              </InputGroup>
            </div>
          }
          toolbarActions={
            !leaderboard ? (
              <Button
                variant={"default"}
                type={"button"}
                disabled={exporting}
                onClick={() => void exportRows()}
                className={"iv-175"}
                style={{ "--iv-175-0": primary } as CSSProperties}
              >
                <HugeiconsIcon icon={Download01Icon} size={16} />
                {t("web-ui-063")}
              </Button>
            ) : undefined
          }
        />
        <LearnerDialog learner={selected} onClose={() => setSelected(null)} />
      </div>
    </BaseLayout>
  );
}
