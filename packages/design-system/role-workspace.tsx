import {
  Alert,
  AlertDescription,
  Card,
  CardContent,
  Skeleton,
} from "@cas/common-ui/shadcn";
import type { ReactNode } from "react";

// Product semantic aliases; the common provider owns their light/dark values.
export const workspaceTokens = {
  navy: "var(--foreground)",
  ink: "var(--foreground)",
  muted: "var(--muted-foreground)",
  primary: "var(--primary)",
  primaryHover: "var(--primary)",
  primarySoft: "var(--accent)",
  primaryTint: "var(--accent)",
  tertiarySoft: "var(--accent)",
  border: "var(--border)",
  background: "var(--background)",
  surface: "var(--card)",
  navSurface: "var(--sidebar)",
  success: "var(--interview-success)",
  successSoft: "var(--interview-success-soft)",
  warning: "var(--interview-warning)",
  warningSoft: "var(--interview-warning-soft)",
  danger: "var(--destructive)",
  dangerSoft: "var(--interview-danger-soft)",
};

export function WorkspaceKpi({
  icon,
  label,
  value,
  trend,
}: {
  icon: ReactNode;
  label: string;
  value: string | number;
  trend: string;
}) {
  return (
    <Card className="interview-kpi">
      <CardContent className="interview-kpi-content">
        <span className="interview-kpi-icon" aria-hidden>
          {icon}
        </span>
        <div className="interview-kpi-label">{label}</div>
        <div className="interview-kpi-value">{value}</div>
        <div className="interview-kpi-trend">{trend}</div>
      </CardContent>
    </Card>
  );
}
export function WorkspaceLoading() {
  return (
    <div className="interview-loading" aria-busy="true">
      <Skeleton className="interview-loading-heading" />
      <Skeleton className="interview-loading-panel" />
      <Skeleton className="interview-loading-panel" />
    </div>
  );
}
export function WorkspaceError({ message }: { message: string }) {
  return (
    <Alert variant="destructive">
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}
