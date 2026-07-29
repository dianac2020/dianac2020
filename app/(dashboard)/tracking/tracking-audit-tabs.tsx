"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TrackingAuditTable, type TrackingAuditItem } from "@/app/(dashboard)/tracking/tracking-audit-table";

type TrackingTabKey = "mine" | "team";

export function TrackingAuditTabs({
  myItems,
  teamItems,
}: {
  myItems: TrackingAuditItem[];
  teamItems: TrackingAuditItem[];
}) {
  const [activeTab, setActiveTab] = useState<TrackingTabKey>("mine");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant={activeTab === "mine" ? "default" : "outline"}
          onClick={() => setActiveTab("mine")}
          className="gap-2"
        >
          Mis Radicaciones
          <span className="text-xs opacity-80">({myItems.length})</span>
        </Button>
        <Button
          type="button"
          variant={activeTab === "team" ? "default" : "outline"}
          onClick={() => setActiveTab("team")}
          className="gap-2"
        >
          Equipo
          <span className="text-xs opacity-80">({teamItems.length})</span>
        </Button>
      </div>

      <div className={activeTab === "mine" ? "block" : "hidden"}>
        <TrackingAuditTable items={myItems} />
      </div>
      <div className={activeTab === "team" ? "block" : "hidden"}>
        <TrackingAuditTable items={teamItems} />
      </div>
    </div>
  );
}

