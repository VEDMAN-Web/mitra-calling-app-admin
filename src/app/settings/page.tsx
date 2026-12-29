"use client";

import AdminShell from "@/components/AdminShell";
import AgoraUsage from "@/components/AgoraUsage";
import AppLinks from "@/components/AppLinks";
import ChangePassword from "@/components/ChangePassword";
import DeveloperToolsCard from "@/components/DeveloperToolsCard";
import ModerationSettings from "@/components/ModerationSettings";
import StorageUsage from "@/components/StorageUsage";
import UploadLimits from "@/components/UploadLimits";
import CallEmojis from "@/components/CallEmojis";
import QuickMessages from "@/components/QuickMessages";
import { settingsSample } from "@/lib/sample";

// The App links box is hidden for now, not removed. Set this to true to show it again.
const SHOW_APP_LINKS = false;

export default function SettingsPage() {
  const { connections } = settingsSample;

  return (
    <AdminShell>
      <div className="wrap">
        <header className="ph">
          <div className="ph-t">
            <h1>Settings</h1>
            <p className="desc">
              App connections, upload rules and app links. Each box below has its own Save button. Prices are on the
              Prices &amp; timings page.
            </p>
          </div>
        </header>

        <section className="card">
          <div className="card-h">
            <div>
              <h2 className="h2">App connections</h2>
              <p className="desc">Your developer sets these up once. You only need to check that each one says Working.</p>
            </div>
          </div>
          <div className="list">
            {connections.map((c) => (
              <div key={c.name} className="li">
                <span className="grow col">
                  <span style={{ fontWeight: 600 }}>{c.name}</span>
                  <span className="sm mut">{c.what}</span>
                </span>
                <span className={`pill ${c.tone}`}>
                  <span className="dot" />
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        </section>

        <ChangePassword />

        <UploadLimits />

        <CallEmojis />

        <QuickMessages />

        {SHOW_APP_LINKS && <AppLinks />}

        <ModerationSettings />

        <DeveloperToolsCard />

        <div className="g2">
          <StorageUsage />
          <AgoraUsage />
        </div>
      </div>
    </AdminShell>
  );
}
