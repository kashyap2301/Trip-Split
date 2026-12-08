"use client";

import {
  Bike,
  Bus,
  Car,
  ChevronDown,
  ChevronUp,
  Clock3,
  FileText,
  Footprints,
  MapPin,
  Plane,
  Plus,
  Train,
  X
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { Button, Card, Chip, EmptyState, Input, Skeleton } from "@/components";
import { getSupabase } from "@/lib/supabase";

type Stop = {
  id: string;
  position: number;
  name: string;
  arrival: string | null;
  departure: string | null;
  notes: string | null;
  mode_to_next: Mode;
  version: number;
};

type Mode = "car" | "bus" | "train" | "flight" | "bike" | "walk";
type ModeOption = { value: Mode; label: string; icon: LucideIcon };
type Props = {
  tripId: string;
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  tripStatus: "active" | "closed";
};

type Draft = {
  name: string;
  arrivalDate: string;
  arrivalTime: string;
  departureDate: string;
  departureTime: string;
  notes: string;
};

const modeOptions: ModeOption[] = [
  { value: "car", label: "Car / Cab", icon: Car },
  { value: "bus", label: "Bus", icon: Bus },
  { value: "train", label: "Train", icon: Train },
  { value: "flight", label: "Flight", icon: Plane },
  { value: "bike", label: "Bike / Two-wheeler", icon: Bike },
  { value: "walk", label: "Walking", icon: Footprints }
];

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "We couldn't update the route.";
}

function localDate(value: Date): string {
  return value.getFullYear() + "-" + String(value.getMonth() + 1).padStart(2, "0") + "-" + String(value.getDate()).padStart(2, "0");
}

function localTime(value: Date): string {
  return String(value.getHours()).padStart(2, "0") + ":" + String(value.getMinutes()).padStart(2, "0");
}

function dateTimeParts(value: string | null): { date: string; time: string } {
  if (!value) return { date: "", time: "" };
  const parsed = new Date(value);
  return { date: localDate(parsed), time: localTime(parsed) };
}

function toIso(date: string, time: string): string | null {
  return date && time ? new Date(date + "T" + time).toISOString() : null;
}

function isOutsideTrip(date: string, startDate: string, endDate: string): boolean {
  return Boolean(date) && (date < startDate || date > endDate);
}

function dateTimeLabel(value: string | null): string {
  if (!value) return "Not set";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function durationLabel(arrival: string | null, departure: string | null): string {
  if (!arrival || !departure) return "";
  const minutes = Math.max(0, Math.round((new Date(departure).getTime() - new Date(arrival).getTime()) / 60000));
  return Math.floor(minutes / 60) + "h " + (minutes % 60) + "m";
}

function emptyDraft(): Draft {
  const now = new Date();
  return {
    name: "",
    arrivalDate: localDate(now),
    arrivalTime: localTime(now),
    departureDate: localDate(now),
    departureTime: localTime(now),
    notes: ""
  };
}

function draftFromStop(stop: Stop): Draft {
  const arrival = dateTimeParts(stop.arrival);
  const departure = dateTimeParts(stop.departure);
  return {
    name: stop.name,
    arrivalDate: arrival.date,
    arrivalTime: arrival.time,
    departureDate: departure.date,
    departureTime: departure.time,
    notes: stop.notes || ""
  };
}

function modeOption(value: Mode): ModeOption {
  return modeOptions.find((option) => option.value === value) || modeOptions[0];
}

export function RouteTab({ tripId, origin, destination, startDate, endDate, tripStatus }: Props) {
  const [stops, setStops] = useState<Stop[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [sheet, setSheet] = useState<"add" | "edit" | null>(null);
  const [editingStop, setEditingStop] = useState<Stop | null>(null);
  const [afterPosition, setAfterPosition] = useState(-1);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [modeStop, setModeStop] = useState<Stop | null>(null);
  const [modeDestination, setModeDestination] = useState("");
  const [selectedMode, setSelectedMode] = useState<Mode>("car");
  const [saving, setSaving] = useState(false);
  const dateWarning =
    isOutsideTrip(draft.arrivalDate, startDate, endDate) ||
    isOutsideTrip(draft.departureDate, startDate, endDate);

  useEffect(() => {
    let mounted = true;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const supabase = getSupabase();
        const result = await supabase
          .from("stops")
          .select("id, position, name, arrival, departure, notes, mode_to_next, version")
          .eq("trip_id", tripId)
          .order("position", { ascending: true });
        if (result.error) throw result.error;
        if (mounted) {
          setStops((result.data || []) as unknown as Stop[]);
          setLoading(false);
        }
      } catch (loadError) {
        if (mounted) {
          setError(errorMessage(loadError));
          setLoading(false);
        }
      }
    }

    void load();

    const refresh = () => {
      if (document.visibilityState === "visible") setRefreshKey((value) => value + 1);
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);

    return () => {
      mounted = false;
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [tripId, refreshKey]);

  function openAdd(position: number) {
    setSheet("add");
    setEditingStop(null);
    setAfterPosition(position);
    setDraft(emptyDraft());
    setNotice("");
  }

  function openEdit(stop: Stop) {
    setSheet("edit");
    setEditingStop(stop);
    setDraft(draftFromStop(stop));
    setNotice("");
  }

  function openMode(stop: Stop, next: Stop) {
    setModeStop(stop);
    setModeDestination(next.name);
    setSelectedMode(stop.mode_to_next);
    setNotice("");
  }

  function updateDraft(field: keyof Draft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  async function saveStop(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const arrival = toIso(draft.arrivalDate, draft.arrivalTime);
    const departure = toIso(draft.departureDate, draft.departureTime);

    if (!draft.name.trim()) {
      setNotice("Stop name is required.");
      return;
    }
    if (arrival && departure && new Date(departure).getTime() < new Date(arrival).getTime()) {
      setNotice("Departure cannot be before arrival.");
      return;
    }

    setSaving(true);
    setNotice("");
    const supabase = getSupabase();
    const result = editingStop
      ? await supabase.rpc("update_stop", {
          p_stop: editingStop.id,
          p_expected_version: editingStop.version,
          p_name: draft.name.trim(),
          p_arrival: arrival,
          p_departure: departure,
          p_notes: draft.notes.trim() || null,
          p_mode: editingStop.mode_to_next
        })
      : await supabase.rpc("add_stop", {
          p_trip: tripId,
          p_after_position: afterPosition,
          p_name: draft.name.trim(),
          p_arrival: arrival,
          p_departure: departure,
          p_notes: draft.notes.trim() || null,
          p_mode: "car"
        });
    setSaving(false);

    if (result.error) {
      if (editingStop && result.error.message.toLowerCase().includes("conflict")) {
        setNotice("Updated by someone else, refreshed");
        setSheet(null);
        setRefreshKey((value) => value + 1);
      } else {
        setNotice(result.error.message);
      }
      return;
    }

    setSheet(null);
    setEditingStop(null);
    setRefreshKey((value) => value + 1);
  }

  async function deleteStop() {
    if (!editingStop || !window.confirm("Delete this stop?")) return;
    setSaving(true);
    const supabase = getSupabase();
    const result = await supabase.rpc("delete_stop", { p_stop: editingStop.id });
    setSaving(false);
    if (result.error) {
      setNotice(result.error.message);
      return;
    }
    setSheet(null);
    setEditingStop(null);
    setRefreshKey((value) => value + 1);
  }

  async function moveStop(stop: Stop, newPosition: number) {
    setNotice("");
    const supabase = getSupabase();
    const result = await supabase.rpc("move_stop", {
      p_stop: stop.id,
      p_new_position: newPosition
    });
    if (result.error) {
      setNotice(result.error.message);
      return;
    }
    setRefreshKey((value) => value + 1);
  }

  async function saveMode() {
    if (!modeStop) return;
    setSaving(true);
    const supabase = getSupabase();
    const result = await supabase.rpc("update_stop_mode", {
      p_stop: modeStop.id,
      p_expected_version: modeStop.version,
      p_mode: selectedMode
    });
    setSaving(false);
    if (result.error) {
      if (result.error.message.toLowerCase().includes("conflict")) {
        setNotice("Updated by someone else, refreshed");
        setModeStop(null);
        setRefreshKey((value) => value + 1);
      } else {
        setNotice(result.error.message);
      }
      return;
    }
    setModeStop(null);
    setRefreshKey((value) => value + 1);
  }

  async function startRoute() {
    setSaving(true);
    setNotice("");
    const supabase = getSupabase();
    const originTime = new Date(startDate + "T12:00").toISOString();
    const destinationTime = new Date(endDate + "T12:00").toISOString();
    const first = await supabase.rpc("add_stop", {
      p_trip: tripId,
      p_after_position: -1,
      p_name: origin,
      p_arrival: originTime,
      p_departure: originTime,
      p_notes: null,
      p_mode: "car"
    });
    if (!first.error) {
      const second = await supabase.rpc("add_stop", {
        p_trip: tripId,
        p_after_position: 0,
        p_name: destination,
        p_arrival: destinationTime,
        p_departure: destinationTime,
        p_notes: null,
        p_mode: "car"
      });
      if (second.error) {
        setNotice(second.error.message);
        setSaving(false);
        return;
      }
    } else {
      setNotice(first.error.message);
      setSaving(false);
      return;
    }
    setSaving(false);
    setRefreshKey((value) => value + 1);
  }

  if (loading) {
    return (
      <div className="mt-7 space-y-3">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <Card className="mt-7 text-center">
        <h2 className="font-semibold">Couldn't load route</h2>
        <p className="mt-2 break-words text-sm text-ink/65">{error}</p>
        <Button className="mt-5 w-full" onClick={() => setRefreshKey((value) => value + 1)}>
          Try again
        </Button>
      </Card>
    );
  }

  return (
    <section className="mt-7 pb-20">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Itinerary</h2>
          <p className="mt-1 text-sm text-ink/60">{stops.length} stops</p>
        </div>
      </div>

      {!stops.length ? (
        <EmptyState
          title="No route yet"
          description={origin + " to " + destination}
          action={
            tripStatus === "active" ? (
              <Button loading={saving} onClick={() => void startRoute()}>
                Start route from {origin} to {destination}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="relative mt-5 space-y-3">
          {stops.map((stop, index) => {
            const option = modeOption(stop.mode_to_next);
            const ModeIcon = option.icon;
            const next = stops[index + 1];
            return (
              <div key={stop.id} className="relative">
                {index < stops.length - 1 ? (
                  <div className="absolute left-5 top-12 h-[calc(100%-2rem)] w-px bg-teal/25" />
                ) : null}
                <button type="button" onClick={() => { if (tripStatus === "active") openEdit(stop); }} className="relative w-full text-left">
                  <Card className="relative ml-1 border border-ink/10 pl-14 pr-3">
                    <span className="absolute left-3 top-5 flex h-7 w-7 items-center justify-center rounded-full bg-sage/20 text-teal">
                      <MapPin size={16} />
                    </span>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold">{stop.name}</h3>
                        <p className="mt-2 text-xs text-ink/60">
                          Arrival {dateTimeLabel(stop.arrival)}
                        </p>
                        <p className="text-xs text-ink/60">
                          Departure {dateTimeLabel(stop.departure)}
                        </p>
                        {stop.notes ? (
                          <p className="mt-2 flex items-start gap-1 text-sm text-ink/70">
                            <FileText size={14} className="mt-0.5 shrink-0" />
                            {stop.notes}
                          </p>
                        ) : null}
                      </div>
                      {tripStatus === "active" ? (
                        <div className="flex flex-col gap-1">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={(event) => {
                              event.stopPropagation();
                              void moveStop(stop, stop.position - 1);
                            }}
                            className="rounded p-1 text-teal disabled:opacity-25"
                            aria-label="Move stop up"
                          >
                            <ChevronUp size={17} />
                          </button>
                          <button
                            type="button"
                            disabled={index === stops.length - 1}
                            onClick={(event) => {
                              event.stopPropagation();
                              void moveStop(stop, stop.position + 1);
                            }}
                            className="rounded p-1 text-teal disabled:opacity-25"
                            aria-label="Move stop down"
                          >
                            <ChevronDown size={17} />
                          </button>
                        </div>
                      ) : null}
                    </div>
                    {durationLabel(stop.arrival, stop.departure) ? (
                      <Chip className="mt-3 bg-cream text-ink/70">
                        <Clock3 size={13} className="mr-1" />
                        {durationLabel(stop.arrival, stop.departure)}
                      </Chip>
                    ) : null}
                  </Card>
                </button>
                {next ? (
                  <div className="ml-7 flex items-center gap-2 py-2">
                    {tripStatus === "active" ? (
                      <button
                        type="button"
                        onClick={() => openMode(stop, next)}
                        className="flex items-center gap-1 rounded-full bg-cream px-3 py-2 text-xs font-semibold text-teal"
                      >
                        <ModeIcon size={14} />
                        {option.label}
                      </button>
                    ) : (
                      <span className="flex items-center gap-1 rounded-full bg-cream px-3 py-2 text-xs font-semibold text-teal">
                        <ModeIcon size={14} />
                        {option.label}
                      </span>
                    )}
                    {tripStatus === "active" ? (
                      <button
                        type="button"
                        onClick={() => openAdd(stop.position)}
                        className="ml-auto flex h-8 w-8 items-center justify-center rounded-full border border-teal text-teal"
                        aria-label={"Insert stop after " + stop.name}
                      >
                        <Plus size={16} />
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {tripStatus === "active" && stops.length ? (
        <button
          type="button"
          onClick={() => openAdd(stops[stops.length - 1].position)}
          className="fixed bottom-6 right-5 z-20 rounded-full bg-tan px-5 py-3 text-sm font-semibold text-ink shadow-lg"
        >
          + Add stop
        </button>
      ) : null}

      {notice ? (
        <div className="fixed bottom-5 left-5 right-5 z-40 rounded-xl bg-ink px-4 py-3 text-sm text-bg shadow-lg">
          {notice}
          <button type="button" onClick={() => setNotice("")} className="float-right" aria-label="Dismiss">
            <X size={16} />
          </button>
        </div>
      ) : null}

      {sheet ? (
        <div className="fixed inset-0 z-30 flex items-end bg-ink/30 md:items-center md:justify-center md:px-6">
          <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-bg px-6 pb-8 pt-5 md:max-w-[520px] md:rounded-3xl md:py-6">
            <div className="mx-auto mb-5 h-1 w-12 rounded-full bg-ink/20" />
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">{sheet === "edit" ? "Edit stop" : "Add stop"}</h2>
              <button type="button" onClick={() => setSheet(null)} aria-label="Close">
                <X size={21} />
              </button>
            </div>
            <form onSubmit={saveStop} className="mt-6 space-y-4">
              <Input
                label="Stop name"
                value={draft.name}
                onChange={(event) => updateDraft("name", event.target.value)}
                placeholder="Udaipur"
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Arrival date"
                  type="date"
                  value={draft.arrivalDate}
                  onChange={(event) => updateDraft("arrivalDate", event.target.value)}
                />
                <Input
                  label="Arrival time"
                  type="time"
                  value={draft.arrivalTime}
                  onChange={(event) => updateDraft("arrivalTime", event.target.value)}
                />
                <Input
                  label="Departure date"
                  type="date"
                  value={draft.departureDate}
                  onChange={(event) => updateDraft("departureDate", event.target.value)}
                />
                <Input
                  label="Departure time"
                  type="time"
                  value={draft.departureTime}
                  onChange={(event) => updateDraft("departureTime", event.target.value)}
                />
              </div>
              {durationLabel(toIso(draft.arrivalDate, draft.arrivalTime), toIso(draft.departureDate, draft.departureTime)) ? (
                <Chip className="bg-cream text-ink/70">
                  Duration of stay: {durationLabel(toIso(draft.arrivalDate, draft.arrivalTime), toIso(draft.departureDate, draft.departureTime))}
                </Chip>
              ) : null}
              {dateWarning ? (
                <p className="text-sm text-brick">
                  This stop is outside the trip dates ({startDate} to {endDate}).
                </p>
              ) : null}
              <label className="block">
                <span className="sr-only">Notes</span>
                <textarea
                  aria-label="Notes"
                  value={draft.notes}
                  onChange={(event) => updateDraft("notes", event.target.value)}
                  placeholder="Notes"
                  className="min-h-20 w-full resize-none border-b border-ink/25 bg-transparent py-3 text-base outline-none focus:border-teal"
                />
              </label>
              {sheet === "edit" ? (
                <button type="button" onClick={() => void deleteStop()} className="text-sm font-semibold text-brick">
                  Delete stop
                </button>
              ) : null}
              <div className="flex gap-3 pt-2">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setSheet(null)}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" loading={saving}>
                  Save
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {modeStop ? (
        <div className="fixed inset-0 z-30 flex items-end bg-ink/30">
          <div className="w-full rounded-t-3xl bg-bg px-6 pb-8 pt-5">
            <div className="mx-auto mb-5 h-1 w-12 rounded-full bg-ink/20" />
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold">Change travel mode</h2>
                <p className="mt-1 text-sm text-ink/60">{modeStop.name} → {modeDestination}</p>
              </div>
              <button type="button" onClick={() => setModeStop(null)} aria-label="Close">
                <X size={21} />
              </button>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3">
              {modeOptions.map((option) => {
                const Icon = option.icon;
                const selectedModeClass = selectedMode === option.value ? "border-teal bg-sage/15 text-teal" : "border-ink/15 text-ink/70";
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setSelectedMode(option.value)}
                    className={"flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border p-3 text-xs font-semibold " + selectedModeClass}
                  >
                    <Icon size={20} />
                    {option.label}
                  </button>
                );
              })}
            </div>
            <Button className="mt-6 w-full" loading={saving} onClick={() => void saveMode()}>
              Done
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
