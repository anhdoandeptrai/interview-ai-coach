import {
  BaseLayout,
  DataTable,
  type DataTableColumnDef,
  useDialog,
} from "@cas/common-ui";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@cas/common-ui/shadcn";
import {
  CheckmarkCircle02Icon,
  Clock01Icon,
  Refresh03Icon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { RecruiterAccount } from "@interview/contracts";
import {
  useWorkspaceRefreshListener,
  workspaceTokens,
} from "@interview/design-system";
import type { CSSProperties, ChangeEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "../../i18n";
import { api } from "../../infrastructure/apiClient";
const { primary } = workspaceTokens;
const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
export function Recruiters({ token }: { token: string }) {
  const dialog = useDialog();
  const { t, locale } = useTranslation();
  const [rows, setRows] = useState<RecruiterAccount[]>([]);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const requestIdRef = useRef(0);
  const load = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setError("");
    try {
      const items = await api.recruiters(token, "", search);
      if (reqId === requestIdRef.current) setRows(items);
    } catch (cause) {
      if (reqId === requestIdRef.current) {
        setError(
          cause instanceof Error
            ? cause.message
            : t("admin-recruiters-load-error"),
        );
      }
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, [search, token]);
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
  const columns = useMemo<DataTableColumnDef<RecruiterAccount>[]>(
    () => [
      {
        accessorKey: "displayName",
        header: t("admin-recruiter-name"),
        minSize: 180,
        enableColumnFilter: true,
        meta: {
          filter: {
            variant: "search",
            placeholder: t("admin-recruiter-name"),
          },
        },
        cell: ({ row: tableRow }) => (
          <div className={"interview-type interview-body1 iv-388"}>
            {tableRow.original.displayName}
          </div>
        ),
      },
      {
        accessorKey: "email",
        header: t("admin-recruiter-email"),
        minSize: 220,
        enableColumnFilter: true,
        meta: {
          filter: {
            variant: "search",
            placeholder: t("admin-recruiter-email"),
          },
        },
      },
      {
        accessorKey: "createdAt",
        header: t("admin-recruiter-created"),
        type: "dateTime",
        minSize: 140,
        cell: ({ row: tableRow }) => (
          <>{new Date(tableRow.original.createdAt).toLocaleDateString(locale)}</>
        ),
      },
      {
        accessorKey: "status",
        header: t("admin-recruiter-status"),
        textAlign: "center",
        minSize: 160,
        enableColumnFilter: true,
        meta: {
          filter: {
            variant: "faceted",
            placeholder: t("admin-recruiter-status"),
            options: [
              { value: "PENDING", label: t("admin-recruiter-status-pending") },
              { value: "ACTIVE", label: t("admin-recruiter-status-active") },
            ],
          },
        },
        cell: ({ row: tableRow }) => {
          const row = tableRow.original;
          return (
            <Badge
              appearance="raised"
              variant="secondary"
              data-tone={row.status === "ACTIVE" ? "success" : "warning"}
              className={"table-badge interview-status"}
            >
              <HugeiconsIcon
                icon={
                  row.status === "ACTIVE" ? CheckmarkCircle02Icon : Clock01Icon
                }
                size={12}
                aria-hidden="true"
              />
              {row.status === "ACTIVE"
                ? t("admin-recruiter-status-active")
                : t("admin-recruiter-status-pending")}
            </Badge>
          );
        },
      },
      {
        id: "actions",
        header: t("web-ui-079"),
        textAlign: "center",
        minSize: 140,
        enableSorting: false,
        cell: ({ row: tableRow }) => {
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
                  style={{ "--iv-390-0": primary } as CSSProperties}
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
    ],
    [activate, busyId, locale, t],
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
          tableId="admin-recruiters"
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
                  id={"field-recruiters-360"}
                  aria-label={t("admin-recruiters-search")}
                  placeholder={t("admin-recruiters-search")}
                  value={search}
                  onChange={(event: ChangeEvent<HTMLInputElement>) =>
                    setSearch(event.target.value)
                  }
                />
                <InputGroupAddon align="inline-end">
                  <HugeiconsIcon icon={Search01Icon} size={16} />
                </InputGroupAddon>
              </InputGroup>
              <Button
                variant="outline"
                size="icon"
                type="button"
                disabled={loading}
                aria-label={t("admin-jobs-refresh")}
                title={t("admin-jobs-refresh")}
                onClick={() => {
                  setLoading(true);
                  void load();
                }}
              >
                <HugeiconsIcon icon={Refresh03Icon} size={16} />
              </Button>
            </div>
          }
        />
      </div>
    </BaseLayout>
  );
}
