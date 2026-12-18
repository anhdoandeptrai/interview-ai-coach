import "@cas/common-ui/styles.css";
import "@interview/design-system/styles.css";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import App from "./ReferenceRecruiterApp";
import { I18nProvider } from "./i18n";
import { sessionStore } from "./infrastructure/apiClient";
import "./styles.css";

function Root() {
  const [userId, setUserId] = useState(() => sessionStore.read()?.user.id);
  useEffect(() => {
    const updateIdentity = () => setUserId(sessionStore.read()?.user.id);
    window.addEventListener("interview:session-changed", updateIdentity);
    return () =>
      window.removeEventListener("interview:session-changed", updateIdentity);
  }, []);
  return (
    <I18nProvider key={userId ?? "guest"} userId={userId}>
      <App />
    </I18nProvider>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
);
