/** Optional production build for a single account behind a same-origin session gateway. */
export const managed = import.meta.env?.VITE_SESSION_GATEWAY === "1";

export function hubPath(path: string, page: string) {
  const base = new URL(page);
  const source = new URL(path, base.origin);
  if (source.origin !== base.origin || source.username || source.password || !source.pathname.startsWith("/v1/")) throw Error("Invalid chat path");
  return new URL(`./hub${source.pathname}${source.search}`, base).href;
}

export function returnToManager() {
  document.documentElement.hidden = true;
  location.replace("../");
}

export const managedFetch: typeof fetch = async (input, init) => {
  const url = hubPath(input instanceof Request ? input.url : String(input), location.href);
  const headers = new Headers(init?.headers);
  headers.delete("authorization");
  headers.set("X-WeChat-Console", "1");
  const result = await fetch(url, {
    ...init,
    headers,
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
  });
  if (result.status === 401 || result.headers.has("X-Chat-Offline")) returnToManager();
  return result;
};

export function watchSession() {
  async function check() {
    try {
      const result = await fetch("../api/status", {
        headers: { "X-WeChat-Console": "1" },
        cache: "no-store",
      });
      if (!result.ok || (await result.json()).state !== "online") returnToManager();
      else document.documentElement.hidden = document.visibilityState !== "visible";
    } catch {
      returnToManager();
    }
  }
  function resume() {
    if (document.visibilityState === "visible") void check();
    else document.documentElement.hidden = true;
  }
  const timer = window.setInterval(check, 15000);
  const onPage = (event: PageTransitionEvent) => {
    if (event.persisted) location.reload();
  };
  window.addEventListener("pageshow", onPage);
  document.addEventListener("visibilitychange", resume);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("pageshow", onPage);
    document.removeEventListener("visibilitychange", resume);
  };
}
