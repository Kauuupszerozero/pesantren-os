import { supabase } from "../../lib/supabase";

export type LetterType = "incoming" | "outgoing";
export type LetterStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "archived";

export interface LetterRecord {
  id: string;
  letterNumber: string;
  letterType: LetterType;
  classification: string;
  subject: string;
  senderOrRecipient: string;
  letterDate: string;
  status: LetterStatus;
  summary: string | null;
  filePath: string | null;
  createdAt: string;
}

export interface CreateLetterInput {
  letterType: LetterType;
  classification: string;
  subject: string;
  senderOrRecipient: string;
  letterDate: string;
  summary?: string;
  file?: File | null;
  userId: string;
}

export async function fetchLetters(
  typeFilter?: LetterType | "all",
  searchQuery?: string
): Promise<LetterRecord[]> {
  if (!supabase) throw new Error("Supabase belum siap.");

  let query = supabase
    .from("letters")
    .select(
      "id, letter_number, letter_type, classification, subject, sender_or_recipient, letter_date, status, summary, file_path, created_at"
    )
    .order("letter_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (typeFilter && typeFilter !== "all") {
    query = query.eq("letter_type", typeFilter);
  }

  if (searchQuery && searchQuery.trim()) {
    const q = searchQuery.trim();
    query = query.or(
      `subject.ilike.%${q}%,letter_number.ilike.%${q}%,sender_or_recipient.ilike.%${q}%`
    );
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: row.id,
    letterNumber: row.letter_number,
    letterType: row.letter_type as LetterType,
    classification: row.classification,
    subject: row.subject,
    senderOrRecipient: row.sender_or_recipient,
    letterDate: row.letter_date,
    status: row.status as LetterStatus,
    summary: row.summary,
    filePath: row.file_path,
    createdAt: row.created_at,
  }));
}

export async function createLetter(input: CreateLetterInput): Promise<void> {
  if (!supabase) throw new Error("Supabase belum siap.");

  const { data: generatedNumber, error: rpcError } = await supabase.rpc(
    "generate_letter_number",
    {
      p_type: input.letterType,
      p_classification: input.classification,
      p_date: input.letterDate,
    }
  );

  if (rpcError || !generatedNumber) {
    throw new Error("Gagal membuat nomor surat otomatis.");
  }

  let uploadedPath: string | null = null;
  if (input.file) {
    const ext = input.file.name.split(".").pop() || "pdf";
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const targetPath = `letters/${input.letterType}/${safeName}`;

    const { error: uploadError } = await supabase.storage
      .from("pesantren-docs")
      .upload(targetPath, input.file, { upsert: false });

    if (uploadError) {
      throw new Error("Gagal mengunggah dokumen lampiran.");
    }
    uploadedPath = targetPath;
  }

  const { error: insertError } = await supabase.from("letters").insert({
    letter_number: generatedNumber as string,
    letter_type: input.letterType,
    classification: input.classification,
    subject: input.subject.trim(),
    sender_or_recipient: input.senderOrRecipient.trim(),
    letter_date: input.letterDate,
    status: input.letterType === "outgoing" ? "pending_approval" : "approved",
    summary: input.summary?.trim() || null,
    file_path: uploadedPath,
    created_by: input.userId,
  });

  if (insertError) throw insertError;

  await supabase.from("audit_logs").insert({
    actor_id: input.userId,
    action: "CREATE_LETTER",
    table_name: "letters",
    metadata: { letter_number: generatedNumber, subject: input.subject.trim() },
  });
}

export async function updateLetterStatus(
  letterId: string,
  status: LetterStatus,
  userId: string
): Promise<void> {
  if (!supabase) throw new Error("Supabase belum siap.");

  const payload: { status: LetterStatus; approved_by?: string } = { status };
  if (status === "approved") {
    payload.approved_by = userId;
  }

  const { error } = await supabase
    .from("letters")
    .update(payload)
    .eq("id", letterId);

  if (error) throw error;

  await supabase.from("audit_logs").insert({
    actor_id: userId,
    action: `LETTER_${status.toUpperCase()}`,
    table_name: "letters",
    record_id: letterId,
  });
}

export async function createLetterSignedUrl(
  filePath: string
): Promise<string> {
  if (!supabase) throw new Error("Supabase belum siap.");
  const { data, error } = await supabase.storage
    .from("pesantren-docs")
    .createSignedUrl(filePath, 120);

  if (error || !data?.signedUrl) {
    throw new Error("Gagal membuat tautan dokumen privat.");
  }
  return data.signedUrl;
}

export async function deleteLetter(id: string, filePath?: string | null): Promise<void> {
  if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
  if (filePath) {
    await supabase.storage.from("pesantren-docs").remove([filePath]);
  }
  const { error } = await supabase.from("letters").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
