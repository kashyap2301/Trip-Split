export type TripRecord = {
  id: string;
  name: string;
  origin: string;
  destination: string;
  start_date: string;
  end_date: string;
  status: "active" | "closed";
  join_code: string;
};

export type TripMemberProfile = {
  trip_id: string;
  user_id: string;
  profiles: { name: string | null } | null;
};

export function formatTripDates(startDate: string, endDate: string): string {
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  const startDay = new Intl.DateTimeFormat("en-IN", { day: "numeric" }).format(start);
  const endDay = new Intl.DateTimeFormat("en-IN", { day: "numeric" }).format(end);
  const month = new Intl.DateTimeFormat("en-IN", { month: "short" }).format(end);
  const year = new Intl.DateTimeFormat("en-IN", { year: "numeric" }).format(end);

  return `${startDay}–${endDay} ${month} ${year}`;
}
