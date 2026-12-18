import { BaseLayout, DataTable, DialogCAS, useDialog } from "@cas/common-ui";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  Field,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cas/common-ui/shadcn";
import type { OpportunityStatus } from "@interview/contracts";
import {
  WORKSPACE_REALTIME_EVENT,
  WORKSPACE_REFRESH_EVENT,
  WorkspaceLoading,
  workspaceTokens,
} from "@interview/design-system";
import type { CSSProperties } from "react";
import { useEffect, useState } from "react";
import { useTranslation } from "../../i18n";
import type { AdminOpportunity } from "../../infrastructure/apiClient";
import { api } from "../../infrastructure/apiClient";
const { border, primary } = workspaceTokens;
type ChangeRequest = {
  row: AdminOpportunity;
  status: OpportunityStatus;
} | null;
export function Moderation({ token }: { token: string }) {
  const dialog = useDialog();
  const { t, locale } = useTranslation();
  const [rows, setRows] = useState<AdminOpportunity[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<AdminOpportunity | null>(null);
  const [pending, setPending] = useState<ChangeRequest>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    let requestInFlight = false;
    let initialTimer: number | undefined;
    const loadRows = async (showLoading = false) => {
      if (!active || requestInFlight) return;
      requestInFlight = true;
      if (showLoading) setLoading(true);
      try {
        const items = await api.opportunities(token, search, status);
        if (active) {
          setRows(items);
          setSelected((current) =>
            current
              ? (items.find((item) => item.id === current.id) ?? current)
              : null,
          );
          setError("");
        }
      } catch (cause) {
        if (active)
          setError(
            cause instanceof Error ? cause.message : t("admin-jobs-load-error"),
          );
      } finally {
        requestInFlight = false;
        if (active) {
          setLoading(false);
        }
      }
    };
    const onRefresh = () => {
      if (document.visibilityState === "visible") void loadRows();
    };
    const onRealtime = (event: Event) => {
      const type = (
        event as CustomEvent<{
          type?: string;
        }>
      ).detail?.type;
      if (
        document.visibilityState === "visible" &&
        type &&
        type !== "realtime.disconnected"
      )
        void loadRows();
    };
    initialTimer = window.setTimeout(() => {
      initialTimer = undefined;
      void loadRows(true);
    }, 250);
    window.addEventListener(WORKSPACE_REFRESH_EVENT, onRefresh);
    window.addEventListener(WORKSPACE_REALTIME_EVENT, onRealtime);
    return () => {
      active = false;
      if (initialTimer !== undefined) window.clearTimeout(initialTimer);
      window.removeEventListener(WORKSPACE_REFRESH_EVENT, onRefresh);
      window.removeEventListener(WORKSPACE_REALTIME_EVENT, onRealtime);
    };
  }, [token, search, status, locale]);
  async function confirmChange() {
    if (!pending) return;
    setBusy(true);
    setError("");
    try {
      await api.updateOpportunityStatus(token, pending.row.id, pending.status);
      setMessage(
        pending.status === "CLOSED"
          ? t("admin-job-closed")
          : t("admin-job-published"),
      );
      setPending(null);
      setRows(await api.opportunities(token, search, status));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("admin-job-update-error"),
      );
      void dialog.showErrorDialog(
        cause instanceof Error ? cause.message : t("admin-job-update-error"),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <BaseLayout className="interview-page">
      {
        <div className={"iv-303"}>
          <div>
            <h1 className={"interview-type interview-h4 iv-217"}>
              {t("web-ui-068")}
            </h1>
            <div className={"interview-type interview-body1 iv-218"}>
              {t("web-ui-069")}
            </div>
            <span className={"interview-type interview-caption iv-219"}>
              {t("admin-jobs-live-refresh")}
            </span>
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
            className={"interview-card iv-231"}
            style={{ "--iv-231-0": "1px solid " + border } as CSSProperties}
          >
            <CardContent>
              <div className={"iv-229"}>
                <Field className="interview-field">
                  <FieldLabel htmlFor={"field-moderation-223"}>
                    {t("web-ui-070")}
                  </FieldLabel>
                  <Input
                    id={"field-moderation-223"}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className={"interview-input iv-224"}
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
              </div>
            </CardContent>
          </Card>
          <Card
            className={"interview-card iv-266"}
            style={{ "--iv-266-0": "1px solid " + border } as CSSProperties}
          >
            <CardContent className={"iv-265"}>
              {loading ? (
                <WorkspaceLoading />
              ) : (
                <DataTable
                  mobileLayout="scroll"
                  pageSize={Math.max(rows.length, 1)}
                  persistence={{ enabled: false, tableId: "Moderation.tsx" }}
                  data={rows}
                  columns={[
                    {
                      id: "column-0",
                      header: () => <>{t("web-ui-075")}</>,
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
                            <Button
                              variant={"ghost"}
                              type={"button"}
                              onClick={() => setSelected(row)}
                              className={"iv-258"}
                              style={
                                {
                                  "--iv-258-0": "var(--interview-link)",
                                } as CSSProperties
                              }
                            >
                              {row.title}
                            </Button>
                          </>
                        );
                      },
                    },
                    {
                      id: "column-1",
                      header: () => <>{t("web-ui-076")}</>,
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
                                "interview-type interview-body1 iv-259"
                              }
                            >
                              {row.organization.name}
                            </div>
                            <span
                              className={
                                "interview-type interview-caption iv-260"
                              }
                            >
                              {row.organization.status === "VERIFIED"
                                ? t("web-ui-090")
                                : row.organization.status === "SUSPENDED"
                                  ? t("web-ui-091")
                                  : t("web-ui-061")}
                            </span>
                          </>
                        );
                      },
                    },
                    {
                      id: "column-2",
                      header: () => <>{t("web-ui-077")}</>,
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
                        return <>{row.applicationCount}</>;
                      },
                    },
                    {
                      id: "column-3",
                      header: () => <>{t("web-ui-078")}</>,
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
                                row.status === "PUBLISHED"
                                  ? "success"
                                  : row.status === "CLOSED"
                                    ? "default"
                                    : "warning"
                              }
                              className={"interview-status"}
                            >
                              {row.status === "PUBLISHED"
                                ? t("web-ui-073")
                                : row.status === "CLOSED"
                                  ? t("web-ui-074")
                                  : t("web-ui-072")}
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
                        return (
                          <>
                            {new Date(row.updatedAt).toLocaleDateString(locale)}
                          </>
                        );
                      },
                    },
                    {
                      id: "column-5",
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
                            <div className={"iv-264"}>
                              {row.status !== "CLOSED" && (
                                <Button
                                  variant={"ghost"}
                                  size={"sm"}
                                  type={"button"}
                                  onClick={() =>
                                    setPending({ row, status: "CLOSED" })
                                  }
                                >
                                  {t("web-ui-080")}
                                </Button>
                              )}
                              {row.status !== "PUBLISHED" && (
                                <Button
                                  variant={"default"}
                                  size={"sm"}
                                  type={"button"}
                                  disabled={
                                    row.organization.status !== "VERIFIED"
                                  }
                                  onClick={() =>
                                    setPending({ row, status: "PUBLISHED" })
                                  }
                                  className={"iv-263"}
                                  style={
                                    { "--iv-263-0": primary } as CSSProperties
                                  }
                                >
                                  {t("web-ui-081")}
                                </Button>
                              )}
                            </div>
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
          <Dialog
            open={Boolean(selected)}
            onOpenChange={(open) => {
              if (!open) (() => setSelected(null))();
            }}
          >
            <DialogCAS
              loadingFooter={busy}
              title={<>{selected?.title}</>}
              footer={
                <>
                  <Button
                    variant={"ghost"}
                    type={"button"}
                    onClick={() => setSelected(null)}
                  >
                    {t("web-ui-086")}
                  </Button>
                </>
              }
              className="interview-dialog"
            >
              <div className={"interview-dialog-body"}>
                <div className={"iv-289"}>
                  <div className={"interview-type interview-body2 iv-281"}>
                    {selected?.organization.name} ·{" "}
                    {selected?.organization.status === "VERIFIED"
                      ? t("web-ui-090")
                      : selected?.organization.status === "SUSPENDED"
                        ? t("web-ui-091")
                        : t("web-ui-061")}{" "}
                    ·{" "}
                    {selected?.status === "PUBLISHED"
                      ? t("web-ui-073")
                      : selected?.status === "CLOSED"
                        ? t("web-ui-074")
                        : t("web-ui-072")}
                  </div>
                  <div className={"interview-type interview-body1 iv-282"}>
                    {selected?.description}
                  </div>
                  <div className={"interview-type interview-body2"}>
                    <strong>{t("web-ui-083")}</strong>{" "}
                    {selected?.requiredSkills.join(", ") ||
                      t("web-extra-ui-010")}
                  </div>
                  <div className={"interview-type interview-body2"}>
                    <strong>{t("web-ui-084")}</strong>{" "}
                    {selected?.preferredSkills.join(", ") ||
                      t("web-extra-ui-010")}
                  </div>
                  <div className={"interview-type interview-body2"}>
                    <strong>{t("web-ui-085")}</strong>{" "}
                    {selected?.applicationCount ?? 0}
                  </div>
                </div>
              </div>
            </DialogCAS>
          </Dialog>
          <Dialog
            open={Boolean(pending)}
            onOpenChange={(open) => {
              if (!open) (() => !busy && setPending(null))();
            }}
          >
            <DialogCAS
              loadingFooter={busy}
              title={
                <>
                  {pending?.status === "CLOSED"
                    ? t("web-extra-ui-011")
                    : t("web-extra-ui-012")}
                </>
              }
              footer={
                <>
                  <Button
                    variant={"ghost"}
                    type={"button"}
                    disabled={busy}
                    onClick={() => setPending(null)}
                  >
                    {t("web-ui-087")}
                  </Button>
                  <Button
                    variant={"default"}
                    type={"button"}
                    disabled={busy}
                    onClick={() => void confirmChange()}
                  >
                    {busy ? t("web-extra-ui-015") : t("web-ui-096")}
                  </Button>
                </>
              }
              className="interview-dialog"
            >
              <div className={"interview-dialog-body"}>
                <div className={"interview-type interview-body1"}>
                  {pending?.row.title} · {pending?.row.organization.name}
                </div>
                <div className={"interview-type interview-body1 iv-301"}>
                  {pending?.status === "CLOSED"
                    ? t("web-extra-ui-013")
                    : t("web-extra-ui-014")}
                </div>
              </div>
            </DialogCAS>
          </Dialog>
        </div>
      }
    </BaseLayout>
  );
}
