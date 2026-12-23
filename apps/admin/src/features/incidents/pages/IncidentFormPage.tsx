import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Save } from "lucide-react";
import { MarkdownEditor } from "@/components/MarkdownEditor";
import { PageHeader } from "@/components/PageHeader";
import PageContainer from "@/components/PageContainer";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { DateTimePicker } from "@/components/DateTimePicker";
import ServicePicker from "@/components/ServicePicker";
import { useServicesBySlug } from "@/hooks/useServices";
import { incidentsApi } from "@/lib/actions/incidents";
import { QUERY_KEYS } from "@/constants/api";
import { ROUTES } from "@/constants/routes";
import { toDateTimeLocalValue } from "@/utils/date";
import { IMPACT_OPTIONS } from "@/constants/serviceStatus";
import IncidentField from "../components/IncidentField";

function IncidentFormPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [title, setTitle] = useState("");
  const [startDateTime, setStartDateTime] = useState(toDateTimeLocalValue(new Date()));
  const [status] = useState("INVESTIGATING");
  const [initialComment, setInitialComment] = useState("");
  const [acknowledge, setAcknowledge] = useState(false);
  const [selectedServices, setSelectedServices] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  const selectedServiceSlugs = Object.keys(selectedServices);
  const { data: selectedServicesData = [] } = useServicesBySlug(selectedServiceSlugs);
  const serviceByName = new Map(selectedServicesData.map((service) => [service.slug, service]));

  const createMutation = useMutation({
    mutationFn: async () => {
      const incident = await incidentsApi.create({
        title,
        status,
        startDateTime: Math.floor(new Date(startDateTime).getTime() / 1000),
      });
      for (const [slug] of Object.entries(selectedServices)) {
        try { await incidentsApi.addService(incident.id, slug, ""); } catch { /* best effort */ }
      }
      if (initialComment.trim()) {
        await incidentsApi.addTimelineComment(incident.id, initialComment, status);
      }
      if (acknowledge) {
        await incidentsApi.acknowledge(incident.id);
      }
      return incident;
    },
    onSuccess: (incident) => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.INCIDENTS });
      navigate(ROUTES.INCIDENTS.DETAIL(incident.id));
    },
    onError: () => setError("Failed to create incident."),
  });

  return (
    <PageContainer>
      <PageHeader
        breadcrumbs={[
          { label: "Incidents", onClick: () => navigate(ROUTES.INCIDENTS.LIST) },
          { label: "New Incident" },
        ]}
      />

      <div className="max-w-2xl">
        <div className="rounded-2xl border border-border bg-card overflow-hidden">
          <div className="px-6 pt-6 pb-5 border-b border-border">
            <h1 className="text-xl font-bold text-foreground">Create New Incident</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Create a new incident to track</p>
          </div>

          <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }}>
            <div className="px-6 py-5 flex flex-col gap-5">
              {error && (
                <div className="flex items-center gap-2 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                  <AlertCircle size={15} /> {error}
                </div>
              )}

              <IncidentField label={<>Title <span className="text-destructive">*</span></>}>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} required
                  placeholder="Brief description of the incident" />
              </IncidentField>

              <IncidentField
                label={<>Start Date/Time <span className="text-destructive">*</span></>}
                hint="Enter time in your local timezone. It will be stored as UTC."
              >
                <DateTimePicker value={startDateTime} onChange={setStartDateTime} />
              </IncidentField>

              {/* Acknowledge */}
              <div className="rounded-xl border border-border p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-foreground">Mark as Acknowledged</p>
                  <p className="text-xs text-muted-foreground mt-0.5">The incident is already known and being handled</p>
                </div>
                <Switch checked={acknowledge} onCheckedChange={setAcknowledge} />
              </div>

              {/* Affected Services */}
              <IncidentField label="Affected Services">
                <ServicePicker
                  value={selectedServiceSlugs}
                  onChange={(slugs) =>
                    setSelectedServices((prev) => {
                      const next: Record<string, string> = {};
                      for (const slug of slugs) next[slug] = prev[slug] ?? "DOWN";
                      return next;
                    })
                  }
                  placeholder="Select services…"
                />
                {selectedServiceSlugs.length > 0 && (
                  <div className="mt-3 rounded-xl border border-border divide-y divide-border">
                    {selectedServiceSlugs.map((slug) => (
                      <div key={slug} className="flex items-center gap-3 px-4 py-2.5">
                        <span className="flex-1 text-sm text-foreground">
                          {serviceByName.get(slug)?.name ?? slug}
                        </span>
                        <Select
                          value={selectedServices[slug]}
                          onValueChange={(v) => v && setSelectedServices((prev) => ({ ...prev, [slug]: v }))}
                        >
                          <SelectTrigger className="w-32 h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {IMPACT_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                    ))}
                  </div>
                )}
              </IncidentField>

              <IncidentField
                label={<>Initial Update <span className="text-xs font-normal text-muted-foreground">(Optional)</span></>}
                hint="This will be added as the first update for this incident."
              >
                <MarkdownEditor value={initialComment} onChange={setInitialComment} placeholder="Describe what's happening..." />
              </IncidentField>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-border flex justify-end">
              <Button type="submit" disabled={createMutation.isPending || !title.trim()}>
                <Save size={15} />
                {createMutation.isPending ? "Creating…" : "Create Incident"}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </PageContainer>
  );
}

export default IncidentFormPage;
