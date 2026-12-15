export type RoleCode =
  | "pimpinan_pondok"
  | "admin_sekretariat"
  | "admin_it"
  | "bendahara"
  | "kepala_bagian"
  | "ustaz_pengurus"
  | "wali_santri";

export interface UserRoleItem {
  roleCode: RoleCode;
  roleName: string;
  departmentName: string | null;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  isActive: boolean;
  photoPath?: string | null;
  photoUrl?: string | null;
}
