import { BaseLayout, DataTable, DialogCAS, useDialog } from "@cas/common-ui";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cas/common-ui/shadcn";
import type { OrganizationStatus } from "@interview/contracts";
import {
  useWorkspaceRefreshListener,
  WorkspaceLoading,
  workspaceTokens,
} from "@interview/design-system";
import type { CSSProperties } from "react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "../../i18n";
import type { AdminOrganization } from "../../infrastructure/apiClient";
import { api } from "../../infrastructure/apiClient";
const { border, primary } = workspaceTokens;
export function OrganizationVerification({ token }: { token: string }) {
  const dialog = useDialog();
  const { t } = useTranslation();
  const [status, setStatus] = useState<OrganizationStatus | "">("PENDING");
  const [rows, setRows] = useState<AdminOrganization[]>([]);
  const [pending, setPending] = useState<{
    id: string;
    name: string;
    next: OrganizationStatus;
  } | null>(null);
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    setError("");
    api
      .organizations(token, status)
      .then(setRows)
      .catch((cause) =>
        setError(
          cause instanceof Error
            ? cause.message
            : t("admin-organizations-load-error"),
        ),
      )
      .finally(() => setBusy(false));
  }, [status, t, token]);
  useEffect(() => {
    setBusy(true);
    load();
  }, [load]);
  useWorkspaceRefreshListener(load);
  async function update() {
    if (!pending || saving) return;
    const action = pending;
    setSaving(true);
    try {
      await api.updateOrganizationStatus(token, action.id, action.next);
      setPending(null);
      load();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t("admin-organization-update-error"),
      );
      void dialog.showErrorDialog(
        cause instanceof Error
          ? cause.message
          : t("admin-organization-update-error"),
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <BaseLayout className="interview-page">
      {
        <div className={"iv-354"}>
          <div className={"iv-311"}>
            <div className={"iv-306"}>
              <h1 className={"interview-type interview-h4 iv-304"}>
                {t("web-ui-004")}
              </h1>
              <div className={"interview-type interview-body1 iv-305"}>
                {t("web-ui-088")}
              </div>
            </div>
            <Select
              value={String(status) || "__all__"}
              onValueChange={(value) =>
                setStatus(
                  (value === "__all__" ? "" : value) as OrganizationStatus | "",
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
                  value={String("") || "__all__"}
                  key={String("") || "__all__"}
                >
                  {t("web-ui-089")}
                </SelectItem>
                <SelectItem
                  value={String("PENDING") || "__all__"}
                  key={String("PENDING") || "__all__"}
                >
                  {t("web-ui-061")}
                </SelectItem>
                <SelectItem
                  value={String("VERIFIED") || "__all__"}
                  key={String("VERIFIED") || "__all__"}
                >
                  {t("web-ui-090")}
                </SelectItem>
                <SelectItem
                  value={String("SUSPENDED") || "__all__"}
                  key={String("SUSPENDED") || "__all__"}
                >
                  {t("web-ui-091")}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          {error && (
            <Alert variant={"destructive"}>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <Card
            className={"interview-card iv-341"}
            style={{ "--iv-341-0": "1px solid " + border } as CSSProperties}
          >
            <CardContent>
              {busy ? (
                <WorkspaceLoading />
              ) : !rows.length ? (
                <div className={"interview-type interview-body1 iv-313"}>
                  {t("admin-organizations-empty")}
                </div>
              ) : (
                <DataTable
                  mobileLayout="scroll"
                  pageSize={Math.max(rows.length, 1)}
                  persistence={{
                    enabled: false,
                    tableId: "OrganizationVerification.tsx",
                  }}
                  data={rows}
                  columns={[
                    {
                      id: "column-0",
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
                                "interview-type interview-body1 iv-334"
                              }
                            >
                              {row.name}
                            </div>
                            <span
                              className={
                                "interview-type interview-caption iv-335"
                              }
                            >
                              {row.slug}
                            </span>
                          </>
                        );
                      },
                    },
                    {
                      id: "column-1",
                      header: () => <>{t("web-ui-093")}</>,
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
                        return <>{row._count.members}</>;
                      },
                    },
                    {
                      id: "column-2",
                      header: () => <>{t("web-ui-094")}</>,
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
                        return <>{row._count.opportunities}</>;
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
                                row.status === "VERIFIED"
                                  ? "success"
                                  : row.status === "SUSPENDED"
                                    ? "error"
                                    : "warning"
                              }
                              className={"interview-status"}
                            >
                              {row.status === "VERIFIED"
                                ? t("web-ui-090")
                                : row.status === "SUSPENDED"
                                  ? t("web-ui-091")
                                  : t("web-ui-061")}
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
                            <div className={"iv-339"}>
                              {row.status !== "VERIFIED" && (
                                <Button
                                  variant={"default"}
                                  size={"sm"}
                                  type={"button"}
                                  onClick={() =>
                                    setPending({
                                      id: row.id,
                                      name: row.name,
                                      next: "VERIFIED",
                                    })
                                  }
                                  className={"iv-337"}
                                  style={
                                    { "--iv-337-0": primary } as CSSProperties
                                  }
                                >
                                  {t("web-ui-095")}
                                </Button>
                              )}
                              {row.status !== "SUSPENDED" && (
                                <Button
                                  variant={"ghost"}
                                  size={"sm"}
                                  type={"button"}
                                  onClick={() =>
                                    setPending({
                                      id: row.id,
                                      name: row.name,
                                      next: "SUSPENDED",
                                    })
                                  }
                                >
                                  {t("web-ui-091")}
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
            open={Boolean(pending)}
            onOpenChange={(open) => {
              if (!open && !saving) (() => setPending(null))();
            }}
          >
            <DialogCAS
              loadingFooter={saving}
              title={
                <>
                  {pending?.next === "SUSPENDED"
                    ? t("web-extra-ui-016")
                    : t("web-extra-ui-017")}
                </>
              }
              footer={
                <>
                  <Button
                    variant={"ghost"}
                    type={"button"}
                    disabled={saving}
                    onClick={() => setPending(null)}
                  >
                    {t("web-ui-087")}
                  </Button>
                  <Button
                    variant={"default"}
                    type={"button"}
                    disabled={saving}
                    onClick={() => void update()}
                  >
                    {t("web-ui-096")}
                  </Button>
                </>
              }
              className="interview-dialog"
            >
              <div className={"interview-dialog-body"}>
                <div className={"interview-type interview-body1"}>
                  {pending?.name}
                </div>
                <div className={"interview-type interview-body1 iv-352"}>
                  {pending?.next === "SUSPENDED"
                    ? t("web-extra-ui-018")
                    : t("web-extra-ui-019")}
                </div>
              </div>
            </DialogCAS>
          </Dialog>
        </div>
      }
    </BaseLayout>
  );
}
