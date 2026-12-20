import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlertCircle,
  Camera,
  Edit3,
  GraduationCap,
  Loader2,
  MapPin,
  Phone,
  Plus,
  QrCode,
  Search,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../users/AuthContext";
import { StudentIdCard } from "./StudentIdCard";
import { QrScannerModal } from "./QrScannerModal";

type StudentStatus = "aktif" | "cuti" | "lulus" | "keluar";

interface StudentRow {
  id: string;
  nis: string;
  full_name: string;
  nickname: string | null;
  gender: "L" | "P";
  birth_place: string | null;
  birth_date: string | null;
  nik: string | null;
  entry_year: number;
  class_name: string | null;
  dormitory_room: string | null;
  origin_city: string | null;
  address: string | null;
  previous_school: string | null;
  father_name: string | null;
  mother_name: string | null;
  blood_type: string | null;
  health_notes: string | null;
  notes: string | null;
  photo_path: string | null;
  status: StudentStatus;
  student_guardians?: Array<{
    guardian_id?: string;
    relationship: string;
    guardians: { full_name: string; phone: string | null } | null;
  }>;
}

const STATUS_BADGE: Record<StudentStatus, string> = {
  aktif: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cuti: "bg-amber-50 text-amber-700 border-amber-200",
  lulus: "bg-sky-50 text-sky-700 border-sky-200",
  keluar: "bg-red-50 text-red-700 border-red-200",
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "S";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function StudentsPage() {
  const { user, hasRole } = useAuth();
  const canManage = hasRole([
    "pimpinan_pondok",
    "admin_it",
    "admin_sekretariat",
    "kepala_bagian",
  ]);
  const isWaliOnly =
    hasRole("wali_santri") &&
    !hasRole([
      "pimpinan_pondok",
      "admin_it",
      "admin_sekretariat",
      "bendahara",
      "kepala_bagian",
      "ustaz_pengurus",
    ]);

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StudentStatus | "all">("all");
  const [showForm, setShowForm] = useState(false);
  const [showScanner, setShowScanner] = useState(false);

  // State Tambah Santri Baru
  const [nis, setNis] = useState("");
  const [fullName, setFullName] = useState("");
  const [nickname, setNickname] = useState("");
  const [gender, setGender] = useState<"L" | "P">("L");
  const [birthPlace, setBirthPlace] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [entryYear, setEntryYear] = useState(String(new Date().getFullYear()));
  const [className, setClassName] = useState("");
  const [dormitoryRoom, setDormitoryRoom] = useState("");
  const [originCity, setOriginCity] = useState("");
  const [address, setAddress] = useState("");
  const [fatherName, setFatherName] = useState("");
  const [motherName, setMotherName] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [newPhotoFile, setNewPhotoFile] = useState<File | null>(null);
  const [newPhotoPreview, setNewPhotoPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // State Modal Detail & Edit Biodata
  const [selectedStudent, setSelectedStudent] = useState<StudentRow | null>(null);
  const [editingBio, setEditingBio] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [quickUploadingId, setQuickUploadingId] = useState<string | null>(null);
  const [savingBio, setSavingBio] = useState(false);

  const [editForm, setEditForm] = useState({
    nis: "",
    full_name: "",
    nickname: "",
    gender: "L" as "L" | "P",
    birth_place: "",
    birth_date: "",
    nik: "",
    entry_year: String(new Date().getFullYear()),
    class_name: "",
    dormitory_room: "",
    origin_city: "",
    address: "",
    previous_school: "",
    father_name: "",
    mother_name: "",
    guardian_name: "",
    guardian_relationship: "Wali",
    guardian_phone: "",
    blood_type: "",
    health_notes: "",
    notes: "",
  });

  const loadStudents = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);

    let query = supabase
      .from("students")
      .select(
        "id, nis, full_name, nickname, gender, birth_place, birth_date, nik, entry_year, class_name, dormitory_room, origin_city, address, previous_school, father_name, mother_name, blood_type, health_notes, notes, photo_path, status, student_guardians(guardian_id, relationship, guardians(full_name, phone))"
      )
      .order("full_name");

    if (statusFilter !== "all") {
      query = query.eq("status", statusFilter);
    }

    if (search.trim()) {
      const q = search.trim();
      query = query.or(
        `full_name.ilike.%${q}%,nis.ilike.%${q}%,nickname.ilike.%${q}%,origin_city.ilike.%${q}%`
      );
    }

    const { data, error: err } = await query;
    if (err) {
      setError("Gagal memuat data santri. Pastikan migrasi SQL terbaru sudah dijalankan.");
      setLoading(false);
      return;
    }

    const rows = (data as unknown as StudentRow[]) ?? [];
    setStudents(rows);

    // Perbarui selectedStudent jika sedang terbuka
    setSelectedStudent((prev) => {
      if (!prev) return null;
      return rows.find((r) => r.id === prev.id) ?? null;
    });

    // Ambil signed URL untuk semua foto profil santri
    const paths = rows
      .map((r) => r.photo_path)
      .filter((p): p is string => Boolean(p));

    if (paths.length > 0) {
      const { data: signedData } = await supabase.storage
        .from("pesantren-media")
        .createSignedUrls(paths, 3600);
      if (signedData) {
        const urlMap: Record<string, string> = {};
        signedData.forEach((item) => {
          if (item.path && item.signedUrl) {
            urlMap[item.path] = item.signedUrl;
          }
        });
        setPhotoUrls(urlMap);
      }
    } else {
      setPhotoUrls({});
    }

    setLoading(false);
  }, [search, statusFilter]);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  const uploadStudentPhoto = async (studentId: string, file: File): Promise<string | null> => {
    if (!supabase) return null;
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `students/${studentId}/${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("pesantren-media")
      .upload(filePath, file, { upsert: true });

    if (upErr) {
      setError(`Gagal mengunggah foto profil: ${upErr.message}`);
      return null;
    }
    return filePath;
  };

  const handleNewPhotoSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setNewPhotoFile(file);
    if (file) {
      setNewPhotoPreview(URL.createObjectURL(file));
    } else {
      setNewPhotoPreview(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !user || !nis.trim() || !fullName.trim()) return;
    setSubmitting(true);
    setError(null);

    const { data: studentData, error: studentErr } = await supabase
      .from("students")
      .insert({
        nis: nis.trim(),
        full_name: fullName.trim(),
        nickname: nickname.trim() || null,
        gender,
        birth_place: birthPlace.trim() || null,
        birth_date: birthDate || null,
        entry_year: Number(entryYear) || new Date().getFullYear(),
        class_name: className.trim() || null,
        dormitory_room: dormitoryRoom.trim() || null,
        origin_city: originCity.trim() || null,
        address: address.trim() || null,
        father_name: fatherName.trim() || null,
        mother_name: motherName.trim() || null,
        created_by: user.id,
      })
      .select("id")
      .single();

    if (studentErr || !studentData) {
      setError("Gagal menambah santri. Pastikan NIS belum terdaftar.");
      setSubmitting(false);
      return;
    }

    if (newPhotoFile) {
      const uploadedPath = await uploadStudentPhoto(studentData.id, newPhotoFile);
      if (uploadedPath) {
        await supabase
          .from("students")
          .update({ photo_path: uploadedPath })
          .eq("id", studentData.id);
      }
    }

    if (guardianName.trim()) {
      const { data: guardianData } = await supabase
        .from("guardians")
        .insert({
          full_name: guardianName.trim(),
          phone: guardianPhone.trim() || null,
        })
        .select("id")
        .single();

      if (guardianData) {
        await supabase.from("student_guardians").insert({
          student_id: studentData.id,
          guardian_id: guardianData.id,
          relationship: "Wali",
        });
      }
    }

    setNis("");
    setFullName("");
    setNickname("");
    setBirthPlace("");
    setBirthDate("");
    setClassName("");
    setDormitoryRoom("");
    setOriginCity("");
    setAddress("");
    setFatherName("");
    setMotherName("");
    setGuardianName("");
    setGuardianPhone("");
    setNewPhotoFile(null);
    setNewPhotoPreview(null);
    setShowForm(false);
    setSubmitting(false);
    await loadStudents();
  };

  const handleDeleteStudent = async (student: StudentRow) => {
    if (!supabase || !canManage) return;
    if (
      !window.confirm(
        `Hapus permanen data santri "${student.full_name}" (NIS: ${student.nis})? Tindakan ini tidak dapat dibatalkan.`
      )
    ) {
      return;
    }
    if (student.photo_path) {
      await supabase.storage.from("pesantren-media").remove([student.photo_path]);
    }
    const { error: delErr } = await supabase
      .from("students")
      .delete()
      .eq("id", student.id);
    if (delErr) {
      setError(`Gagal menghapus santri: ${delErr.message}`);
      return;
    }
    await loadStudents();
  };

  const openDetailModal = (student: StudentRow) => {
    setSelectedStudent(student);
    setEditingBio(false);
    setEditForm({
      nis: student.nis,
      full_name: student.full_name,
      nickname: student.nickname ?? "",
      gender: student.gender,
      birth_place: student.birth_place ?? "",
      birth_date: student.birth_date ?? "",
      nik: student.nik ?? "",
      entry_year: String(student.entry_year),
      class_name: student.class_name ?? "",
      dormitory_room: student.dormitory_room ?? "",
      origin_city: student.origin_city ?? "",
      address: student.address ?? "",
      previous_school: student.previous_school ?? "",
      father_name: student.father_name ?? "",
      mother_name: student.mother_name ?? "",
      guardian_name: student.student_guardians?.[0]?.guardians?.full_name ?? "",
      guardian_relationship: student.student_guardians?.[0]?.relationship ?? "Wali",
      guardian_phone: student.student_guardians?.[0]?.guardians?.phone ?? "",
      blood_type: student.blood_type ?? "",
      health_notes: student.health_notes ?? "",
      notes: student.notes ?? "",
    });
  };

  const handleQuickCardPhoto = async (studentId: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !supabase) return;
    setQuickUploadingId(studentId);
    setError(null);
    try {
      const uploadedPath = await uploadStudentPhoto(studentId, file);
      if (uploadedPath) {
        const { error: updErr } = await supabase
          .from("students")
          .update({ photo_path: uploadedPath })
          .eq("id", studentId);
        if (updErr) {
          setError(`Gagal memasang foto: ${updErr.message}`);
        } else {
          await loadStudents();
        }
      }
    } finally {
      setQuickUploadingId(null);
      e.target.value = "";
    }
  };

  const handleUpdatePhotoInModal = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedStudent || !supabase) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const uploadedPath = await uploadStudentPhoto(selectedStudent.id, file);
      if (uploadedPath) {
        const { error: updErr } = await supabase
          .from("students")
          .update({ photo_path: uploadedPath })
          .eq("id", selectedStudent.id);
        if (updErr) {
          setError(`Gagal memperbarui foto: ${updErr.message}`);
        } else {
          await loadStudents();
        }
      }
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  };

  const handleSaveBiodata = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !supabase || !editForm.nis.trim() || !editForm.full_name.trim()) {
      return;
    }
    setSavingBio(true);
    setError(null);

    const { error: updErr } = await supabase
      .from("students")
      .update({
        nis: editForm.nis.trim(),
        full_name: editForm.full_name.trim(),
        nickname: editForm.nickname.trim() || null,
        gender: editForm.gender,
        birth_place: editForm.birth_place.trim() || null,
        birth_date: editForm.birth_date || null,
        nik: editForm.nik.trim() || null,
        entry_year: Number(editForm.entry_year) || selectedStudent.entry_year,
        class_name: editForm.class_name.trim() || null,
        dormitory_room: editForm.dormitory_room.trim() || null,
        origin_city: editForm.origin_city.trim() || null,
        address: editForm.address.trim() || null,
        previous_school: editForm.previous_school.trim() || null,
        father_name: editForm.father_name.trim() || null,
        mother_name: editForm.mother_name.trim() || null,
        blood_type: editForm.blood_type.trim() || null,
        health_notes: editForm.health_notes.trim() || null,
        notes: editForm.notes.trim() || null,
      })
      .eq("id", selectedStudent.id);

    if (updErr) {
      setSavingBio(false);
      setError(`Gagal menyimpan biodata: ${updErr.message}`);
      return;
    }

    // Sinkronkan Data Wali & Hubungan (tampil di belakang ID Card)
    const gName = editForm.guardian_name.trim();
    const gRel = editForm.guardian_relationship.trim() || "Wali";
    const gPhone = editForm.guardian_phone.trim() || null;
    const existingLink = selectedStudent.student_guardians?.[0];

    if (existingLink?.guardian_id) {
      if (gName) {
        await supabase
          .from("guardians")
          .update({ full_name: gName, phone: gPhone })
          .eq("id", existingLink.guardian_id);
      }
      await supabase
        .from("student_guardians")
        .update({ relationship: gRel })
        .eq("student_id", selectedStudent.id)
        .eq("guardian_id", existingLink.guardian_id);
    } else if (gName) {
      const { data: newG } = await supabase
        .from("guardians")
        .insert({ full_name: gName, phone: gPhone })
        .select("id")
        .single();
      if (newG?.id) {
        await supabase.from("student_guardians").insert({
          student_id: selectedStudent.id,
          guardian_id: newG.id,
          relationship: gRel,
        });
      }
    }

    setSavingBio(false);
    setEditingBio(false);
    await loadStudents();
  };

  const handleStatusChange = async (id: string, nextStatus: StudentStatus) => {
    if (!supabase) return;
    await supabase.from("students").update({ status: nextStatus }).eq("id", id);
    await loadStudents();
  };

  const activeCount = students.filter((s) => s.status === "aktif").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary font-heading">
            M08 • Manajemen Santri & Biodata
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {isWaliOnly
              ? "Profil lengkap, foto, dan status pendidikan santri."
              : "Data induk, foto wajah, biodata lengkap, dan relasi wali santri."}
          </p>
        </div>

        {canManage && (
          <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary/90"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showForm ? "Tutup Form" : "Tambah Santri"}
          </button>
          <button
            type="button"
            onClick={() => setShowScanner(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-semibold shrink-0"
          >
            <QrCode className="w-4 h-4 text-accent" />
            <span>Scan QR</span>
          </button>
          </div>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-2xl p-3 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Ringkasan Statistik */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-surface rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Terdata</span>
            <Users className="w-4 h-4 text-primary" />
          </div>
          <p className="text-xl font-bold text-primary mt-1">{students.length}</p>
        </div>
        <div className="bg-surface rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Santri Aktif</span>
            <GraduationCap className="w-4 h-4 text-secondary" />
          </div>
          <p className="text-xl font-bold text-secondary mt-1">{activeCount}</p>
        </div>
      </div>

      {/* Form Tambah Santri Baru */}
      {showForm && canManage && (
        <form
          onSubmit={handleSubmit}
          className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3"
        >
          <h2 className="text-sm font-bold text-primary font-heading">
            Tambah Data & Foto Santri Baru
          </h2>

          {/* Unggah Foto Profil Santri Baru */}
          <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center overflow-hidden shrink-0 border border-slate-200">
              {newPhotoPreview ? (
                <img
                  src={newPhotoPreview}
                  alt="Preview foto santri"
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-7 h-7 opacity-60" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-primary cursor-pointer hover:bg-slate-100">
                <Camera className="w-3.5 h-3.5" />
                {newPhotoFile ? "Ganti Foto" : "Pilih / Ambil Foto Santri"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleNewPhotoSelect}
                  className="hidden"
                />
              </label>
              <p className="text-[11px] text-slate-500 mt-1 truncate">
                {newPhotoFile ? newPhotoFile.name : "Opsional — membantu mengenali wajah santri"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={nis}
              onChange={(e) => setNis(e.target.value)}
              placeholder="NIS (Nomor Induk Santri) *"
              required
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            />
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nama Lengkap Santri *"
              required
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            />
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Nama Panggilan"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            />
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as "L" | "P")}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            >
              <option value="L">Laki-laki (Putra)</option>
              <option value="P">Perempuan (Putri)</option>
            </select>
            <input
              type="text"
              value={birthPlace}
              onChange={(e) => setBirthPlace(e.target.value)}
              placeholder="Tempat Lahir"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            />
            <input
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            />
            <input
              type="number"
              value={entryYear}
              onChange={(e) => setEntryYear(e.target.value)}
              placeholder="Tahun Masuk"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            />
            <input
              type="text"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="Kelas / Marhalah (mis. 7A / Ulya)"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            />
            <input
              type="text"
              value={dormitoryRoom}
              onChange={(e) => setDormitoryRoom(e.target.value)}
              placeholder="Kamar / Asrama"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            />
            <input
              type="text"
              value={originCity}
              onChange={(e) => setOriginCity(e.target.value)}
              placeholder="Kota / Kabupaten Asal"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            />
            <input
              type="text"
              value={fatherName}
              onChange={(e) => setFatherName(e.target.value)}
              placeholder="Nama Ayah"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            />
            <input
              type="text"
              value={motherName}
              onChange={(e) => setMotherName(e.target.value)}
              placeholder="Nama Ibu"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            />
            <input
              type="text"
              value={guardianName}
              onChange={(e) => setGuardianName(e.target.value)}
              placeholder="Nama Wali"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            />
            <input
              type="text"
              value={guardianPhone}
              onChange={(e) => setGuardianPhone(e.target.value)}
              placeholder="No. HP Wali"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            />
          </div>

          <textarea
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            rows={2}
            placeholder="Alamat lengkap asal..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
          />

          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2.5 rounded-xl bg-secondary text-white text-xs font-semibold hover:bg-secondary/90 disabled:opacity-60 inline-flex items-center gap-1.5"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Simpan Santri
          </button>
        </form>
      )}

      {/* Pencarian & Filter */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, panggilan, NIS, atau kota asal..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StudentStatus | "all")}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium"
        >
          <option value="all">Semua Status</option>
          <option value="aktif">Aktif</option>
          <option value="cuti">Cuti</option>
          <option value="lulus">Lulus</option>
          <option value="keluar">Keluar</option>
        </select>
      </div>

      {/* Daftar Kartu Santri dengan Foto Wajah */}
      {loading ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-8 flex justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
        </div>
      ) : students.length === 0 ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          Tidak ada data santri yang cocok.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {students.map((s) => {
            const photoUrl = s.photo_path ? photoUrls[s.photo_path] : null;
            const guardian = s.student_guardians?.[0]?.guardians;

            return (
              <div
                key={s.id}
                className="bg-surface rounded-2xl border border-slate-200 p-4 flex flex-col justify-between gap-3 hover:border-primary/40 transition"
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => openDetailModal(s)}
                    className="w-16 h-16 rounded-2xl bg-primary text-white font-bold text-base flex items-center justify-center overflow-hidden shrink-0 border border-slate-200 shadow-sm"
                    title="Lihat biodata & foto"
                  >
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt={s.full_name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{getInitials(s.full_name)}</span>
                    )}
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openDetailModal(s)}
                        className="text-left group min-w-0"
                      >
                        <h3 className="text-sm font-bold text-primary group-hover:underline truncate">
                          {s.full_name}
                        </h3>
                        <p className="text-[11px] text-slate-500 truncate">
                          NIS: {s.nis}
                          {s.nickname ? ` • Panggilan: ${s.nickname}` : ""}
                        </p>
                      </button>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border capitalize shrink-0 ${
                          STATUS_BADGE[s.status]
                        }`}
                      >
                        {s.status}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600">
                      <span>{s.gender === "L" ? "Putra" : "Putri"}</span>
                      {s.class_name && <span>• Kelas {s.class_name}</span>}
                      {s.dormitory_room && <span>• Kamar {s.dormitory_room}</span>}
                      {s.origin_city && (
                        <span className="inline-flex items-center gap-0.5">
                          • <MapPin className="w-3 h-3 text-slate-400" /> {s.origin_city}
                        </span>
                      )}
                    </div>

                    {guardian && (
                      <p className="text-[11px] text-slate-500 mt-1 inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" />
                        Wali: {guardian.full_name}
                        {guardian.phone ? ` (${guardian.phone})` : ""}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openDetailModal(s)}
                      className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-primary"
                    >
                      Lihat / Edit Biodata
                    </button>
                    {canManage && (
                      <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-semibold text-emerald-700 cursor-pointer">
                        {quickUploadingId === s.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Camera className="w-3.5 h-3.5" />
                        )}
                        <span>{quickUploadingId === s.id ? "Memasang..." : "Foto"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={quickUploadingId === s.id}
                          onChange={(e) => void handleQuickCardPhoto(s.id, e)}
                          className="hidden"
                        />
                      </label>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteStudent(s)}
                        title="Hapus data santri"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-xs font-semibold text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>

                  {canManage && (
                    <select
                      value={s.status}
                      onChange={(e) =>
                        void handleStatusChange(s.id, e.target.value as StudentStatus)
                      }
                      aria-label={`Ubah status ${s.full_name}`}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-[11px] font-medium"
                    >
                      <option value="aktif">Aktif</option>
                      <option value="cuti">Cuti</option>
                      <option value="lulus">Lulus</option>
                      <option value="keluar">Keluar</option>
                    </select>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Detail & Edit Biodata Lengkap + Foto Profil */}
      {showScanner && <QrScannerModal onClose={() => setShowScanner(false)} />}

      {selectedStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 p-5 space-y-4">
            {/* Header Modal */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="relative w-20 h-20 rounded-2xl bg-primary text-white font-bold text-xl flex items-center justify-center overflow-hidden shrink-0 border-2 border-primary/20 shadow">
                  {selectedStudent.photo_path && photoUrls[selectedStudent.photo_path] ? (
                    <img
                      src={photoUrls[selectedStudent.photo_path]}
                      alt={selectedStudent.full_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{getInitials(selectedStudent.full_name)}</span>
                  )}
                </div>

                <div className="min-w-0">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border capitalize ${
                      STATUS_BADGE[selectedStudent.status]
                    }`}
                  >
                    {selectedStudent.status}
                  </span>
                  <h2 className="text-base font-bold text-primary font-heading mt-1 truncate">
                    {selectedStudent.full_name}
                  </h2>
                  <p className="text-xs text-slate-500">
                    NIS: {selectedStudent.nis}
                    {selectedStudent.nickname ? ` • "${selectedStudent.nickname}"` : ""}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100"
                aria-label="Tutup detail santri"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Kartu Santri Digital (Depan/Belakang + Desain Editable) */}
            <StudentIdCard
              canManage={canManage}
              student={{
                id: selectedStudent.id,
                nis: selectedStudent.nis,
                full_name: selectedStudent.full_name,
                class_name: selectedStudent.class_name,
                dormitory_room: selectedStudent.dormitory_room,
                address: selectedStudent.address,
                origin_city: selectedStudent.origin_city,
                entry_year: selectedStudent.entry_year,
                status: selectedStudent.status,
                photoUrl:
                  selectedStudent.photo_path && photoUrls[selectedStudent.photo_path]
                    ? photoUrls[selectedStudent.photo_path]
                    : null,
                guardianName:
                  selectedStudent.student_guardians?.[0]?.guardians?.full_name ?? null,
                guardianRelation:
                  selectedStudent.student_guardians?.[0]?.relationship ?? null,
                guardianPhone:
                  selectedStudent.student_guardians?.[0]?.guardians?.phone ?? null,
              }}
            />

            {/* Aksi Foto & Edit Biodata (Admin/Pengurus) */}
            {canManage && (
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary text-white text-xs font-semibold cursor-pointer hover:bg-primary/90">
                  {uploadingPhoto ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                  {uploadingPhoto ? "Mengunggah..." : "Ubah / Unggah Foto"}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingPhoto}
                    onChange={handleUpdatePhotoInModal}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setEditingBio((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-primary hover:bg-slate-100"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  {editingBio ? "Batal Edit" : "Edit Biodata Lengkap"}
                </button>
              </div>
            )}

            {editingBio && canManage ? (
              <form onSubmit={handleSaveBiodata} className="space-y-3 pt-2 border-t border-slate-100">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">NIS *</label>
                    <input
                      type="text"
                      required
                      value={editForm.nis}
                      onChange={(e) => setEditForm({ ...editForm, nis: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Nama Lengkap *</label>
                    <input
                      type="text"
                      required
                      value={editForm.full_name}
                      onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Nama Panggilan</label>
                    <input
                      type="text"
                      value={editForm.nickname}
                      onChange={(e) => setEditForm({ ...editForm, nickname: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Jenis Kelamin</label>
                    <select
                      value={editForm.gender}
                      onChange={(e) =>
                        setEditForm({ ...editForm, gender: e.target.value as "L" | "P" })
                      }
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="L">Laki-laki (Putra)</option>
                      <option value="P">Perempuan (Putri)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Tempat Lahir</label>
                    <input
                      type="text"
                      value={editForm.birth_place}
                      onChange={(e) => setEditForm({ ...editForm, birth_place: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Tanggal Lahir</label>
                    <input
                      type="date"
                      value={editForm.birth_date}
                      onChange={(e) => setEditForm({ ...editForm, birth_date: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">NIK</label>
                    <input
                      type="text"
                      value={editForm.nik}
                      onChange={(e) => setEditForm({ ...editForm, nik: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Golongan Darah</label>
                    <input
                      type="text"
                      value={editForm.blood_type}
                      onChange={(e) => setEditForm({ ...editForm, blood_type: e.target.value })}
                      placeholder="A / B / AB / O"
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Tahun Masuk</label>
                    <input
                      type="number"
                      value={editForm.entry_year}
                      onChange={(e) => setEditForm({ ...editForm, entry_year: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Kelas / Marhalah</label>
                    <input
                      type="text"
                      value={editForm.class_name}
                      onChange={(e) => setEditForm({ ...editForm, class_name: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Kamar / Asrama</label>
                    <input
                      type="text"
                      value={editForm.dormitory_room}
                      onChange={(e) => setEditForm({ ...editForm, dormitory_room: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Asal Sekolah</label>
                    <input
                      type="text"
                      value={editForm.previous_school}
                      onChange={(e) =>
                        setEditForm({ ...editForm, previous_school: e.target.value })
                      }
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Kota / Kab. Asal</label>
                    <input
                      type="text"
                      value={editForm.origin_city}
                      onChange={(e) => setEditForm({ ...editForm, origin_city: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Nama Ayah</label>
                    <input
                      type="text"
                      value={editForm.father_name}
                      onChange={(e) => setEditForm({ ...editForm, father_name: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Nama Ibu</label>
                    <input
                      type="text"
                      value={editForm.mother_name}
                      onChange={(e) => setEditForm({ ...editForm, mother_name: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 space-y-2.5">
                  <p className="text-[11px] font-bold text-primary">
                    Data Wali &amp; Kontak Darurat (Tampil di Belakang ID Card)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">
                        Nama Wali Santri
                      </label>
                      <input
                        type="text"
                        value={editForm.guardian_name}
                        onChange={(e) =>
                          setEditForm({ ...editForm, guardian_name: e.target.value })
                        }
                        placeholder="Misal: Jujun Junaedi"
                        className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">
                        Hubungan
                      </label>
                      <select
                        value={editForm.guardian_relationship}
                        onChange={(e) =>
                          setEditForm({ ...editForm, guardian_relationship: e.target.value })
                        }
                        className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 bg-white"
                      >
                        <option value="Ayah">Ayah</option>
                        <option value="Ibu">Ibu</option>
                        <option value="Wali">Wali</option>
                        <option value="Kakek">Kakek</option>
                        <option value="Nenek">Nenek</option>
                        <option value="Paman">Paman</option>
                        <option value="Bibi">Bibi</option>
                        <option value="Kakak">Kakak</option>
                        <option value="Saudara">Saudara</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">
                        Telepon Darurat
                      </label>
                      <input
                        type="text"
                        value={editForm.guardian_phone}
                        onChange={(e) =>
                          setEditForm({ ...editForm, guardian_phone: e.target.value })
                        }
                        placeholder="08xx-xxxx-xxxx"
                        className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 bg-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="text-xs">
                  <label className="text-[11px] font-semibold text-slate-600">Alamat Lengkap</label>
                  <textarea
                    rows={2}
                    value={editForm.address}
                    onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>

                <div className="text-xs">
                  <label className="text-[11px] font-semibold text-slate-600">
                    Riwayat Kesehatan / Alergi
                  </label>
                  <input
                    type="text"
                    value={editForm.health_notes}
                    onChange={(e) => setEditForm({ ...editForm, health_notes: e.target.value })}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>

                <div className="text-xs">
                  <label className="text-[11px] font-semibold text-slate-600">Catatan Tambahan</label>
                  <textarea
                    rows={2}
                    value={editForm.notes}
                    onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingBio}
                  className="w-full py-2.5 rounded-xl bg-secondary text-white text-xs font-semibold hover:bg-secondary/90 disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
                >
                  {savingBio && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Simpan Perubahan Biodata
                </button>
              </form>
            ) : (
              <div className="space-y-3 pt-2 border-t border-slate-100 text-xs">
                <div className="grid grid-cols-2 gap-2.5 bg-slate-50 rounded-2xl p-3.5 border border-slate-100">
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Jenis Kelamin</p>
                    <p className="font-medium text-slate-800">
                      {selectedStudent.gender === "L" ? "Laki-laki (Putra)" : "Perempuan (Putri)"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Tahun Masuk</p>
                    <p className="font-medium text-slate-800">{selectedStudent.entry_year}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Tempat, Tgl Lahir</p>
                    <p className="font-medium text-slate-800">
                      {selectedStudent.birth_place || "—"}
                      {selectedStudent.birth_date ? `, ${selectedStudent.birth_date}` : ""}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Kelas / Kamar</p>
                    <p className="font-medium text-slate-800">
                      {selectedStudent.class_name || "—"} / {selectedStudent.dormitory_room || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">NIK</p>
                    <p className="font-medium text-slate-800">{selectedStudent.nik || "—"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Golongan Darah</p>
                    <p className="font-medium text-slate-800">{selectedStudent.blood_type || "—"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Asal Sekolah</p>
                    <p className="font-medium text-slate-800">
                      {selectedStudent.previous_school || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Kota Asal</p>
                    <p className="font-medium text-slate-800">
                      {selectedStudent.origin_city || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Nama Ayah</p>
                    <p className="font-medium text-slate-800">
                      {selectedStudent.father_name || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Nama Ibu</p>
                    <p className="font-medium text-slate-800">
                      {selectedStudent.mother_name || "—"}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-100 p-3.5 space-y-2">
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Alamat Lengkap</p>
                    <p className="text-slate-700 mt-0.5">{selectedStudent.address || "—"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">
                      Riwayat Kesehatan / Alergi
                    </p>
                    <p className="text-slate-700 mt-0.5">{selectedStudent.health_notes || "—"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Catatan</p>
                    <p className="text-slate-700 mt-0.5">{selectedStudent.notes || "—"}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
