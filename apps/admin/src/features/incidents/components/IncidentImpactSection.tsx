import { AlertCircle, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import ServicePicker from "@/components/ServicePicker";
import { useServicesBySlug } from "@/hooks/useServices";
import { IMPACT_OPTIONS } from "@/constants/serviceStatus";
import type { IncidentService } from "@/lib/actions/incidents";

export interface ServiceImpact {
  slug: string;
  impact: string;
}

interface Props {
  incidentServices: IncidentService[];
  serviceImpacts: ServiceImpact[];
  isResolved: boolean;
  impactError: string;
  hasImpactChanged: boolean;
  isSaving: boolean;
  onChangeServices: (slugs: string[]) => void;
  onSetImpact: (slug: string, impact: string) => void;
  onSave: () => void;
}

function IncidentImpactSection(props: Props) {
  const {
    incidentServices, serviceImpacts, isResolved,
    impactError, hasImpactChanged, isSaving, onChangeServices, onSetImpact, onSave,
  } = props;

  const slugs = serviceImpacts.map((s) => s.slug);
  const { data: services = [] } = useServicesBySlug(slugs);
  const serviceByName = new Map(services.map((s) => [s.slug, s]));
  const triggeringBySlug = new Map(
    incidentServices
      .filter((s) => s.triggeringCheckSlug)
      .map((s) => [s.serviceSlug, s.triggeringCheckSlug as string])
  );

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="px-5 py-4">
        <ServicePicker
          value={slugs}
          onChange={onChangeServices}
          disabled={isResolved}
          placeholder="Add services…"
        />
      </div>

      <div className="divide-y divide-border">
        {serviceImpacts.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted-foreground">No services affected.</p>
        ) : (
          serviceImpacts.map((svc) => {
            const triggeringCheckSlug = triggeringBySlug.get(svc.slug);
            return (
              <div key={svc.slug} className="flex items-center gap-4 px-5 py-3">
                <label className="flex-1 text-sm font-medium select-none">
                  {serviceByName.get(svc.slug)?.name ?? svc.slug}
                  <span className="ml-2 text-xs text-muted-foreground font-normal">{svc.slug}</span>
                  {triggeringCheckSlug && (
                    <span className="ml-2 text-xs text-muted-foreground font-normal">
                      · triggered by <span className="font-mono">{triggeringCheckSlug}</span>
                    </span>
                  )}
                </label>
                <Select
                  value={svc.impact}
                  onValueChange={(v) => v && onSetImpact(svc.slug, v)}
                  disabled={isResolved}
                >
                  <SelectTrigger className="w-40 h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {IMPACT_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            );
          })
        )}
      </div>

      {!isResolved && (
        <div className="flex items-center justify-between gap-4 px-5 py-3 border-t border-border bg-muted/30">
          <div>
            {impactError && (
              <p className="text-xs text-destructive flex items-center gap-1">
                <AlertCircle size={12} /> {impactError}
              </p>
            )}
          </div>
          <Button onClick={onSave} disabled={!hasImpactChanged || isSaving}>
            <Save size={14} />
            {isSaving ? "Saving…" : "Save Impact"}
          </Button>
        </div>
      )}
    </div>
  );
}

export default IncidentImpactSection;
