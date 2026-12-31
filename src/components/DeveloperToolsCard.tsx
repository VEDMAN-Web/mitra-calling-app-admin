"use client";

import { setShowMediaManager, useShowMediaManager } from "@/lib/devTools";

export default function DeveloperToolsCard() {
  const showMediaManager = useShowMediaManager();

  return (
    <section className="card">
      <div className="card-h" style={{ marginBottom: 4 }}>
        <div>
          <h2 className="h2">For developer</h2>
          <p className="desc">Show or hide developer tools in the admin sidebar menu.</p>
        </div>
        <span className={`pill ${showMediaManager ? "ok" : "nt"}`}>
          <span className="dot" />
          {showMediaManager ? "Visible" : "Hidden"}
        </span>
      </div>

      <div className="setrow">
        <div>
          <div style={{ fontWeight: 600 }}>Media manager</div>
          <p className="desc">
            Shows <strong>For developer → Media manager</strong> at the bottom of the sidebar. Turn this off to hide it from the menu.
          </p>
        </div>
        <div className="row" style={{ justifyContent: "flex-end", gap: 10 }}>
          <span className="sm mut">{showMediaManager ? "ON" : "OFF"}</span>
          <button
            type="button"
            role="switch"
            aria-checked={showMediaManager}
            aria-label="Toggle Media manager in sidebar"
            className={`sw ${showMediaManager ? "on" : ""}`}
            onClick={() => setShowMediaManager(!showMediaManager)}
          />
        </div>
      </div>
    </section>
  );
}
