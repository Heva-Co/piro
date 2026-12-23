import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, Loader2, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { servicesApi } from "@/lib/actions/services";
import { useServicesBySlug } from "@/hooks/useServices";
import { QUERY_KEYS } from "@/constants/api";

const DEBOUNCE_MS = 300;
const RESULTS_PAGE_SIZE = 20;

interface ServicePickerProps {
  /** Selected service slugs. */
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Search-as-you-type multi-select for services. Queries the services endpoint
 * server-side on each debounced keystroke instead of loading every service,
 * so it stays correct once an instance has more than a single page of services.
 */
function ServicePicker(props: ServicePickerProps) {
  const { value, onChange, placeholder = "Select services…", disabled = false, className } = props;

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  function openPicker() {
    setOpen(true);
    setSearch("");
    setDebouncedSearch("");
  }

  const { data: page, isFetching } = useQuery({
    queryKey: [...QUERY_KEYS.SERVICES, "picker", debouncedSearch],
    queryFn: () =>
      servicesApi.list({
        page: 1,
        pageSize: RESULTS_PAGE_SIZE,
        search: debouncedSearch.trim() || undefined,
      }),
    enabled: open,
    placeholderData: (previous) => previous,
  });

  // Names for the currently selected slugs, which may not be present in the
  // current search results (e.g. after the search box is cleared).
  const { data: selectedServices = [] } = useServicesBySlug(value);
  const selectedByName = new Map(selectedServices.map((service) => [service.slug, service]));

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => searchRef.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
        setSearch("");
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        setSearch("");
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function toggle(slug: string) {
    onChange(value.includes(slug) ? value.filter((v) => v !== slug) : [...value, slug]);
  }

  function remove(slug: string) {
    onChange(value.filter((v) => v !== slug));
  }

  const options = page?.items ?? [];

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      {/* Trigger */}
      <button
        type="button"
        onClick={() => {
          if (disabled) return;
          if (open) {
            setOpen(false);
            setSearch("");
          } else {
            openPicker();
          }
        }}
        disabled={disabled}
        className={cn(
          "flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors",
          "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:border-ring",
          "disabled:cursor-not-allowed disabled:opacity-50",
          open && "border-ring ring-3 ring-ring/50"
        )}
      >
        {value.length === 0 ? (
          <span className="text-muted-foreground flex-1 text-left">{placeholder}</span>
        ) : (
          <div className="flex flex-wrap gap-1 flex-1">
            {value.map((slug) => (
              <span
                key={slug}
                className="inline-flex items-center gap-1 rounded-md bg-secondary border border-border px-2 py-0.5 text-xs font-medium"
              >
                {selectedByName.get(slug)?.name ?? slug}
                {!disabled && (
                  <span
                    role="button"
                    aria-label={`Remove ${selectedByName.get(slug)?.name ?? slug}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      remove(slug);
                    }}
                    className="text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  >
                    <X size={11} />
                  </span>
                )}
              </span>
            ))}
          </div>
        )}
        <ChevronDown
          size={15}
          className={cn(
            "shrink-0 text-muted-foreground transition-transform duration-150 ml-auto",
            open && "rotate-180"
          )}
        />
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-lg border bg-popover shadow-md ring-1 ring-foreground/10 overflow-hidden">
          <div className="flex items-center gap-2 border-b px-3 py-2">
            <Search size={13} className="shrink-0 text-muted-foreground" />
            <input
              ref={searchRef}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search services…"
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            {isFetching && (
              <Loader2 size={13} className="shrink-0 animate-spin text-muted-foreground" />
            )}
          </div>

          <ul className="max-h-60 overflow-y-auto p-1">
            {options.length === 0 && !isFetching && (
              <li className="px-3 py-2 text-sm text-muted-foreground">No services found.</li>
            )}
            {options.map((service) => {
              const checked = value.includes(service.slug);
              return (
                <li key={service.slug}>
                  <button
                    type="button"
                    onClick={() => toggle(service.slug)}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-md px-3 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground transition-colors",
                      checked && "bg-accent/50"
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-4 shrink-0 items-center justify-center rounded border transition-colors",
                        checked
                          ? "bg-foreground border-foreground text-background"
                          : "border-input bg-transparent"
                      )}
                    >
                      {checked && <Check size={11} strokeWidth={3} />}
                    </span>
                    <span className="flex-1 truncate text-left">{service.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{service.slug}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

export default ServicePicker;
