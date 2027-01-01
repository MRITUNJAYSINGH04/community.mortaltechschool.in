/* Admin: a short line that says whether something worked. */
export const Note = ({ note }: { note: { text: string; bad: boolean } | null }) => <p role={note?.bad ? "alert" : "status"} className={`text-sm ${note?.bad ? "text-warn" : "text-muted"}`}>{note?.text}</p>;
