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
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@cas/common-ui/shadcn";
import {
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { OpportunityStatus } from "@interview/contracts";
import {
  WORKSPACE_REALTIME_EVENT,
  WORKSPACE_REFRESH_EVENT,
  workspaceTokens,
} from "@interview/design-system";
import type { CSSProperties, ChangeEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "../../i18n";
import type { AdminOpportunity } from "../../infrastructure/apiClient";
import { api } from "../../infrastructure/apiClient";
const { primary } = workspaceTokens;
const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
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
        type !== "realtime.connected" &&
        type !== "realtime.disconnected" &&
        type !== "notification.read" &&
        type !== "notification.read-all"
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
  }, [token, search, status]);
  async function confirmChange() {
    if (!pending) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api.updateOpportunityStatus(token, pending.row.id, pending.status);
      const updatedMessage =
        pending.status === "CLOSED"
          ? t("admin-job-closed")
          : t("admin-job-published");
      setPending(null);
      setMessage(updatedMessage);
      try {
        setRows(await api.opportunities(token, search, status));
      } catch (reloadCause) {
        setError(
          reloadCause instanceof Error
            ? reloadCause.message
            : t("admin-jobs-load-error"),
        );
      }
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
  const columns = useMemo<DataTableColumnDef<AdminOpportunity>[]>(
    () => [
      {
        accessorKey: "title",
        header: t("web-ui-075"),
        minSize: 220,
        enableColumnFilter: true,
        meta: {
          filter: {
            variant: "search",
            placeholder: t("web-ui-070"),
          },
        },
        cell: ({ row: tableRow }) => {
          const row = tableRow.original;
          return (
            <Button
              variant={"ghost"}
              type={"button"}
              onClick={() => setSelected(row)}
              className={"iv-258"}
              style={{ "--iv-258-0": "var(--interview-link)" } as CSSProperties}
            >
              {row.title}
            </Button>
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
        cell: ({ row: tableRow }) => {
          const row = tableRow.original;
          return (
            <div>
              <div className={"interview-type interview-body1 iv-259"}>
                {row.organization.name}
              </div>
              <span className={"interview-type interview-caption iv-260"}>
                {row.organization.status === "VERIFIED"
                  ? t("web-ui-090")
                  : row.organization.status === "SUSPENDED"
                    ? t("web-ui-091")
                    : t("web-ui-061")}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: "applicationCount",
        header: t("web-ui-077"),
        type: "number",
        minSize: 120,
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
              className={"table-badge interview-status"}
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
        accessorKey: "updatedAt",
        header: t("web-ui-021"),
        type: "dateTime",
        minSize: 140,
        cell: ({ row: tableRow }) => (
          <>{new Date(tableRow.original.updatedAt).toLocaleDateString(locale)}</>
        ),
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
            <div className={"iv-264"}>
              {row.status !== "CLOSED" && (
                <Button
                  variant={"ghost"}
                  size={"sm"}
                  type={"button"}
                  onClick={() => setPending({ row, status: "CLOSED" })}
                >
                  {t("web-ui-080")}
                </Button>
              )}
              {row.status !== "PUBLISHED" && (
                <Button
                  variant={"default"}
                  size={"sm"}
                  type={"button"}
                  disabled={row.organization.status !== "VERIFIED"}
                  onClick={() => setPending({ row, status: "PUBLISHED" })}
                  className={"iv-263"}
                  style={{ "--iv-263-0": primary } as CSSProperties}
                >
                  {t("web-ui-081")}
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [locale, t],
  );

  return (
    <BaseLayout fillHeight className="interview-page">
      <div className="interview-table-shell">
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
        <DataTable
          tableId="admin-moderation"
          data={rows}
          columns={columns}
          getRowId={(row) => row.id}
          loading={loading}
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
              <InputGroup className="app-search-field">
                <InputGroupInput
                  id={"field-moderation-223"}
                  aria-label={t("web-ui-070")}
                  placeholder={t("web-ui-070")}
                  value={search}
                  onChange={(event: ChangeEvent<HTMLInputElement>) =>
                    setSearch(event.target.value)
                  }
                />
                <InputGroupAddon align="inline-end">
                  <HugeiconsIcon icon={Search01Icon} size={16} />
                </InputGroupAddon>
              </InputGroup>
            </div>
          }
        />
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
    </BaseLayout>
  );
}
