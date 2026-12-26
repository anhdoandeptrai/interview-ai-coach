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
  Badge,
  Button,
  Dialog,
} from "@cas/common-ui/shadcn";
import {
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Refresh03Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { OrganizationStatus } from "@interview/contracts";
import {
  useWorkspaceRefreshListener,
  workspaceTokens,
} from "@interview/design-system";
import type { CSSProperties } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "../../i18n";
import type { AdminOrganization } from "../../infrastructure/apiClient";
import { api } from "../../infrastructure/apiClient";
const { primary } = workspaceTokens;
const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
export function OrganizationVerification({ token }: { token: string }) {
  const dialog = useDialog();
  const { t } = useTranslation();
  const [rows, setRows] = useState<AdminOrganization[]>([]);
  const [pending, setPending] = useState<{
    id: string;
    name: string;
    next: OrganizationStatus;
  } | null>(null);
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);
  const load = useCallback(() => {
    const reqId = ++requestIdRef.current;
    setError("");
    api
      .organizations(token, "")
      .then((items) => {
        if (reqId === requestIdRef.current) setRows(items);
      })
      .catch((cause) => {
        if (reqId === requestIdRef.current) {
          setError(
            cause instanceof Error
              ? cause.message
              : t("admin-organizations-load-error"),
          );
        }
      })
      .finally(() => {
        if (reqId === requestIdRef.current) setBusy(false);
      });
  }, [token]);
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
  const columns = useMemo<DataTableColumnDef<AdminOrganization>[]>(
    () => [
      {
        accessorKey: "name",
        header: t("web-ui-076"),
        minSize: 220,
        enableColumnFilter: true,
        meta: {
          filter: {
            variant: "search",
            placeholder: t("web-ui-076"),
          },
        },
        cell: ({ row: tableRow }) => {
          const row = tableRow.original;
          return (
            <div>
              <div className={"interview-type interview-body1 iv-334"}>
                {row.name}
              </div>
              <span className={"interview-type interview-caption iv-335"}>
                {row.slug}
              </span>
            </div>
          );
        },
      },
      {
        id: "members",
        accessorFn: (row) => row._count.members,
        header: t("web-ui-093"),
        type: "number",
        minSize: 130,
        cell: ({ row: tableRow }) => <>{tableRow.original._count.members}</>,
      },
      {
        id: "opportunities",
        accessorFn: (row) => row._count.opportunities,
        header: t("web-ui-094"),
        type: "number",
        minSize: 130,
        cell: ({ row: tableRow }) => (
          <>{tableRow.original._count.opportunities}</>
        ),
      },
      {
        accessorKey: "status",
        header: t("web-ui-078"),
        textAlign: "center",
        minSize: 150,
        enableColumnFilter: true,
        meta: {
          filter: {
            variant: "faceted",
            placeholder: t("web-ui-078"),
            options: [
              { value: "PENDING", label: t("web-ui-061") },
              { value: "VERIFIED", label: t("web-ui-090") },
              { value: "SUSPENDED", label: t("web-ui-091") },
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
                row.status === "VERIFIED"
                  ? "success"
                  : row.status === "SUSPENDED"
                    ? "danger"
                    : "warning"
              }
              className={"table-badge interview-status"}
            >
              <HugeiconsIcon
                icon={
                  row.status === "VERIFIED"
                    ? CheckmarkCircle02Icon
                    : row.status === "SUSPENDED"
                      ? Cancel01Icon
                      : Clock01Icon
                }
                size={12}
                aria-hidden="true"
              />
              {row.status === "VERIFIED"
                ? t("web-ui-090")
                : row.status === "SUSPENDED"
                  ? t("web-ui-091")
                  : t("web-ui-061")}
            </Badge>
          );
        },
      },
      {
        id: "actions",
        header: t("web-ui-079"),
        textAlign: "center",
        minSize: 180,
        enableSorting: false,
        cell: ({ row: tableRow }) => {
          const row = tableRow.original;
          return (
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
                  style={{ "--iv-337-0": primary } as CSSProperties}
                >
                  {t("web-ui-095")}
                </Button>
              )}
              {row.status !== "SUSPENDED" && (
                <Button
                  variant={"outline"}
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
          );
        },
      },
    ],
    [t],
  );

  return (
    <BaseLayout fillHeight className="interview-page">
      <div className="interview-table-shell">
        {error && (
          <Alert variant={"destructive"}>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <DataTable
          tableId="admin-organizations"
          data={rows}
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
          className="interview-data-table"
          toolbarLeading={
            <div className="interview-table-toolbar">
              <Button
                variant="outline"
                size="icon"
                type="button"
                disabled={busy}
                aria-label={t("admin-jobs-refresh")}
                title={t("admin-jobs-refresh")}
                onClick={() => {
                  setBusy(true);
                  load();
                }}
              >
                <HugeiconsIcon icon={Refresh03Icon} size={16} />
              </Button>
            </div>
          }
        />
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
    </BaseLayout>
  );
}
