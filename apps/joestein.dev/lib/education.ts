// Shared editorial vocabulary, independent of theme and receipt presentation.
export const educationStatuses = [
  { value: "earned", title: "Degree earned" },
  { value: "coursework", title: "Coursework" },
  { value: "in-progress", title: "In progress" },
] as const;
export const courseStatuses = [
  { value: "completed", title: "Completed" },
  { value: "in-progress", title: "In progress" },
  { value: "unspecified", title: "Not yet specified" },
] as const;
export function educationStatusLabel(value?: string | null) {
  return educationStatuses.find(status => status.value === value)?.title;
}
export function courseStatusLabel(value?: string | null) {
  return value === "unspecified" ? undefined : courseStatuses.find(status => status.value === value)?.title;
}
