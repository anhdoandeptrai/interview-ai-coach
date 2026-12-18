import { BaseLayout, DataTable, useDialog } from "@cas/common-ui";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
  Field,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cas/common-ui/shadcn";
import type {
  RecruiterAccount,
  RecruiterAccountStatus,
} from "@interview/contracts";
import {
  useWorkspaceRefreshListener,
  WorkspaceLoading,
  workspaceTokens,
} from "@interview/design-system";
import type { CSSProperties } from "react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "../../i18n";
import { api } from "../../infrastructure/apiClient";
const { border, primary } = workspaceTokens;
export function Recruiters({ token }: { token: string }) {
  const dialog = useDialog();
  const { t, locale } = useTranslation();
  const [rows, setRows] = useState<RecruiterAccount[]>([]);
  const [status, setStatus] = useState<RecruiterAccountStatus | "">("PENDING");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    setError("");
    try {
      setRows(await api.recruiters(token, status, search));
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t("admin-recruiters-load-error"),
      );
    } finally {
      setLoading(false);
    }
  }, [search, status, t, token]);
  useEffect(() => {
    setLoading(true);
    const timer = window.setTimeout(() => void load(), 200);
    return () => window.clearTimeout(timer);
  }, [load]);
  useWorkspaceRefreshListener(() => void load());
  async function activate(recruiter: RecruiterAccount) {
    setBusyId(recruiter.id);
    setError("");
    setMessage("");
    try {
      const updated = await api.activateRecruiter(token, recruiter.id);
      setRows((current) =>
        current.map((row) => (row.id === updated.id ? updated : row)),
      );
      setMessage(t("admin-recruiter-activated", { name: updated.displayName }));
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t("admin-recruiter-activation-error"),
      );
      void dialog.showErrorDialog(
        cause instanceof Error
          ? cause.message
          : t("admin-recruiter-activation-error"),
      );
    } finally {
      setBusyId("");
    }
  }
  return (
    <BaseLayout className="interview-page">
      {
        <div className={"iv-393"}>
          <div>
            <h1 className={"interview-type interview-h4 iv-355"}>
              {t("admin-recruiters-title")}
            </h1>
            <div className={"interview-type interview-body1 iv-356"}>
              {t("admin-recruiters-description")}
            </div>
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
          <Card
            className={"interview-card iv-367"}
            style={{ "--iv-367-0": `1px solid ${border}` } as CSSProperties}
          >
            <CardContent>
              <div className={"iv-365"}>
                <Field className="interview-field">
                  <FieldLabel htmlFor={"field-recruiters-360"}>
                    {t("admin-recruiters-search")}
                  </FieldLabel>
                  <Input
                    id={"field-recruiters-360"}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className={"interview-input"}
                  ></Input>
                </Field>
                <Select
                  value={String(status) || "__all__"}
                  onValueChange={(value) =>
                    setStatus(
                      (value === "__all__" ? "" : value) as
                        RecruiterAccountStatus | "",
                    )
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
                      value={String("PENDING") || "__all__"}
                      key={String("PENDING") || "__all__"}
                    >
                      {t("admin-recruiter-status-pending")}
                    </SelectItem>
                    <SelectItem
                      value={String("ACTIVE") || "__all__"}
                      key={String("ACTIVE") || "__all__"}
                    >
                      {t("admin-recruiter-status-active")}
                    </SelectItem>
                    <SelectItem
                      value={String("") || "__all__"}
                      key={String("") || "__all__"}
                    >
                      {t("admin-recruiter-status-all")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
          <Card
            className={"interview-card iv-392"}
            style={{ "--iv-392-0": `1px solid ${border}` } as CSSProperties}
          >
            <CardContent className={"iv-391"}>
              {loading ? (
                <WorkspaceLoading />
              ) : (
                <DataTable
                  mobileLayout="scroll"
                  pageSize={Math.max(rows.length, 1)}
                  persistence={{ enabled: false, tableId: "Recruiters.tsx" }}
                  data={rows}
                  columns={[
                    {
                      id: "column-0",
                      header: () => <>{t("admin-recruiter-name")}</>,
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
                            <div
                              className={
                                "interview-type interview-body1 iv-388"
                              }
                            >
                              {row.displayName}
                            </div>
                          </>
                        );
                      },
                    },
                    {
                      id: "column-1",
                      header: () => <>{t("admin-recruiter-email")}</>,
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
                        return <>{row.email}</>;
                      },
                    },
                    {
                      id: "column-2",
                      header: () => <>{t("admin-recruiter-created")}</>,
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
                            {new Date(row.createdAt).toLocaleDateString(locale)}
                          </>
                        );
                      },
                    },
                    {
                      id: "column-3",
                      header: () => <>{t("admin-recruiter-status")}</>,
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
                                row.status === "ACTIVE" ? "success" : "warning"
                              }
                              className={"interview-status"}
                            >
                              {row.status === "ACTIVE"
                                ? t("admin-recruiter-status-active")
                                : t("admin-recruiter-status-pending")}
                            </Badge>
                          </>
                        );
                      },
                    },
                    {
                      id: "column-4",
                      header: () => <>{t("web-ui-079")}</>,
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
                            {row.status === "PENDING" && (
                              <Button
                                variant={"default"}
                                size={"sm"}
                                type={"button"}
                                disabled={Boolean(busyId)}
                                onClick={() => void activate(row)}
                                className={"iv-390"}
                                style={
                                  { "--iv-390-0": primary } as CSSProperties
                                }
                              >
                                {busyId === row.id
                                  ? t("admin-recruiter-activating")
                                  : t("admin-recruiter-activate")}
                              </Button>
                            )}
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
              )}
            </CardContent>
          </Card>
        </div>
      }
    </BaseLayout>
  );
}
