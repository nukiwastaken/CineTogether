import { isTauri } from "@tauri-apps/api/core";
import { fetch as nativeFetch } from "@tauri-apps/plugin-http";
import { EventSource as NativeEventSource } from "eventsource";

// WKWebView uses tauri://localhost. The production server only permits
// Windows WebView origins for browser requests, including EventSource.
const api = process.env.NEXT_PUBLIC_POCKETBASE_URL;
if (isTauri() && !process.env.CINETOGETHER_WINDOWS && api?.startsWith("https://")) {
  const webFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    return url.startsWith(api + "/api/")
      ? nativeFetch(input, { ...init, maxRedirections: 0 })
      : webFetch(input, init);
  };

  // PocketBase constructs EventSource directly for its realtime subscription.
  class PocketBaseEvents extends NativeEventSource {
    constructor(url: string | URL) {
      super(url, { fetch: (input, init) => window.fetch(input, init) });
    }
  }
  Object.defineProperty(window, "EventSource", { value: PocketBaseEvents, configurable: true });
}
