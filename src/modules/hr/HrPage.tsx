import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlertCircle,
  BadgeCheck,
  Briefcase,
  Building2,
  Camera,
  Edit3,
  GraduationCap,
  Link2,
  Loader2,
  MapPin,
  Phone,
  Plus,
  Search,
  Trash2,
  User,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../users/AuthContext";

interface PositionRow {
  id: string;
  title: string;
}

interface DepartmentRow {
  id: string;
  name: string;
}

interface ProfileOption {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  photo_path: string | null;
  nip: string | null;
  gender: string | null;
  birth_place: string | null;
  birth_date: string | null;
  address: string | null;
  education: string | null;
  specialty: string | null;
  join_year: number | null;
  bio_notes: string | null;
}

interface StaffRow {
  id: string;
  nip: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  photo_path: string | null;
  gender: string | null;
  birth_place: string | null;
  birth_date: string | null;
  address: string | null;
  education: string | null;
  specialty: string | null;
  join_year: number | null;
  bio_notes: string | null;
  profile_id: string | null;
  status: "aktif" | "nonaktif";
  staff_assignments?: Array<{
    id: string;
    position_id: string;
    department_id: string | null;
    is_active: boolean;
    positions: { title: string } | null;
    departments: { name: string } | null;
  }>;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "S";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function HrPage() {
  const { user, hasRole, refreshProfile } = useAuth();
  const canManage = hasRole(["pimpinan_pondok", "admin_it", "admin_sekretariat"]);

  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [positions, setPositions] = useState<PositionRow[]>([]);
  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [profileOptions, setProfileOptions] = useState<ProfileOption[]>([]);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);

  // Form Tambah SDM Baru (dengan Auto-Fill dari Akun)
  const [selectedProfileId, setSelectedProfileId] = useState("");
  const [nip, setNip] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [gender, setGender] = useState("L");
  const [education, setEducation] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [joinYear, setJoinYear] = useState(String(new Date().getFullYear()));
  const [address, setAddress] = useState("");
  const [positionId, setPositionId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [newPhotoFile, setNewPhotoFile] = useState<File | null>(null);
  const [newPhotoPreview, setNewPhotoPreview] = useState<string | null>(null);
  const [inheritedPhotoPath, setInheritedPhotoPath] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Modal Detail, Edit Lanjutan & Hapus
  const [selectedStaff, setSelectedStaff] = useState<StaffRow | null>(null);
  const [editing, setEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [uploadingPhotoId, setUploadingPhotoId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [editForm, setEditForm] = useState({
    nip: "",
    full_name: "",
    phone: "",
    email: "",
    gender: "L",
    birth_place: "",
    birth_date: "",
    education: "",
    specialty: "",
    join_year: "",
    address: "",
    bio_notes: "",
    status: "aktif" as "aktif" | "nonaktif",
    profile_id: "",
    position_id: "",
    department_id: "",
  });

  const loadData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);

    const [stRes, posRes, depRes, profRes] = await Promise.all([
      supabase
        .from("staff")
        .select(
          "id, nip, full_name, phone, email, photo_path, gender, birth_place, birth_date, address, education, specialty, join_year, bio_notes, profile_id, status, staff_assignments(id, position_id, department_id, is_active, positions(title), departments(name))"
        )
        .order("full_name"),
      supabase.from("positions").select("id, title").order("level_order"),
      supabase.from("departments").select("id, name").order("name"),
      supabase
        .from("profiles")
        .select(
          "id, full_name, email, phone, photo_path, nip, gender, birth_place, birth_date, address, education, specialty, join_year, bio_notes"
        )
        .eq("is_active", true)
        .order("full_name"),
    ]);

    if (stRes.error) {
      setError("Gagal memuat data SDM. Pastikan migrasi SQL terbaru sudah dijalankan.");
      setLoading(false);
      return;
    }

    const staffList = (stRes.data as unknown as StaffRow[]) ?? [];
    setStaff(staffList);
    setSelectedStaff((prev) =>
      prev ? staffList.find((s) => s.id === prev.id) ?? null : null
    );

    const pList = (posRes.data as PositionRow[]) ?? [];
    const dList = (depRes.data as DepartmentRow[]) ?? [];
    const prList = (profRes.data as ProfileOption[]) ?? [];
    setPositions(pList);
    setDepartments(dList);
    setProfileOptions(prList);
    if (pList.length > 0) setPositionId((v) => v || pList[0].id);
    if (dList.length > 0) setDepartmentId((v) => v || dList[0].id);

    // Muat signed URL untuk semua foto SDM
    const paths = staffList
      .map((s) => s.photo_path)
      .filter((p): p is string => Boolean(p));

    if (paths.length > 0) {
      const { data: signedData } = await supabase.storage
        .from("pesantren-media")
        .createSignedUrls(paths, 3600);
      if (signedData) {
        const map: Record<string, string> = {};
        signedData.forEach((item) => {
          if (item.path && item.signedUrl) map[item.path] = item.signedUrl;
        });
        setPhotoUrls(map);
      }
    } else {
      setPhotoUrls({});
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Sinkronkan biodata & foto ke tabel profiles (jika terhubung dengan akun)
  const syncToLinkedProfile = async (
    profileId: string | null,
    payload: {
      full_name: string;
      phone: string | null;
      photo_path?: string | null;
      nip?: string | null;
      gender?: string | null;
      birth_place?: string | null;
      birth_date?: string | null;
      address?: string | null;
      education?: string | null;
      specialty?: string | null;
      join_year?: number | null;
      bio_notes?: string | null;
    }
  ) => {
    if (!supabase || !profileId) return;
    await supabase.from("profiles").update(payload).eq("id", profileId);
    if (user && profileId === user.id) {
      await refreshProfile();
    }
  };

  // Isi otomatis saat memilih akun terdaftar pada form Tambah SDM
  const handleSelectAutoFillProfile = async (profileId: string) => {
    setSelectedProfileId(profileId);
    if (!profileId) {
      setInheritedPhotoPath(null);
      return;
    }
    const found = profileOptions.find((p) => p.id === profileId);
    if (!found) return;

    setFullName(found.full_name || "");
    setPhone(found.phone || "");
    setEmail(found.email || "");
    if (found.nip) setNip(found.nip);
    if (found.gender) setGender(found.gender);
    if (found.education) setEducation(found.education);
    if (found.specialty) setSpecialty(found.specialty);
    if (found.join_year) setJoinYear(String(found.join_year));
    if (found.address) setAddress(found.address);
    setInheritedPhotoPath(found.photo_path ?? null);

    if (found.photo_path && supabase) {
      const { data: signed } = await supabase.storage
        .from("pesantren-media")
        .createSignedUrl(found.photo_path, 3600);
      setNewPhotoPreview(signed?.signedUrl ?? null);
    } else {
      setNewPhotoPreview(null);
    }
  };

  const uploadStaffPhoto = async (staffId: string, file: File): Promise<string | null> => {
    if (!supabase) return null;
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `staff/${staffId}/${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("pesantren-media")
      .upload(filePath, file, { upsert: true });

    if (upErr) {
      setError(`Gagal mengunggah foto: ${upErr.message}`);
      return null;
    }
    return filePath;
  };

  const handleNewPhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setNewPhotoFile(file);
    if (file) {
      setNewPhotoPreview(URL.createObjectURL(file));
    }
  };

  const handleCreateStaff = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !nip.trim() || !fullName.trim()) return;
    setSubmitting(true);
    setError(null);

    const { data: created, error: err } = await supabase
      .from("staff")
      .insert({
        nip: nip.trim().toUpperCase(),
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        gender: gender || null,
        education: education.trim() || null,
        specialty: specialty.trim() || null,
        join_year: joinYear ? Number(joinYear) : null,
        address: address.trim() || null,
        profile_id: selectedProfileId || null,
        photo_path: inheritedPhotoPath,
      })
      .select("id")
      .single();

    if (err || !created) {
      setError("Gagal menambah data SDM. Pastikan NIP unik.");
      setSubmitting(false);
      return;
    }

    let finalPhotoPath = inheritedPhotoPath;
    if (newPhotoFile) {
      const uploaded = await uploadStaffPhoto(created.id, newPhotoFile);
      if (uploaded) {
        finalPhotoPath = uploaded;
        await supabase
          .from("staff")
          .update({ photo_path: uploaded })
          .eq("id", created.id);
      }
    }

    if (positionId) {
      await supabase.from("staff_assignments").insert({
        staff_id: created.id,
        position_id: positionId,
        department_id: departmentId || null,
      });
    }

    // Sinkronkan balik ke akun terhubung agar konsisten di semua menu
    if (selectedProfileId) {
      await syncToLinkedProfile(selectedProfileId, {
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        photo_path: finalPhotoPath,
        nip: nip.trim().toUpperCase(),
        gender: gender || null,
        education: education.trim() || null,
        specialty: specialty.trim() || null,
        join_year: joinYear ? Number(joinYear) : null,
        address: address.trim() || null,
      });
    }

    setSelectedProfileId("");
    setNip("");
    setFullName("");
    setPhone("");
    setEmail("");
    setEducation("");
    setSpecialty("");
    setAddress("");
    setNewPhotoFile(null);
    setNewPhotoPreview(null);
    setInheritedPhotoPath(null);
    setShowForm(false);
    setSubmitting(false);
    await loadData();
  };

  const openDetailModal = (item: StaffRow) => {
    const activeAssign = item.staff_assignments?.find((a) => a.is_active) ?? item.staff_assignments?.[0];
    setSelectedStaff(item);
    setEditing(false);
    setEditForm({
      nip: item.nip,
      full_name: item.full_name,
      phone: item.phone ?? "",
      email: item.email ?? "",
      gender: item.gender ?? "L",
      birth_place: item.birth_place ?? "",
      birth_date: item.birth_date ?? "",
      education: item.education ?? "",
      specialty: item.specialty ?? "",
      join_year: item.join_year ? String(item.join_year) : "",
      address: item.address ?? "",
      bio_notes: item.bio_notes ?? "",
      status: item.status,
      profile_id: item.profile_id ?? "",
      position_id: activeAssign?.position_id ?? positions[0]?.id ?? "",
      department_id: activeAssign?.department_id ?? departments[0]?.id ?? "",
    });
  };

  const handleQuickPhotoUpload = async (
    item: StaffRow,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !supabase) return;
    setUploadingPhotoId(item.id);
    setError(null);

    try {
      const uploadedPath = await uploadStaffPhoto(item.id, file);
      if (uploadedPath) {
        const { error: updErr } = await supabase
          .from("staff")
          .update({ photo_path: uploadedPath })
          .eq("id", item.id);

        if (updErr) {
          setError(`Gagal memperbarui foto SDM: ${updErr.message}`);
        } else {
          // Sinkronkan otomatis ke akun profiles yang terhubung
          if (item.profile_id) {
            await syncToLinkedProfile(item.profile_id, {
              full_name: item.full_name,
              phone: item.phone,
              photo_path: uploadedPath,
            });
          }
          await loadData();
        }
      }
    } finally {
      setUploadingPhotoId(null);
      e.target.value = "";
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedStaff || !supabase || !editForm.nip.trim() || !editForm.full_name.trim()) {
      return;
    }
    setSavingEdit(true);
    setError(null);

    const payload = {
      nip: editForm.nip.trim().toUpperCase(),
      full_name: editForm.full_name.trim(),
      phone: editForm.phone.trim() || null,
      email: editForm.email.trim() || null,
      gender: editForm.gender || null,
      birth_place: editForm.birth_place.trim() || null,
      birth_date: editForm.birth_date || null,
      education: editForm.education.trim() || null,
      specialty: editForm.specialty.trim() || null,
      join_year: editForm.join_year ? Number(editForm.join_year) : null,
      address: editForm.address.trim() || null,
      bio_notes: editForm.bio_notes.trim() || null,
      status: editForm.status,
      profile_id: editForm.profile_id || null,
    };

    const { error: updErr } = await supabase
      .from("staff")
      .update(payload)
      .eq("id", selectedStaff.id);

    if (updErr) {
      setError(`Gagal memperbarui data SDM: ${updErr.message}`);
      setSavingEdit(false);
      return;
    }

    // Perbarui penugasan jabatan/bagian aktif
    const activeAssign =
      selectedStaff.staff_assignments?.find((a) => a.is_active) ??
      selectedStaff.staff_assignments?.[0];

    if (editForm.position_id) {
      if (activeAssign) {
        await supabase
          .from("staff_assignments")
          .update({
            position_id: editForm.position_id,
            department_id: editForm.department_id || null,
          })
          .eq("id", activeAssign.id);
      } else {
        await supabase.from("staff_assignments").insert({
          staff_id: selectedStaff.id,
          position_id: editForm.position_id,
          department_id: editForm.department_id || null,
        });
      }
    }

    // Auto-sync ke akun profiles yang ditautkan
    if (editForm.profile_id) {
      await syncToLinkedProfile(editForm.profile_id, {
        full_name: payload.full_name,
        phone: payload.phone,
        photo_path: selectedStaff.photo_path,
        nip: payload.nip,
        gender: payload.gender,
        birth_place: payload.birth_place,
        birth_date: payload.birth_date,
        address: payload.address,
        education: payload.education,
        specialty: payload.specialty,
        join_year: payload.join_year,
        bio_notes: payload.bio_notes,
      });
    }

    setSavingEdit(false);
    setEditing(false);
    await loadData();
  };

  const handleDeleteStaff = async (id: string) => {
    if (!supabase) return;
    setDeletingId(id);
    setError(null);
    const { error: delErr } = await supabase.from("staff").delete().eq("id", id);
    setDeletingId(null);
    setConfirmDeleteId(null);
    if (delErr) {
      setError(`Gagal menghapus data SDM: ${delErr.message}`);
      return;
    }
    if (selectedStaff?.id === id) setSelectedStaff(null);
    await loadData();
  };

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return staff;
    return staff.filter((s) => {
      const assign = s.staff_assignments?.find((a) => a.is_active) ?? s.staff_assignments?.[0];
      return (
        s.full_name.toLowerCase().includes(q) ||
        s.nip.toLowerCase().includes(q) ||
        (s.specialty ?? "").toLowerCase().includes(q) ||
        (assign?.positions?.title ?? "").toLowerCase().includes(q) ||
        (assign?.departments?.name ?? "").toLowerCase().includes(q)
      );
    });
  }, [staff, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary font-heading">
            M10 • SDM & Kepengurusan
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Kartu identitas (ID Card) ustaz, pengurus, jabatan, dan sinkronisasi biodata otomatis.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-secondary text-white text-xs font-semibold hover:bg-secondary/90"
          >
            {showForm ? (
              <>
                <X className="w-4 h-4" />
                <span>Tutup</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                <span>Tambah SDM</span>
              </>
            )}
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Form Tambah SDM Baru dengan Auto-Fill */}
      {showForm && canManage && (
        <form
          onSubmit={handleCreateStaff}
          className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-primary font-heading">
              Tambah Kartu Identitas SDM Baru
            </h2>
          </div>

          {/* Fitur Isi Otomatis dari Akun Terdaftar */}
          <div className="rounded-xl bg-primary/5 border border-primary/15 p-3 space-y-1.5">
            <label className="text-[11px] font-semibold text-primary flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5" />
              Isi Otomatis & Tautkan dari Akun Terdaftar (Opsional)
            </label>
            <select
              value={selectedProfileId}
              onChange={(e) => void handleSelectAutoFillProfile(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
            >
              <option value="">— Pilih akun staf/pimpinan untuk isi otomatis —</option>
              {profileOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name} {p.email ? `(${p.email})` : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Foto ID Card */}
          <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="w-16 h-16 rounded-2xl bg-primary text-white flex items-center justify-center overflow-hidden shrink-0 border border-slate-200">
              {newPhotoPreview ? (
                <img
                  src={newPhotoPreview}
                  alt="Preview foto SDM"
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-7 h-7 opacity-70" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-primary cursor-pointer hover:bg-slate-100">
                <Camera className="w-3.5 h-3.5" />
                {newPhotoFile ? "Ganti Foto" : "Pilih Foto ID Card"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleNewPhotoChange}
                  className="hidden"
                />
              </label>
              <p className="text-[11px] text-slate-500 mt-1 truncate">
                {newPhotoFile
                  ? newPhotoFile.name
                  : inheritedPhotoPath
                  ? "Foto otomatis diambil dari akun terpilih"
                  : "Opsional — otomatis tersinkron ke profil akun"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={nip}
              onChange={(e) => setNip(e.target.value)}
              placeholder="NIP / Kode (mis. PPT-002) *"
              required
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            />
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nama Lengkap *"
              required
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            />
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="No. HP / WhatsApp"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            />
            <select
              value={positionId}
              onChange={(e) => setPositionId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            >
              {positions.map((p) => (
                <option key={p.id} value={p.id}>
                  Jabatan: {p.title}
                </option>
              ))}
            </select>
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  Bagian: {d.name}
                </option>
              ))}
            </select>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            >
              <option value="L">Laki-laki (Ustaz)</option>
              <option value="P">Perempuan (Ustazah)</option>
            </select>
            <input
              type="text"
              value={education}
              onChange={(e) => setEducation(e.target.value)}
              placeholder="Pendidikan / Alumnus"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            />
            <input
              type="text"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              placeholder="Bidang Ajar / Amanah"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            />
            <input
              type="number"
              value={joinYear}
              onChange={(e) => setJoinYear(e.target.value)}
              placeholder="Tahun Bergabung"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            />
          </div>

          <textarea
            rows={2}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Alamat lengkap..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
          />

          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary/90 disabled:opacity-60 inline-flex items-center gap-1.5"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Simpan ID Card SDM
          </button>
        </form>
      )}

      {/* Pencarian */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama ustaz/pengurus, NIP, jabatan, atau bidang..."
          className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs"
        />
      </div>

      {/* Grid ID Card SDM & Kepengurusan */}
      {loading ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-8 flex justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
        </div>
      ) : filteredStaff.length === 0 ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          Belum ada data SDM yang cocok.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredStaff.map((item) => {
            const assign =
              item.staff_assignments?.find((a) => a.is_active) ??
              item.staff_assignments?.[0];
            const photoUrl = item.photo_path ? photoUrls[item.photo_path] : null;
            const isDeleting = confirmDeleteId === item.id;

            return (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm hover:shadow-md transition flex flex-col justify-between"
              >
                {/* Header ID Card Navy + Aksen Gold */}
                <div className="bg-primary text-white px-4 py-2.5 flex items-center justify-between gap-2 border-b-2 border-accent">
                  <div className="flex items-center gap-2 min-w-0">
                    <BadgeCheck className="w-4 h-4 text-accent shrink-0" />
                    <span className="text-[11px] font-bold tracking-wider uppercase text-accent truncate">
                      ID CARD • {item.nip}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize shrink-0 ${
                      item.status === "aktif"
                        ? "bg-secondary text-white"
                        : "bg-slate-600 text-slate-200"
                    }`}
                  >
                    {item.status}
                  </span>
                </div>

                {/* Isi Kartu Identitas */}
                <div className="p-4 flex items-start gap-3.5">
                  <button
                    type="button"
                    onClick={() => openDetailModal(item)}
                    className="w-20 h-24 rounded-2xl bg-primary/10 text-primary font-bold text-lg flex items-center justify-center overflow-hidden shrink-0 border-2 border-primary/15 shadow-xs"
                    title="Lihat / edit biodata lengkap"
                  >
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt={item.full_name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{getInitials(item.full_name)}</span>
                    )}
                  </button>

                  <div className="flex-1 min-w-0 space-y-1">
                    <button
                      type="button"
                      onClick={() => openDetailModal(item)}
                      className="text-left group block w-full"
                    >
                      <h3 className="text-base font-bold text-primary font-heading group-hover:underline truncate">
                        {item.full_name}
                      </h3>
                    </button>

                    <p className="text-xs font-semibold text-secondary flex items-center gap-1 truncate">
                      <Briefcase className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {assign?.positions?.title || "Pengurus / Pengajar"}
                      </span>
                    </p>

                    {assign?.departments?.name && (
                      <p className="text-[11px] text-slate-600 flex items-center gap-1 truncate">
                        <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">{assign.departments.name}</span>
                      </p>
                    )}

                    {item.specialty && (
                      <p className="text-[11px] text-slate-600 flex items-center gap-1 truncate">
                        <GraduationCap className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">{item.specialty}</span>
                      </p>
                    )}

                    {item.phone && (
                      <p className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                        <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{item.phone}</span>
                      </p>
                    )}

                    {item.profile_id && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 mt-1">
                        <Link2 className="w-2.5 h-2.5" />
                        Tersinkron ke Akun
                      </span>
                    )}
                  </div>
                </div>

                {/* Footer Aksi Kartu */}
                <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openDetailModal(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-[11px] font-semibold text-primary"
                    >
                      <Edit3 className="w-3 h-3" />
                      Biodata & Edit
                    </button>

                    {canManage && (
                      <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[11px] font-semibold text-emerald-700 cursor-pointer">
                        {uploadingPhotoId === item.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Camera className="w-3 h-3" />
                        )}
                        <span>{uploadingPhotoId === item.id ? "Memasang..." : "Foto"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingPhotoId === item.id}
                          onChange={(e) => void handleQuickPhotoUpload(item, e)}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>

                  {canManage && (
                    <div>
                      {!isDeleting ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-red-600 hover:bg-red-50 border border-red-200"
                        >
                          <Trash2 className="w-3 h-3" />
                          Hapus
                        </button>
                      ) : (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => void handleDeleteStaff(item.id)}
                            className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-semibold"
                          >
                            {deletingId === item.id ? "..." : "Ya, Hapus"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-600"
                          >
                            Batal
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Detail & Pengeditan Lanjutan SDM */}
      {selectedStaff && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
            {/* Header Modal ala ID Card */}
            <div className="bg-primary text-white p-5 border-b-2 border-accent flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-20 h-24 rounded-2xl bg-white/10 text-white font-bold text-xl flex items-center justify-center overflow-hidden shrink-0 border-2 border-accent/60">
                  {selectedStaff.photo_path && photoUrls[selectedStaff.photo_path] ? (
                    <img
                      src={photoUrls[selectedStaff.photo_path]}
                      alt={selectedStaff.full_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{getInitials(selectedStaff.full_name)}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-accent">
                    KARTU IDENTITAS SDM • {selectedStaff.nip}
                  </p>
                  <h2 className="text-base font-bold font-heading mt-0.5 truncate">
                    {selectedStaff.full_name}
                  </h2>
                  <p className="text-xs text-slate-200 truncate">
                    {(selectedStaff.staff_assignments?.find((a) => a.is_active) ??
                      selectedStaff.staff_assignments?.[0])?.positions?.title ||
                      "Pengurus / Pengajar"}
                  </p>
                  <span
                    className={`inline-block mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                      selectedStaff.status === "aktif"
                        ? "bg-secondary text-white"
                        : "bg-slate-600 text-slate-200"
                    }`}
                  >
                    {selectedStaff.status}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedStaff(null)}
                className="p-2 rounded-xl text-white/80 hover:bg-white/10"
                aria-label="Tutup detail SDM"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {canManage && (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary text-white text-xs font-semibold cursor-pointer hover:bg-primary/90">
                    {uploadingPhotoId === selectedStaff.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Camera className="w-3.5 h-3.5" />
                    )}
                    {uploadingPhotoId === selectedStaff.id
                      ? "Mengunggah..."
                      : "Ubah / Unggah Foto"}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingPhotoId === selectedStaff.id}
                      onChange={(e) => void handleQuickPhotoUpload(selectedStaff, e)}
                      className="hidden"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => setEditing((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-primary hover:bg-slate-100"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    {editing ? "Batal Edit" : "Edit Biodata & Jabatan"}
                  </button>
                </div>
              )}

              {editing && canManage ? (
                <form onSubmit={handleSaveEdit} className="space-y-3 pt-2 border-t border-slate-100 text-xs">
                  <div className="rounded-xl bg-primary/5 border border-primary/15 p-3">
                    <label className="text-[11px] font-semibold text-primary block mb-1">
                      Tautkan & Sinkronkan Otomatis ke Akun
                    </label>
                    <select
                      value={editForm.profile_id}
                      onChange={(e) => setEditForm({ ...editForm, profile_id: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="">— Belum ditautkan ke akun —</option>
                      {profileOptions.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name} {p.email ? `(${p.email})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">NIP / Kode *</label>
                      <input
                        type="text"
                        required
                        value={editForm.nip}
                        onChange={(e) => setEditForm({ ...editForm, nip: e.target.value })}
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
                      <label className="text-[11px] font-semibold text-slate-600">Jabatan</label>
                      <select
                        value={editForm.position_id}
                        onChange={(e) => setEditForm({ ...editForm, position_id: e.target.value })}
                        className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 bg-white"
                      >
                        {positions.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">Bagian</label>
                      <select
                        value={editForm.department_id}
                        onChange={(e) =>
                          setEditForm({ ...editForm, department_id: e.target.value })
                        }
                        className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 bg-white"
                      >
                        <option value="">— Tanpa Bagian —</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">No. HP / WA</label>
                      <input
                        type="text"
                        value={editForm.phone}
                        onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                        className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">Status</label>
                      <select
                        value={editForm.status}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            status: e.target.value as "aktif" | "nonaktif",
                          })
                        }
                        className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 bg-white"
                      >
                        <option value="aktif">Aktif</option>
                        <option value="nonaktif">Nonaktif</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">Jenis Kelamin</label>
                      <select
                        value={editForm.gender}
                        onChange={(e) => setEditForm({ ...editForm, gender: e.target.value })}
                        className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 bg-white"
                      >
                        <option value="L">Laki-laki (Ustaz)</option>
                        <option value="P">Perempuan (Ustazah)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">Tahun Bergabung</label>
                      <input
                        type="number"
                        value={editForm.join_year}
                        onChange={(e) => setEditForm({ ...editForm, join_year: e.target.value })}
                        className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                      />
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
                      <label className="text-[11px] font-semibold text-slate-600">
                        Pendidikan / Alumnus
                      </label>
                      <input
                        type="text"
                        value={editForm.education}
                        onChange={(e) => setEditForm({ ...editForm, education: e.target.value })}
                        className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">
                        Bidang Ajar / Amanah
                      </label>
                      <input
                        type="text"
                        value={editForm.specialty}
                        onChange={(e) => setEditForm({ ...editForm, specialty: e.target.value })}
                        className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Alamat Lengkap</label>
                    <textarea
                      rows={2}
                      value={editForm.address}
                      onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Catatan</label>
                    <textarea
                      rows={2}
                      value={editForm.bio_notes}
                      onChange={(e) => setEditForm({ ...editForm, bio_notes: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="w-full py-2.5 rounded-xl bg-secondary text-white text-xs font-semibold hover:bg-secondary/90 disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
                  >
                    {savingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Simpan & Sinkronkan Otomatis
                  </button>
                </form>
              ) : (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2.5 bg-slate-50 rounded-2xl p-3.5 border border-slate-100">
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase font-semibold">Bagian</p>
                      <p className="font-medium text-slate-800">
                        {(selectedStaff.staff_assignments?.find((a) => a.is_active) ??
                          selectedStaff.staff_assignments?.[0])?.departments?.name || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase font-semibold">No. HP / WA</p>
                      <p className="font-medium text-slate-800">{selectedStaff.phone || "—"}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase font-semibold">Jenis Kelamin</p>
                      <p className="font-medium text-slate-800">
                        {selectedStaff.gender === "P"
                          ? "Perempuan (Ustazah)"
                          : selectedStaff.gender === "L"
                          ? "Laki-laki (Ustaz)"
                          : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase font-semibold">Tempat, Tgl Lahir</p>
                      <p className="font-medium text-slate-800">
                        {selectedStaff.birth_place || "—"}
                        {selectedStaff.birth_date ? `, ${selectedStaff.birth_date}` : ""}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase font-semibold">
                        Pendidikan / Alumnus
                      </p>
                      <p className="font-medium text-slate-800">{selectedStaff.education || "—"}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase font-semibold">
                        Bidang Ajar / Amanah
                      </p>
                      <p className="font-medium text-slate-800">{selectedStaff.specialty || "—"}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase font-semibold">Tahun Bergabung</p>
                      <p className="font-medium text-slate-800">{selectedStaff.join_year || "—"}</p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-100 p-3.5 space-y-2">
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase font-semibold flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> Alamat Lengkap
                      </p>
                      <p className="text-slate-700 mt-0.5">{selectedStaff.address || "—"}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase font-semibold">Catatan</p>
                      <p className="text-slate-700 mt-0.5">{selectedStaff.bio_notes || "—"}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
