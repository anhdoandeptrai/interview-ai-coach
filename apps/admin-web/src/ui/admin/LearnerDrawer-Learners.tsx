import { BaseLayout, DataTable, DialogCAS } from "@cas/common-ui";
import {
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  Field,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cas/common-ui/shadcn";
import {
  Download01Icon,
  FilterHorizontalIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { AdminLearner, LeaderboardEntry } from "@interview/contracts";
import {
  useWorkspaceRefreshListener,
  WorkspaceLoading,
  workspaceTokens,
} from "@interview/design-system";
import type { CSSProperties } from "react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "../../i18n";
import { api } from "../../infrastructure/apiClient";
const { primary, border, ink, primaryTint, primarySoft } = workspaceTokens;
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
              {t("web-ui-087")}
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
  const [error, setError] = useState("");
  const load = useCallback(() => {
    setError("");
    (leaderboard ? api.leaderboard(token) : api.learners(token, query))
      .then((items) => {
        setRows(items);
        setSelected((current) =>
          current
            ? (items.find((item) => item.id === current.id) ?? current)
            : null,
        );
      })
      .catch((cause) =>
        setError(
          cause instanceof Error
            ? cause.message
            : t("admin-learners-load-error"),
        ),
      )
      .finally(() => setBusy(false));
  }, [leaderboard, query, t, token]);
  useEffect(() => {
    setBusy(true);
    load();
  }, [load]);
  useWorkspaceRefreshListener(load);
  const filtered = leaderboard
    ? rows
    : rows.filter(
        (row) =>
          !readiness ||
          row.coachingStatus === readiness ||
          row.mediaReadiness === readiness,
      );
  async function exportRows() {
    try {
      const blob = await api.exportLearners(token, query);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "interview-ai-learners.csv";
      link.click();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t("admin-learners-export-error"),
      );
    }
  }
  return (
    <BaseLayout className="interview-page">
      {
        <div className={"iv-216"}>
          <div>
            <h1 className={"interview-type interview-h4 iv-163"}>
              {leaderboard ? t("web-ui-003") : t("web-ui-002")}
            </h1>
            <div className={"interview-type interview-body1 iv-164"}>
              {leaderboard ? t("web-extra-ui-007") : t("web-extra-ui-008")}
            </div>
          </div>
          <Card
            className={"interview-card iv-178"}
            style={{ "--iv-178-0": "1px solid " + border } as CSSProperties}
          >
            <CardContent className={"iv-177"}>
              <div
                className={"iv-176"}
                style={
                  {
                    "--iv-176-0": leaderboard
                      ? "minmax(240px, 1fr) auto"
                      : "minmax(240px, 1.1fr) minmax(180px, .9fr) auto auto",
                  } as CSSProperties
                }
              >
                <Field className="interview-field">
                  <Input
                    id={"field-learnerdrawer-learners-166"}
                    aria-label={t("web-ui-057")}
                    placeholder={t("web-ui-057")}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    className={"interview-input iv-167"}
                  ></Input>
                </Field>
                {!leaderboard && (
                  <Select
                    value={String(readiness) || "__all__"}
                    onValueChange={(value) =>
                      setReadiness(value === "__all__" ? "" : value)
                    }
                  >
                    <SelectTrigger
                      className="interview-select"
                      aria-label={t("web-ui-020")}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem
                        value={String("") || "__all__"}
                        key={String("") || "__all__"}
                      >
                        {t("web-ui-058")}
                      </SelectItem>
                      <SelectItem
                        value={String("READY") || "__all__"}
                        key={String("READY") || "__all__"}
                      >
                        {t("web-ui-059")}
                      </SelectItem>
                      <SelectItem
                        value={String("INSUFFICIENT_DATA") || "__all__"}
                        key={String("INSUFFICIENT_DATA") || "__all__"}
                      >
                        {t("web-ui-060")}
                      </SelectItem>
                      <SelectItem
                        value={String("PENDING") || "__all__"}
                        key={String("PENDING") || "__all__"}
                      >
                        {t("web-ui-061")}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                )}
                <Button
                  variant={"outline"}
                  type={"button"}
                  onClick={() => {
                    setQuery("");
                    setReadiness("");
                  }}
                  className={"iv-173"}
                  style={
                    { "--iv-173-0": border, "--iv-173-1": ink } as CSSProperties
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
                {!leaderboard && (
                  <Button
                    variant={"default"}
                    type={"button"}
                    onClick={() => void exportRows()}
                    className={"iv-175"}
                    style={{ "--iv-175-0": primary } as CSSProperties}
                  >
                    {
                      <HugeiconsIcon
                        icon={Download01Icon}
                        size={20}
                      ></HugeiconsIcon>
                    }
                    {t("web-ui-063")}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
          <Card
            className={"interview-card iv-215"}
            style={{ "--iv-215-0": "1px solid " + border } as CSSProperties}
          >
            {busy ? (
              <WorkspaceLoading />
            ) : error ? (
              <div className={"interview-type interview-body1 iv-179"}>
                {error}
              </div>
            ) : (
              <DataTable
                mobileLayout="scroll"
                pageSize={Math.max(filtered.length, 1)}
                persistence={{
                  enabled: false,
                  tableId: "LearnerDrawer-Learners.tsx",
                }}
                data={filtered}
                columns={[
                  <>{leaderboard ? t("web-extra-ui-009") : t("web-ui-002")}</>,
                  leaderboard && <>{t("web-ui-002")}</>,
                  <>{t("web-ui-064")}</>,
                  <>{t("web-ui-055")}</>,
                  <>{t("web-ui-065")}</>,
                  <>{t("web-ui-066")}</>,
                ]
                  .filter(Boolean)
                  .map((header, columnIndex) => ({
                    id: String(columnIndex),
                    header: () => header,
                    minSize: 140,
                    enableSorting: false,
                    cell: ({
                      row: tableRow,
                    }: {
                      row: {
                        original: (typeof filtered)[number];
                        index: number;
                      };
                    }) =>
                      ((row, _index) => {
                        const rank = "rank" in row ? row.rank : 0;
                        const status = row.coachingStatus;
                        return [
                          leaderboard && (
                            <>
                              <div
                                className={
                                  "interview-type interview-body1 iv-207"
                                }
                                style={
                                  {
                                    "--iv-207-0":
                                      rank > 0 && rank <= 3
                                        ? "var(--interview-link)"
                                        : ink,
                                  } as CSSProperties
                                }
                              >
                                #{rank}
                              </div>
                            </>
                          ),
                          <>
                            {!leaderboard && (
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
                                  <AvatarFallback>
                                    {row.displayName.slice(0, 1)}
                                  </AvatarFallback>
                                </Avatar>
                                <div className={"iv-211"}>
                                  <div
                                    className={
                                      "interview-type interview-body1 interview-truncate iv-209"
                                    }
                                  >
                                    {row.displayName}
                                  </div>
                                  <span
                                    className={
                                      "interview-type interview-caption iv-210"
                                    }
                                  >
                                    {row.email}
                                  </span>
                                </div>
                              </div>
                            )}
                            {leaderboard && (
                              <div
                                className={
                                  "interview-type interview-body1 iv-213"
                                }
                              >
                                {row.displayName}
                              </div>
                            )}
                          </>,
                          <>
                            {row.completedSessions}/{row.sessions}
                          </>,
                          <>{row.averageScore?.toFixed(1) ?? "\u2014"}</>,
                          <>{row.bestScore?.toFixed(1) ?? "\u2014"}</>,
                          <>
                            <Badge
                              data-tone={
                                status === "READY"
                                  ? "success"
                                  : status === "PENDING"
                                    ? "warning"
                                    : "default"
                              }
                              className={"interview-status iv-214"}
                            >
                              {status === "READY"
                                ? t("web-extra-ui-001")
                                : status === "PENDING"
                                  ? t("web-ui-061")
                                  : t("web-ui-060")}
                            </Badge>
                          </>,
                        ].filter(Boolean);
                      })(tableRow.original, tableRow.index)[columnIndex],
                  }))}
                onRowClick={(row) => {
                  const rank = "rank" in row ? row.rank : 0;
                  const status = row.coachingStatus;
                  (() => setSelected(row))();
                }}
                pagination="none"
                total="none"
                disableView
                enableRowSelection={false}
                showRowNumber={false}
                className="interview-data-table"
              />
            )}
          </Card>
          <LearnerDialog learner={selected} onClose={() => setSelected(null)} />
        </div>
      }
    </BaseLayout>
  );
}
