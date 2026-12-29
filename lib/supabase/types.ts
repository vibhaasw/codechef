export type EventCategory = "workshop" | "talk" | "hackathon" | "competition" | "other";
export type EventStatus = "draft" | "published" | "cancelled";
export type RegistrationStatus = "confirmed" | "waitlisted" | "cancelled";
export type NotificationKind = "updated" | "cancelled" | "promoted";

export type QuestionType = "short_text" | "long_text" | "single_choice" | "checkbox";

export interface EventQuestion {
  id: string;
  label: string;
  type: QuestionType;
  required: boolean;
  options?: string[];
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  reg_no: string | null;
  created_at: string;
}

export interface Chapter {
  id: string;
  name: string;
  slug: string;
  description: string;
  created_at: string;
}

export interface EventRecord {
  id: string;
  chapter_id: string;
  created_by: string;
  title: string;
  description: string;
  category: EventCategory;
  venue: string | null;
  starts_at: string | null;
  ends_at: string | null;
  registration_closes_at: string | null;
  capacity: number | null;
  questions: EventQuestion[];
  poster_url: string | null;
  status: EventStatus;
  created_at: string;
  updated_at: string;
}

export interface RegistrationRecord {
  id: string;
  event_id: string;
  user_id: string;
  status: RegistrationStatus;
  answers: Record<string, string>;
  ticket_code: string;
  queued_at: string;
  checked_in_at: string | null;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  event_id: string | null;
  kind: NotificationKind;
  message: string;
  read_at: string | null;
  created_at: string;
}
