"use client";

import { useEffect, useState } from "react";

type Status = "idle" | "unsupported" | "denied" | "subscribed" | "subscribing" | "error";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; ++i) out[i] = raw.charCodeAt(i);
  return out;
}

export default function NotifyButton() {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [notifyHour, setNotifyHour] = useState(7);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setStatus("unsupported");
      return;
    }
    if (Notification.permission === "denied") {
      setStatus("denied");
      return;
    }
    // Check existing subscription
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (sub) setStatus("subscribed");
      })
      .catch(() => {});
  }, []);

  async function subscribe() {
    setError(null);
    setStatus("subscribing");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus(permission === "denied" ? "denied" : "idle");
        return;
      }

      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!vapidKey) throw new Error("Missing NEXT_PUBLIC_VAPID_PUBLIC_KEY");

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });

      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub, hour: notifyHour, timezone: tz }),
      });
      if (!res.ok) throw new Error(await res.text());
      setStatus("subscribed");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStatus("error");
    }
  }

  async function unsubscribe() {
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/unsubscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setStatus("idle");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStatus("error");
    }
  }

  if (status === "unsupported") {
    return (
      <div className="notify-panel">
        <div className="copy">
          <strong>push notifications</strong> aren't supported by this browser. Try Chrome on
          Android or Safari 16.4+ on iOS (add to Home Screen first).
        </div>
      </div>
    );
  }

  if (status === "subscribed") {
    return (
      <div className="notify-panel">
        <div className="copy">
          <strong>notifications on.</strong>
          <span className="notify-status"> ● scheduled for {String(notifyHour).padStart(2, "0")}:00 your local time.</span>
        </div>
        <button onClick={unsubscribe}>[ turn off ]</button>
      </div>
    );
  }

  return (
    <div className="notify-panel">
      <div className="copy">
        <strong>get the digest on your phone.</strong> One push notification per day at{" "}
        <select
          value={notifyHour}
          onChange={(e) => setNotifyHour(parseInt(e.target.value, 10))}
          style={{
            fontFamily: "inherit",
            fontSize: "inherit",
            background: "transparent",
            border: "1px solid var(--rule)",
            color: "var(--fg)",
            padding: "1px 4px",
          }}
        >
          {Array.from({ length: 24 }, (_, i) => (
            <option key={i} value={i}>
              {String(i).padStart(2, "0")}:00
            </option>
          ))}
        </select>{" "}
        local. No email, no signup.
        {status === "denied" && (
          <div style={{ color: "var(--accent)", marginTop: 6 }}>
            Permission was blocked. Enable notifications in your browser settings, then reload.
          </div>
        )}
        {error && <div style={{ color: "var(--accent)", marginTop: 6 }}>{error}</div>}
      </div>
      <button onClick={subscribe} disabled={status === "subscribing" || status === "denied"}>
        {status === "subscribing" ? "[ ... ]" : "[ enable ]"}
      </button>
    </div>
  );
}
