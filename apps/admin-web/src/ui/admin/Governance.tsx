import { BaseLayout } from "@cas/common-ui";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
} from "@cas/common-ui/shadcn";
import { AiBrain01Icon, Download01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { AnalyticsOverview } from "@interview/contracts";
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
const { primary, border } = workspaceTokens;
export function Governance({ token }: { token: string }) {
  const { t } = useTranslation();
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const load = useCallback(() => {
    setError("");
    api
      .analytics(token)
      .then(setAnalytics)
      .catch((cause) =>
        setError(
          cause instanceof Error ? cause.message : t("admin-ai-load-error"),
        ),
      );
  }, [token]);
  useEffect(() => {
    load();
  }, [load]);
  useWorkspaceRefreshListener(load);
  async function download(kind: "research" | "labels") {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const blob =
        kind === "research"
          ? await api.exportResearchDataset(token)
          : await api.exportMediaLabelQueue(token);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download =
        kind === "research"
          ? "interview-ai-research-v1.ndjson"
          : "interview-ai-media-label-queue.ndjson";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage(
        kind === "research"
          ? t("admin-research-exported")
          : t("admin-media-exported"),
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("admin-data-export-error"),
      );
    } finally {
      setBusy(false);
    }
  }
  if (!analytics && !error)
    return (
      <BaseLayout className="interview-page">{<WorkspaceLoading />}</BaseLayout>
    );
  const cost =
    analytics?.aiCostMicros == null
      ? t("admin-cost-unknown")
      : `${(analytics.aiCostMicros / 1000000).toFixed(4)} USD`;
  return (
    <BaseLayout className="interview-page">
      {
        <div className={"iv-108"}>
          <div>
            <h1 className={"interview-type interview-h4 iv-76"}>
              {t("web-ui-039")}
            </h1>
            <div className={"interview-type interview-body1 iv-77"}>
              {t("web-ui-040")}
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
          <div className={"iv-85"}>
            <WorkspaceKpi
              icon={
                <HugeiconsIcon icon={AiBrain01Icon} size={20}></HugeiconsIcon>
              }
              label={t("web-ui-041")}
              value={analytics?.aiRuns ?? 0}
              trend={t("admin-governance-recorded-runs")}
            />
            <WorkspaceKpi
              icon={
                <HugeiconsIcon icon={AiBrain01Icon} size={20}></HugeiconsIcon>
              }
              label={t("web-ui-042")}
              value={analytics?.aiFailures ?? 0}
              trend={t("admin-governance-failed-runs")}
            />
            <WorkspaceKpi
              icon={
                <HugeiconsIcon icon={AiBrain01Icon} size={20}></HugeiconsIcon>
              }
              label={t("web-ui-043")}
              value={
                analytics?.aiAverageLatencyMs == null
                  ? "\u2014"
                  : `${analytics.aiAverageLatencyMs} ms`
              }
              trend={t("admin-governance-worker-telemetry")}
            />
            <WorkspaceKpi
              icon={
                <HugeiconsIcon icon={AiBrain01Icon} size={20}></HugeiconsIcon>
              }
              label={t("web-ui-044")}
              value={cost}
              trend={t("admin-governance-hide-unknown-cost")}
            />
          </div>
          <div className={"iv-102"}>
            <Card
              className={"interview-card iv-93"}
              style={{ "--iv-93-0": "1px solid " + border } as CSSProperties}
            >
              <CardContent>
                <div className={"iv-88"}>
                  <div className={"interview-type interview-body1 iv-86"}>
                    {t("web-ui-045")}
                  </div>
                  <Badge className={"interview-status iv-87"}>
                    {t("admin-research-example-count", {
                      count: analytics?.researchExamples ?? 0,
                    })}
                  </Badge>
                </div>
                <div className={"interview-type interview-body2 iv-89"}>
                  {t("web-ui-046")}
                </div>
                <Button
                  variant={"outline"}
                  type={"button"}
                  onClick={() => void download("research")}
                  disabled={busy}
                  className={"interview-full-width iv-91"}
                  style={
                    { "--iv-91-0": "var(--interview-link)" } as CSSProperties
                  }
                >
                  {
                    <HugeiconsIcon
                      icon={Download01Icon}
                      size={20}
                    ></HugeiconsIcon>
                  }
                  {t("web-ui-047")}
                </Button>
              </CardContent>
            </Card>
            <Card
              className={"interview-card iv-101"}
              style={{ "--iv-101-0": "1px solid " + border } as CSSProperties}
            >
              <CardContent>
                <div className={"iv-96"}>
                  <div className={"interview-type interview-body1 iv-94"}>
                    {t("web-ui-048")}
                  </div>
                  <Badge className={"interview-status iv-95"}>
                    {t("admin-media-queue-count", {
                      count: analytics?.mediaLabelQueueSize ?? 0,
                    })}
                  </Badge>
                </div>
                <div className={"interview-type interview-body2 iv-97"}>
                  {t("web-ui-049")}
                </div>
                <Button
                  variant={"default"}
                  type={"button"}
                  onClick={() => void download("labels")}
                  disabled={busy}
                  className={"interview-full-width iv-99"}
                  style={{ "--iv-99-0": primary } as CSSProperties}
                >
                  {
                    <HugeiconsIcon
                      icon={Download01Icon}
                      size={20}
                    ></HugeiconsIcon>
                  }
                  {t("web-ui-050")}
                </Button>
              </CardContent>
            </Card>
          </div>
          <Card
            className={"interview-card iv-107"}
            style={{ "--iv-107-0": "1px solid " + border } as CSSProperties}
          >
            <CardContent>
              <div className={"interview-type interview-body1 iv-103"}>
                {t("web-ui-051")}
              </div>
              <div className={"interview-type interview-body2 iv-104"}>
                {t("web-ui-052")}
              </div>
              <div className={"interview-type interview-body2 iv-105"}>
                {t("web-ui-053")}
              </div>
            </CardContent>
          </Card>
        </div>
      }
    </BaseLayout>
  );
}
