"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { Loader2, Activity } from "lucide-react";

const SEV_COLOR: Record<string, string> = {
  high: "bg-[#F8D7DA] text-[#C0392B] border-[#F5C2C7]",
  medium: "bg-[#FFF3CD] text-[#856404] border-[#FFECB5]",
  low: "bg-[#F0FAF5] text-[#1A7F5A] border-[#A8D5BE]",
  info: "bg-[#F5F2EE] text-[#6E7775] border-[#D8D3CD]",
};

const TYPE_LABEL: Record<string, string> = {
  visibility_gain: "Visibility gain",
  visibility_loss: "Visibility loss",
  new_competitor_candidate: "New competitor",
  competitor_overtook: "Competitor overtook",
  new_source_appeared: "New source",
  source_disappeared: "Source lost",
};

interface VisEvent {
  id: string; eventType: string; severity: string; title: string;
  description: string | null; createdAt: string; sourceDomain: string | null;
}

export default function EventsPage() {
  const params = useParams();
  const org = params.org as string;
  const brandId = params.brandId as string;

  const [events, setEvents] = React.useState<VisEvent[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    fetch(`/api/organizations/${org}/brands/${brandId}/events`)
      .then((r) => r.json())
      .then((j) => { setEvents(j.data ?? []); setLoading(false); });
  }, [org, brandId]);

  if (loading) {
    return <div className="flex items-center gap-2 text-xs text-[#6E7775] py-8"><Loader2 className="h-3.5 w-3.5 animate-spin" />Loading…</div>;
  }

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <div>
        <h1 className="text-lg font-semibold text-[#1E2426]">Events</h1>
        <p className="text-xs text-[#6E7775] mt-0.5">Significant visibility changes detected across runs</p>
      </div>

      {events.length === 0 ? (
        <div className="border border-dashed border-[#D8D3CD] rounded p-12 text-center">
          <Activity className="h-5 w-5 text-[#D8D3CD] mx-auto mb-3" />
          <p className="text-sm font-medium text-[#1E2426]">No events yet</p>
          <p className="text-xs text-[#6E7775] mt-1">Events are recorded when significant visibility changes are detected between runs.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {events.map((e) => (
            <div key={e.id} className={`border rounded px-4 py-3 flex items-start gap-3 ${SEV_COLOR[e.severity] ?? SEV_COLOR.info}`}>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-[10px] font-medium opacity-70">{TYPE_LABEL[e.eventType] ?? e.eventType}</span>
                  {e.sourceDomain && <span className="text-[10px] opacity-60">· {e.sourceDomain}</span>}
                </div>
                <p className="text-xs font-semibold">{e.title}</p>
                {e.description && <p className="text-[10px] mt-0.5 opacity-80">{e.description}</p>}
              </div>
              <p className="text-[10px] opacity-60 shrink-0">{new Date(e.createdAt).toLocaleDateString()}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
