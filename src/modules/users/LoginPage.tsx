import { useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
  Phone,
  AlertTriangle,
  ArrowLeft,
} from "lucide-react";
import { useAuth } from "./AuthContext";
import { supabase } from "../../lib/supabase";

export function LoginPage() {
  const {
    user,
    loading,
    isConfigured,
    signIn,
    isPasswordRecovery,
    clearPasswordRecovery,
  } = useAuth();

  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const [showPassword, setShowPassword] = useState(false);

  // State Login
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // State Register
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [registerAs, setRegisterAs] = useState<"wali_santri" | "pengurus">(
    "wali_santri"
  );

  // State Lupa Kata Sandi & Reset
  const [forgotEmail, setForgotEmail] = useState("");
  const [newRecoveryPassword, setNewRecoveryPassword] = useState("");

  if (!loading && user && !isPasswordRecovery) {
    return <Navigate to="/" replace />;
  }

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);

    const { error } = await signIn(email, password);
    if (error) {
      setErrorMsg(error);
    }
    setSubmitting(false);
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!supabase) {
      setErrorMsg("Konfigurasi Supabase belum tersedia.");
      return;
    }

    setSubmitting(true);
    const { data, error } = await supabase.auth.signUp({
      email: regEmail.trim(),
      password: regPassword,
      options: {
        data: {
          full_name: regName.trim(),
          phone: regPhone.trim(),
          register_as: registerAs,
        },
      },
    });

    if (error) {
      setErrorMsg(error.message);
      setSubmitting(false);
      return;
    }

    if (data.session) {
      setSubmitting(false);
      return;
    }

    setSuccessMsg(
      registerAs === "wali_santri"
        ? "Pendaftaran Wali Santri berhasil. Silakan masuk menggunakan email dan kata sandi Anda."
        : "Pendaftaran berhasil. Silakan masuk dan hubungi Pimpinan / Admin IT untuk penetapan jabatan."
    );
    setMode("login");
    setEmail(regEmail.trim());
    setPassword("");
    setSubmitting(false);
  };

  const handleForgotPassword = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!supabase) {
      setErrorMsg("Konfigurasi Supabase belum tersedia.");
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.auth.resetPasswordForEmail(
      forgotEmail.trim(),
      {
        redirectTo: `${window.location.origin}/login`,
      }
    );

    if (error) {
      setErrorMsg(error.message);
      setSubmitting(false);
      return;
    }

    setSuccessMsg(
      "Link pemulihan kata sandi telah dikirim ke email Anda. Silakan periksa kotak masuk atau folder spam."
    );
    setSubmitting(false);
  };

  const handleUpdateRecoveredPassword = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!supabase) return;
    setSubmitting(true);

    const { error } = await supabase.auth.updateUser({
      password: newRecoveryPassword,
    });

    if (error) {
      setErrorMsg(error.message);
      setSubmitting(false);
      return;
    }

    clearPasswordRecovery();
    setSubmitting(false);
  };

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-surface rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
        {/* Header Kartu */}
        <div className="bg-primary px-6 py-5 text-white flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
              Sistem Manajemen Terpadu
            </p>
            <h1 className="text-xl font-bold font-heading mt-0.5">
              PESANTREN OS
            </h1>
          </div>
          <img src="/icons/icon.svg" alt="PESANTREN OS" className="w-11 h-11 rounded-2xl object-cover shrink-0 ring-1 ring-white/15" />
        </div>

        <div className="p-6 space-y-5">
          {!isConfigured && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-start gap-2.5 text-xs text-amber-800">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Supabase belum dikonfigurasi. Periksa environment variables
                aplikasi.
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800">
              {successMsg}
            </div>
          )}

          {isPasswordRecovery ? (
            <form onSubmit={handleUpdateRecoveredPassword} className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-primary font-heading">
                  Buat Kata Sandi Baru
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Masukkan kata sandi baru untuk akun Anda.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Kata Sandi Baru * (min. 6 karakter)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={newRecoveryPassword}
                    onChange={(e) => setNewRecoveryPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full rounded-xl border border-slate-200 pl-10 pr-10 py-2.5 text-sm focus:outline-none focus:border-secondary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-secondary text-white py-2.5 text-sm font-semibold hover:bg-secondary/90 disabled:opacity-60 transition"
              >
                {submitting ? "Menyimpan..." : "Simpan Kata Sandi Baru"}
              </button>
            </form>
          ) : (
            <>
              {/* Switcher Masuk / Daftar */}
              {mode !== "forgot" && (
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-canvas border border-slate-200">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setErrorMsg(null);
                    }}
                    className={`py-2 rounded-lg text-xs font-semibold transition ${
                      mode === "login"
                        ? "bg-surface text-primary shadow-sm"
                        : "text-slate-500 hover:text-primary"
                    }`}
                  >
                    Masuk
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("register");
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className={`py-2 rounded-lg text-xs font-semibold transition ${
                      mode === "register"
                        ? "bg-surface text-primary shadow-sm"
                        : "text-slate-500 hover:text-primary"
                    }`}
                  >
                    Daftar Akun
                  </button>
                </div>
              )}

              {mode === "login" && (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-primary font-heading">
                      Masuk ke Akun Anda
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Gunakan email dan kata sandi yang terdaftar di pesantren.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@pesantren.id"
                        className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:border-secondary"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-slate-700">
                        Kata Sandi
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setMode("forgot");
                          setForgotEmail(email);
                          setErrorMsg(null);
                          setSuccessMsg(null);
                        }}
                        className="text-[11px] font-semibold text-secondary hover:underline"
                      >
                        Lupa kata sandi?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-xl border border-slate-200 pl-10 pr-10 py-2.5 text-sm focus:outline-none focus:border-secondary"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !isConfigured}
                    className="w-full rounded-xl bg-secondary text-white py-2.5 text-sm font-semibold hover:bg-secondary/90 disabled:opacity-60 transition"
                  >
                    {submitting ? "Memproses..." : "Masuk"}
                  </button>
                </form>
              )}

              {mode === "register" && (
                <form onSubmit={handleRegister} className="space-y-3.5">
                  <div>
                    <h2 className="text-base font-bold text-primary font-heading">
                      Buat Akun Baru
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Untuk Wali Santri (Orang Tua) maupun Pengurus Pesantren.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Daftar Sebagai
                    </label>
                    <select
                      value={registerAs}
                      onChange={(e) =>
                        setRegisterAs(
                          e.target.value as "wali_santri" | "pengurus"
                        )
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:outline-none focus:border-secondary"
                    >
                      <option value="wali_santri">
                        Orang Tua / Wali Santri
                      </option>
                      <option value="pengurus">
                        Pengurus / Ustaz / Staf
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nama Lengkap *
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder="Nama lengkap Anda"
                        className="w-full rounded-xl border border-slate-200 pl-10 pr-3 py-2 text-xs focus:outline-none focus:border-secondary"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Email *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="email@contoh.com"
                        className="w-full rounded-xl border border-slate-200 pl-10 pr-3 py-2 text-xs focus:outline-none focus:border-secondary"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      No. HP / WhatsApp
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="0812..."
                        className="w-full rounded-xl border border-slate-200 pl-10 pr-3 py-2 text-xs focus:outline-none focus:border-secondary"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Kata Sandi * (min. 6 karakter)
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={6}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="w-full rounded-xl border border-slate-200 pl-10 pr-10 py-2 text-xs focus:outline-none focus:border-secondary"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !isConfigured}
                    className="w-full rounded-xl bg-primary text-white py-2.5 text-sm font-semibold hover:bg-primary/90 disabled:opacity-60 transition"
                  >
                    {submitting ? "Mendaftarkan..." : "Daftar Sekarang"}
                  </button>
                </form>
              )}

              {mode === "forgot" && (
                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-primary"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Kembali ke Login
                  </button>

                  <div>
                    <h2 className="text-base font-bold text-primary font-heading">
                      Lupa Kata Sandi
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Masukkan email akun Anda untuk menerima link reset kata
                      sandi, atau hubungi Admin IT pesantren.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Email Terdaftar
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="nama@pesantren.id"
                        className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:border-secondary"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !isConfigured}
                    className="w-full rounded-xl bg-secondary text-white py-2.5 text-sm font-semibold hover:bg-secondary/90 disabled:opacity-60 transition"
                  >
                    {submitting ? "Mengirim..." : "Kirim Link Reset"}
                  </button>
                </form>
              )}
            </>
          )}
        </div>

        <footer className="mt-5 text-center text-[11px] text-slate-500 leading-relaxed">
          <p>
            &copy; 2026 <strong className="text-primary">PESANTREN OS</strong> &bull; Hak Cipta Dilindungi
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            Dikembangkan untuk Pesantren &bull; All Rights Reserved
          </p>
        </footer>
      </div>
    </div>
  );
}
