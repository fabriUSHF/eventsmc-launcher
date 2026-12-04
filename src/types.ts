export const CATEGORIES = [
  { id: "survival", label: "Survival" },
  { id: "competitivo", label: "Competitivo" },
  { id: "tematico", label: "Temáticos" },
  { id: "comunidad", label: "Comunidad" },
  { id: "creadores", label: "Creadores" },
] as const;

export type EventCategory = (typeof CATEGORIES)[number]["id"];
export type EventStatus = "draft" | "published";

export interface StudioEvent {
  id: string;
  title: string;
  description: string;
  date: string;
  category: EventCategory;
  launcherCode: string;
  imagePath: string;
  status: EventStatus;
}

export interface EventInput extends Omit<StudioEvent, "id"> {
  id?: string;
}
