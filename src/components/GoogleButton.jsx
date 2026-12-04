import { useEffect, useRef } from "react";
import { useGoogleOAuth } from "@react-oauth/google";

// google.accounts.id.initialize() must run only once per page load, otherwise GSI logs
// "initialize() is called multiple times". These live at module level so they survive
// StrictMode double-effects and moving between the candidate/recruiter login pages.
let initializedFor = null; // client id GSI was initialized with
let active = null; // ref to the handlers of whichever button is currently mounted

export default function GoogleButton({ onSuccess, onError, text = "continue_with" }) {
  const { clientId, scriptLoadedSuccessfully } = useGoogleOAuth();
  const btnRef = useRef(null);
  const handlers = useRef({});
  handlers.current = { onSuccess, onError }; // always the latest handlers, no re-init needed

  useEffect(() => {
    if (!scriptLoadedSuccessfully || !btnRef.current) return;
    const gsi = window.google.accounts.id;

    if (initializedFor !== clientId) {
      gsi.initialize({
        client_id: clientId,
        callback: (res) => {
          if (res?.credential) active?.current.onSuccess?.(res);
          else active?.current.onError?.();
        },
      });
      initializedFor = clientId;
    }

    active = handlers;
    gsi.renderButton(btnRef.current, {
      type: "standard",
      theme: "outline",
      size: "large",
      text,
    });

    return () => {
      if (active === handlers) active = null;
    };
  }, [scriptLoadedSuccessfully, clientId, text]);

  return <div ref={btnRef} />;
}