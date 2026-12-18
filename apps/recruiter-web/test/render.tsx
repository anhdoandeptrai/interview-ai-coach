import { CommonProvider } from "@cas/common-ui";
import {
  render as testingRender,
  type RenderOptions,
} from "@testing-library/react";
import type { PropsWithChildren, ReactElement } from "react";
function Provider({ children }: PropsWithChildren) {
  return (
    <CommonProvider
      config={{
        projectId: "recruiter-web-test",
        persistence: { enabled: false },
        i18n: {
          defaultLocale: "en-US",
          supportedLocales: ["en-US", "vi-VN"],
          persist: false,
        },
      }}
    >
      {children}
    </CommonProvider>
  );
}
export function render(ui: ReactElement, options?: RenderOptions) {
  return testingRender(ui, { wrapper: Provider, ...options });
}
