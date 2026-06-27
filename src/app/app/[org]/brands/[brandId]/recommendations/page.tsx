"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { Loader2, Sparkles, CheckCircle, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

interface Recommendation {
  id: string;
  title: string;
  description: string | null;
  recommendationType: string;
  priority: string;
  expectedImpact: string | null;
  status: string;
  evidenceJson: string[] | null;
  affectedPromptsJson: string[] | null;
}

const PRIORITY_BADGE: Record<string, string> = {
  critical: "destructive",
  high: "warning",
  medium: "info",
  low: "muted",
};

const TYPE_LABELS: Record<string, string> = {
  comparison_page: "Create comparison page",
  product_page_improvement: "Improve product page",
  pricing_clarity: "Add pricing clarity",
  integration_page: "Add integration page",
  use_case_page: "Use-case landing page",
  localized_content: "Localized content",
  faq_schema: "Add FAQ / schema markup",
  review_presence: "Improve review presence",
  best_x_for_y_content: "Publish 'best X for Y' content",
  incorrect_info_fix: "Fix incorrect information",
  docs_update: "Update docs",
  structured_data: "Add structured data",
  citation_opportunity: "Secure citation",
};

export default function RecommendationsPage() {
  const params = useParams();
  const org = params.org as string;
  const brandId = params.brandId as string;

  const [recommendations, setRecommendations] = React.useState<Recommendation[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [generating, setGenerating] = React.useState(false);

  async function fetchRecommendations() {
    const res = await fetch(`/api/organizations/${org}/brands/${brandId}/recommendations`);
    const json = await res.json();
    setRecommendations(json.data ?? []);
    setLoading(false);
  }

  React.useEffect(() => { fetchRecommendations(); }, [brandId]);

  async function generate() {
    setGenerating(true);
    try {
      await fetch(`/api/organizations/${org}/brands/${brandId}/recommendations/generate`, { method: "POST" });
      await fetchRecommendations();
    } finally {
      setGenerating(false);
    }
  }

  async function updateStatus(id: string, status: string) {
    await fetch(`/api/organizations/${org}/brands/${brandId}/recommendations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    fetchRecommendations();
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#6E7775] py-8">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Loading recommendations…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[#1E2426]">Recommendations</h1>
          <p className="text-xs text-[#6E7775] mt-0.5">
            {recommendations.length} action{recommendations.length !== 1 ? "s" : ""} to improve AI visibility
          </p>
        </div>
        <Button size="sm" onClick={generate} disabled={generating}>
          {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
          Generate recommendations
        </Button>
      </div>

      {recommendations.length === 0 ? (
        <div className="border border-dashed border-[#D8D3CD] rounded p-12 text-center flex flex-col items-center gap-4">
          <Sparkles className="h-8 w-8 text-[#D8D3CD]" />
          <div>
            <p className="text-sm font-medium text-[#1E2426]">No recommendations yet</p>
            <p className="text-xs text-[#6E7775] mt-1">Run prompts first, then generate AI-powered recommendations.</p>
          </div>
          <Button size="sm" onClick={generate} disabled={generating}>
            Generate now
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {recommendations.map((rec) => (
            <Card key={rec.id} className={rec.status === "done" ? "opacity-60" : ""}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex flex-col gap-2 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant={PRIORITY_BADGE[rec.priority] as any} className="text-[10px]">
                        {rec.priority}
                      </Badge>
                      <Badge variant="outline" className="text-[10px]">
                        {TYPE_LABELS[rec.recommendationType] ?? rec.recommendationType}
                      </Badge>
                      {rec.status === "done" && (
                        <Badge variant="success" className="text-[10px]">
                          <CheckCircle className="h-2.5 w-2.5 mr-0.5" />
                          Done
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-[#1E2426]">{rec.title}</p>
                    {rec.description && (
                      <p className="text-xs text-[#6E7775] leading-relaxed">{rec.description}</p>
                    )}
                    {rec.expectedImpact && (
                      <p className="text-xs text-[#0B6E88] bg-[#E8F8F9] px-2 py-1 rounded inline-block">
                        Expected impact: {rec.expectedImpact}
                      </p>
                    )}
                    {rec.evidenceJson && rec.evidenceJson.length > 0 && (
                      <ul className="text-xs text-[#6E7775] list-disc list-inside space-y-0.5">
                        {rec.evidenceJson.map((e, i) => <li key={i}>{e}</li>)}
                      </ul>
                    )}
                  </div>
                  <div className="flex flex-col gap-1.5 shrink-0">
                    {rec.status !== "done" && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => updateStatus(rec.id, "done")}
                      >
                        <CheckCircle className="h-3.5 w-3.5" />
                        Mark done
                      </Button>
                    )}
                    {rec.status === "done" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => updateStatus(rec.id, "pending")}
                      >
                        Reopen
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
