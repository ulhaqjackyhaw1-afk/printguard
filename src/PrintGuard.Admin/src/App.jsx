import React, { useState, useEffect, useRef } from 'react';
import { 
  Printer, Users, Monitor, FileText, CheckCircle2, XCircle, 
  Clock, ShieldAlert, BarChart3, LogOut, Search,
  Download, Plus, RefreshCw, AlertTriangle, X, Pencil, Trash2, 
  Lock, Menu, ChevronRight, Filter, ShieldCheck, Activity,
  Server, Laptop, Info, ArrowUpRight, Check, AlertCircle
} from 'lucide-react';
import { api } from './services/api';

const EMPTY_USER_FORM = {
  fullName: '',
  username: '',
  password: '',
  employeeId: '',
  email: '',
  departmentId: 1,
  position: '',
  isActive: true
};

export default function App() {
  const [currentAdmin, setCurrentAdmin] = useState(() => api.getStoredAdmin());
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  const [activeTab, setActiveTab] = useState('dashboard');
  const [dashboardData, setDashboardData] = useState(null);
  const [users, setUsers] = useState([]);
  const [printers, setPrinters] = useState([]);
  const [computers, setComputers] = useState([]);
  const [printJobs, setPrintJobs] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isScanning, setIsScanning] = useState(false);

  // Mobile navigation state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Filters
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Add / Edit Employee Modal state
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState(null);
  const [userForm, setUserForm] = useState(EMPTY_USER_FORM);

  const firstInputRef = useRef(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Close mobile drawer on route change
  const navigateTab = (tabId) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  // Keyboard accessibility for modal (Escape key listener)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isUserModalOpen) {
        setIsUserModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isUserModalOpen]);

  // Autofocus first input when modal opens
  useEffect(() => {
    if (isUserModalOpen && firstInputRef.current) {
      setTimeout(() => firstInputRef.current?.focus(), 50);
    }
  }, [isUserModalOpen]);

  // Load initial data when logged in or tab changes
  useEffect(() => {
    if (currentAdmin) {
      loadData();
    }
  }, [activeTab, currentAdmin]);

  // Live search for users tab
  useEffect(() => {
    if (!currentAdmin || activeTab !== 'users') return;
    const timer = setTimeout(async () => {
      try {
        const u = await api.getUsers(searchQuery);
        setUsers(u);
      } catch (err) {
        console.error('Error fetching filtered users:', err);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const admin = await api.adminLogin(loginForm.username.trim(), loginForm.password);
      setCurrentAdmin(admin);
      setLoginForm({ username: '', password: '' });
      showToast(`Selamat datang kembali, ${admin.fullName || admin.username}!`);
    } catch (err) {
      setLoginError(err.message || 'Login gagal. Periksa username dan password.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    api.adminLogout();
    setCurrentAdmin(null);
    setActiveTab('dashboard');
    showToast('Sesi telah diakhiri.', 'info');
  };

  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'dashboard') {
        const d = await api.getDashboard();
        setDashboardData(d);
      } else if (activeTab === 'users') {
        const u = await api.getUsers(searchQuery);
        setUsers(u);
      } else if (activeTab === 'printers') {
        const p = await api.getPrinters();
        setPrinters(p);
      } else if (activeTab === 'computers') {
        const c = await api.getComputers();
        setComputers(c);
      } else if (activeTab === 'history') {
        const j = await api.getPrintHistory();
        setPrintJobs(j);
      } else if (activeTab === 'audit') {
        const a = await api.getAuditLogs();
        setAuditLogs(a);
      }
    } catch (err) {
      console.error('Error loading data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleScanPrinters = async () => {
    setIsScanning(true);
    try {
      const updated = await api.scanPrinters();
      if (updated && updated.length > 0) {
        setPrinters(updated);
        showToast(`Sinkronisasi berhasil! ${updated.length} printer fisik terhubung.`);
      } else {
        const p = await api.getPrinters();
        setPrinters(p);
        showToast('Sinkronisasi selesai. Daftar printer telah diperbarui.');
      }
    } catch (err) {
      showToast('Gagal memindai printer lokal.', 'error');
    } finally {
      setIsScanning(false);
    }
  };

  const openAddUserModal = () => {
    setEditingUser(null);
    setFormError('');
    setUserForm(EMPTY_USER_FORM);
    setIsUserModalOpen(true);
  };

  const openEditUserModal = (user) => {
    setEditingUser(user);
    setFormError('');
    setUserForm({
      fullName: user.fullName || '',
      username: user.username || '',
      password: '',
      employeeId: user.employeeId || '',
      email: user.email || '',
      departmentId: user.departmentId || 1,
      position: user.position || '',
      isActive: user.isActive ?? true
    });
    setIsUserModalOpen(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!userForm.fullName.trim() || (!editingUser && (!userForm.username.trim() || !userForm.password.trim()))) {
      setFormError('Nama lengkap, username, dan password wajib diisi.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingUser) {
        const updated = await api.updateUser(editingUser.id, {
          employeeId: userForm.employeeId.trim() || null,
          fullName: userForm.fullName.trim(),
          email: userForm.email.trim() || null,
          departmentId: Number(userForm.departmentId),
          position: userForm.position.trim() || null,
          isActive: userForm.isActive
        });

        if (userForm.password.trim()) {
          await api.resetUserPassword(editingUser.id, userForm.password);
        }

        setUsers(users.map(u => u.id === editingUser.id ? { ...u, ...updated } : u));
        setIsUserModalOpen(false);
        showToast(`Data ${updated.fullName} berhasil disimpan.`);
      } else {
        const newUser = await api.createUser({
          ...userForm,
          fullName: userForm.fullName.trim(),
          username: userForm.username.trim(),
          departmentId: Number(userForm.departmentId)
        });

        setUsers([newUser, ...users]);
        setIsUserModalOpen(false);
        setUserForm(EMPTY_USER_FORM);
        showToast(`Karyawan ${newUser.fullName} berhasil didaftarkan.`);
      }
    } catch (err) {
      setFormError(err.message || 'Gagal menyimpan data karyawan.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteUser = async (user) => {
    if (!window.confirm(`Hapus karyawan "${user.fullName}" (${user.username})? Tindakan ini tidak dapat dibatalkan.`)) {
      return;
    }
    try {
      await api.deleteUser(user.id);
      setUsers(users.filter(u => u.id !== user.id));
      showToast(`Karyawan ${user.fullName} telah dihapus.`);
    } catch (err) {
      showToast(err.message || 'Gagal menghapus karyawan.', 'error');
    }
  };

  const handleToggleStatus = async (user) => {
    const nextStatus = !user.isActive;
    try {
      await api.setUserStatus(user.id, nextStatus);
      setUsers(users.map(u => u.id === user.id ? { ...u, isActive: nextStatus } : u));
      showToast(`Status ${user.fullName} kini ${nextStatus ? 'Aktif' : 'Nonaktif'}.`);
    } catch (err) {
      showToast(err.message || 'Gagal mengubah status karyawan.', 'error');
    }
  };

  const exportHistoryCSV = () => {
    const csvEscape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = ["Job ID", "Tanggal & Waktu", "Nama Karyawan", "Departemen", "Komputer", "Nama Dokumen", "Printer", "Halaman", "Salinan", "Mode Warna", "Status"];
    const rows = printJobs.map(j => [
      j.serverJobId,
      new Date(j.submittedAt).toLocaleString('id-ID'),
      j.userName || 'Unauthenticated',
      j.departmentName || '-',
      j.computerHostname || '-',
      j.documentName || '',
      j.printerName || '',
      j.totalPages,
      j.copies,
      j.colorMode,
      j.status
    ].map(csvEscape));

    const csvContent = '\uFEFF' + [headers.map(csvEscape).join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `printguard-logs-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Ekspor CSV riwayat cetak selesai.');
  };

  // Filtered views
  const filteredUsers = users.filter(u => {
    if (departmentFilter !== 'ALL' && u.department !== departmentFilter) return false;
    return true;
  });

  const filteredHistory = printJobs.filter(j => {
    if (statusFilter !== 'ALL' && j.status !== statusFilter) return false;
    return true;
  });

  // Login View
  if (!currentAdmin) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-white rounded-xl border border-slate-200 shadow-elevated p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm">
              <Printer className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-bold text-slate-900 text-lg leading-tight tracking-tight">PrintGuard</h1>
              <p className="text-xs text-slate-500 font-medium">Enterprise Spooler Console</p>
            </div>
          </div>

          <div className="mb-6">
            <h2 className="text-base font-semibold text-slate-900">Masuk Administrator</h2>
            <p className="text-xs text-slate-500 mt-0.5">Kelola otorisasi cetak dan perangkat jaringan kantor.</p>
          </div>

          {loginError && (
            <div role="alert" className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="login-username" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Username Admin
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                placeholder="admin"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-transparent transition"
                value={loginForm.username}
                onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                required
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kata Sandi
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="Password administrator"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-transparent transition"
                value={loginForm.password}
                onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                required
              />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full min-h-[44px] py-2 px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-lg shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              {loginLoading ? 'Memverifikasi...' : 'Masuk ke Dashboard'}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-100 text-center">
            <span className="text-[11px] text-slate-400">PrintGuard Agent &amp; Queue Infrastructure</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">
      {/* Toast Notification */}
      {toast && (
        <div 
          role="status"
          aria-live="polite"
          className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-lg shadow-elevated flex items-center gap-2.5 text-xs font-medium border animate-in fade-in slide-in-from-top-2 duration-200 ${
            toast.type === 'error' 
              ? 'bg-red-50 text-red-800 border-red-200' 
              : toast.type === 'info'
              ? 'bg-slate-800 text-white border-slate-700'
              : 'bg-emerald-50 text-emerald-900 border-emerald-200'
          }`}
        >
          {toast.type === 'error' ? (
            <XCircle className="w-4 h-4 text-red-600 shrink-0" />
          ) : toast.type === 'info' ? (
            <Info className="w-4 h-4 text-slate-300 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
          <span>{toast.message}</span>
          <button 
            onClick={() => setToast(null)}
            className="ml-2 text-slate-400 hover:text-slate-600 p-0.5 rounded"
            aria-label="Tutup pemberitahuan"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/40 z-30 lg:hidden backdrop-blur-xs transition-opacity"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Navigation */}
      <aside 
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col justify-between transform transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          {/* Logo & Header */}
          <div className="h-16 flex items-center justify-between px-6 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-xs">
                <Printer className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <span className="font-bold text-slate-900 text-sm tracking-tight block leading-none">PrintGuard</span>
                <span className="text-[10px] text-slate-500 font-medium">Enterprise Central</span>
              </div>
            </div>
            <button 
              onClick={() => setMobileMenuOpen(false)} 
              className="lg:hidden p-1.5 text-slate-400 hover:text-slate-700 rounded-lg min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Tutup menu navigasi"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Nav List */}
          <nav className="p-3 space-y-1">
            <NavItem 
              icon={<BarChart3 className="w-4 h-4" />} 
              label="Ringkasan" 
              active={activeTab === 'dashboard'} 
              onClick={() => navigateTab('dashboard')} 
            />
            <NavItem 
              icon={<Users className="w-4 h-4" />} 
              label="Daftar Karyawan" 
              active={activeTab === 'users'} 
              onClick={() => navigateTab('users')} 
              badge={users.length > 0 ? users.length : null}
            />
            <NavItem 
              icon={<Printer className="w-4 h-4" />} 
              label="Printer Terhubung" 
              active={activeTab === 'printers'} 
              onClick={() => navigateTab('printers')} 
              badge={printers.length > 0 ? printers.length : null}
            />
            <NavItem 
              icon={<Monitor className="w-4 h-4" />} 
              label="Komputer Endpoint" 
              active={activeTab === 'computers'} 
              onClick={() => navigateTab('computers')} 
              badge={computers.length > 0 ? computers.length : null}
            />
            <NavItem 
              icon={<FileText className="w-4 h-4" />} 
              label="Riwayat Cetak" 
              active={activeTab === 'history'} 
              onClick={() => navigateTab('history')} 
            />
            <NavItem 
              icon={<ShieldAlert className="w-4 h-4" />} 
              label="Log Audit Sistem" 
              active={activeTab === 'audit'} 
              onClick={() => navigateTab('audit')} 
            />
          </nav>
        </div>

        {/* User Footer Profile */}
        <div className="p-3 border-t border-slate-100">
          <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-100">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-semibold flex items-center justify-center text-xs shrink-0">
                {(currentAdmin.fullName || currentAdmin.username || 'AD').slice(0, 2).toUpperCase()}
              </div>
              <div className="truncate">
                <p className="text-xs font-semibold text-slate-800 truncate">{currentAdmin.fullName || currentAdmin.username}</p>
                <p className="text-[10px] text-slate-500 truncate">{currentAdmin.role || 'ADMIN'}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="Keluar akun"
              className="text-slate-400 hover:text-red-600 p-2 rounded-lg hover:bg-white transition min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Keluar dari akun admin"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header Bar */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 sm:px-6 z-10 shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Buka menu navigasi"
              aria-expanded={mobileMenuOpen}
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                {activeTab === 'dashboard' && 'Ringkasan Operasional'}
                {activeTab === 'users' && 'Manajemen Karyawan'}
                {activeTab === 'printers' && 'Printer Fisik & Jaringan'}
                {activeTab === 'computers' && 'Komputer Client'}
                {activeTab === 'history' && 'Antrean & Riwayat Cetak'}
                {activeTab === 'audit' && 'Audit Keamanan & Aktivitas'}
              </h2>
              <p className="hidden sm:block text-[11px] text-slate-500">
                PrintGuard Central Spooler Manager
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* System Status Pill */}
            <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-[11px] font-medium text-emerald-800">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Daemon Spooler Aktif</span>
            </div>

            <button 
              onClick={loadData}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 active:bg-slate-100 border border-slate-200 rounded-lg transition min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              title="Perbarui data dari server"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${loading ? 'animate-spin text-blue-600' : ''}`} />
              <span className="hidden sm:inline">Segarkan</span>
            </button>
          </div>
        </header>

        {/* Scrollable Main Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 custom-scrollbar">
          {/* TAB 1: DASHBOARD OVERVIEW */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6 max-w-7xl mx-auto">
              {loading && !dashboardData ? (
                <DashboardSkeleton />
              ) : dashboardData ? (
                <>
                  {/* System Operational Banner */}
                  <div className="p-4 sm:p-5 rounded-card bg-white border border-slate-200 shadow-subtle flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="p-2.5 rounded-lg bg-blue-50 text-blue-700 shrink-0">
                        <Activity className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">PrintGuard Print Queue Active</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Semua permintaan cetak dari workstation ditahan sementara di memori hingga diverifikasi identitas karyawan.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 text-xs">
                      <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
                        <span className="text-slate-500">Total Tugas Cetak: </span>
                        <span className="font-bold text-slate-900 font-mono">{dashboardData.totalPrintJobs || 0}</span>
                      </div>
                    </div>
                  </div>

                  {/* 4 Stat Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <MetricCard 
                      title="Total Karyawan" 
                      value={dashboardData.totalEmployees} 
                      subtext="Karyawan terdaftar aktif" 
                      icon={<Users className="w-5 h-5 text-blue-700" />} 
                      iconBg="bg-blue-50 border border-blue-100"
                    />
                    <MetricCard 
                      title="Printer Terdaftar" 
                      value={dashboardData.totalPrinters} 
                      subtext="Printer lokal & jaringan" 
                      icon={<Printer className="w-5 h-5 text-indigo-700" />} 
                      iconBg="bg-indigo-50 border border-indigo-100"
                    />
                    <MetricCard 
                      title="Komputer Terhubung" 
                      value={dashboardData.onlineComputers} 
                      subtext="Heartbeat aktif < 5 menit" 
                      icon={<Monitor className="w-5 h-5 text-emerald-700" />} 
                      iconBg="bg-emerald-50 border border-emerald-100"
                    />
                    <MetricCard 
                      title="Halaman Tercetak" 
                      value={dashboardData.totalPrintedPages.toLocaleString('id-ID')} 
                      subtext={`${dashboardData.colorPages} Warna / ${dashboardData.monochromePages} Hitam Putih`} 
                      icon={<FileText className="w-5 h-5 text-amber-700" />} 
                      iconBg="bg-amber-50 border border-amber-100"
                    />
                  </div>

                  {/* Activity & Toner Breakdown */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Activity Chart */}
                    <div className="lg:col-span-2 bg-white p-5 sm:p-6 rounded-card border border-slate-200 shadow-subtle flex flex-col justify-between">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
                        <div>
                          <h3 className="font-bold text-slate-900 text-sm">Volume Cetak 7 Hari Terakhir</h3>
                          <p className="text-xs text-slate-500">Jumlah lembar halaman dokumen yang berhasil dicetak</p>
                        </div>
                        <span className="text-[11px] font-semibold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-md self-start sm:self-auto">
                          Statistik Mingguan
                        </span>
                      </div>

                      {/* Bar Visualization */}
                      <div className="h-44 flex items-end gap-2 sm:gap-4 pt-6 border-b border-slate-100">
                        {dashboardData.dailyActivity && dashboardData.dailyActivity.map((day, idx) => {
                          const maxPages = Math.max(...dashboardData.dailyActivity.map(d => d.totalPages), 10);
                          const heightPct = Math.max(Math.round((day.totalPages / maxPages) * 100), 8);
                          return (
                            <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 group relative">
                              <span className="text-[10px] text-slate-600 font-mono opacity-0 group-hover:opacity-100 transition absolute -top-5 bg-slate-900 text-white px-1.5 py-0.5 rounded shadow">
                                {day.totalPages} hlm
                              </span>
                              <div 
                                className="w-full bg-blue-600 group-hover:bg-blue-700 rounded-t transition-all duration-150 cursor-pointer"
                                style={{ height: `${heightPct}%` }}
                                tabIndex={0}
                                aria-label={`${day.date}: ${day.totalPages} halaman`}
                              />
                              <span className="text-[10px] text-slate-500 font-medium">
                                {day.date.slice(5)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Toner Ratio Card */}
                    <div className="bg-white p-5 sm:p-6 rounded-card border border-slate-200 shadow-subtle flex flex-col justify-between">
                      <div>
                        <h3 className="font-bold text-slate-900 text-sm mb-1">Distribusi Warna vs Monokrom</h3>
                        <p className="text-xs text-slate-500 mb-6">Rasio pemakaian toner cetak kantor</p>

                        <div className="space-y-4">
                          <div>
                            <div className="flex justify-between text-xs font-medium mb-1.5">
                              <span className="text-slate-700">Hitam &amp; Putih (Monokrom)</span>
                              <span className="font-bold text-slate-900 font-mono">
                                {dashboardData.totalPrintedPages > 0 
                                  ? Math.round((dashboardData.monochromePages / dashboardData.totalPrintedPages) * 100) 
                                  : 0}%
                              </span>
                            </div>
                            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                              <div 
                                className="bg-slate-700 h-full rounded-full transition-all duration-300"
                                style={{ 
                                  width: `${dashboardData.totalPrintedPages > 0 
                                    ? (dashboardData.monochromePages / dashboardData.totalPrintedPages) * 100 
                                    : 0}%` 
                                }}
                              />
                            </div>
                          </div>

                          <div>
                            <div className="flex justify-between text-xs font-medium mb-1.5">
                              <span className="text-slate-700">Warna (Color)</span>
                              <span className="font-bold text-slate-900 font-mono">
                                {dashboardData.totalPrintedPages > 0 
                                  ? Math.round((dashboardData.colorPages / dashboardData.totalPrintedPages) * 100) 
                                  : 0}%
                              </span>
                            </div>
                            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                              <div 
                                className="bg-blue-600 h-full rounded-full transition-all duration-300"
                                style={{ 
                                  width: `${dashboardData.totalPrintedPages > 0 
                                    ? (dashboardData.colorPages / dashboardData.totalPrintedPages) * 100 
                                    : 0}%` 
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-600 mt-6 flex items-start gap-2">
                        <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                        <span>Kebijakan otorisasi login karyawan menghemat hingga 30% pengeluaran kertas yang tidak diambil di tray printer.</span>
                      </div>
                    </div>
                  </div>

                  {/* Leaderboards */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Top Employees */}
                    <div className="bg-white p-5 sm:p-6 rounded-card border border-slate-200 shadow-subtle">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="font-bold text-slate-900 text-sm">Karyawan Volume Tertinggi</h3>
                        <span className="text-[11px] text-slate-500 font-medium">Bulan Ini</span>
                      </div>

                      <div className="space-y-2.5">
                        {dashboardData.topEmployees.length === 0 ? (
                          <div className="text-center py-6 text-slate-400 text-xs">Belum ada riwayat cetak selesai.</div>
                        ) : (
                          dashboardData.topEmployees.map((emp, i) => (
                            <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100 hover:border-slate-200 transition">
                              <div className="flex items-center gap-3">
                                <span className="w-6 h-6 rounded-md bg-white border border-slate-200 text-slate-700 font-bold flex items-center justify-center text-xs shadow-2xs">
                                  {i + 1}
                                </span>
                                <div>
                                  <p className="text-xs font-bold text-slate-900">{emp.fullName}</p>
                                  <p className="text-[11px] text-slate-500">{emp.department}</p>
                                </div>
                              </div>
                              <div className="text-right">
                                <p className="text-xs font-bold text-slate-900 font-mono">{emp.totalPages} hlm</p>
                                <p className="text-[10px] text-slate-400 font-mono">{emp.totalJobs} tugas</p>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Most Used Printers */}
                    <div className="bg-white p-5 sm:p-6 rounded-card border border-slate-200 shadow-subtle">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="font-bold text-slate-900 text-sm">Printer Paling Aktif</h3>
                        <span className="text-[11px] text-slate-500 font-medium">Beban Kerja</span>
                      </div>

                      <div className="space-y-2.5">
                        {dashboardData.mostUsedPrinters.map((prn, i) => (
                          <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100 hover:border-slate-200 transition">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-600 shadow-2xs">
                                <Printer className="w-4 h-4" />
                              </div>
                              <div>
                                <p className="text-xs font-bold text-slate-900">{prn.printerName}</p>
                                <p className="text-[10px] text-emerald-700 font-medium">Status Siap (Online)</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-xs font-bold text-slate-900 font-mono">{prn.totalPages} hlm</p>
                              <p className="text-[10px] text-slate-400 font-mono">{prn.totalJobs} tugas</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          )}

          {/* TAB 2: EMPLOYEES MANAGEMENT */}
          {activeTab === 'users' && (
            <div className="bg-white rounded-card border border-slate-200 shadow-subtle max-w-7xl mx-auto overflow-hidden">
              {/* Header Action Bar */}
              <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 max-w-lg">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input 
                      type="text" 
                      placeholder="Cari nama atau username..." 
                      className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {searchQuery && (
                      <button 
                        onClick={() => setSearchQuery('')}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 text-xs"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <select
                    value={departmentFilter}
                    onChange={(e) => setDepartmentFilter(e.target.value)}
                    className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition"
                    aria-label="Filter berdasarkan departemen"
                  >
                    <option value="ALL">Semua Departemen</option>
                    <option value="Information Technology">Information Technology</option>
                    <option value="Finance & Accounting">Finance & Accounting</option>
                    <option value="Human Resources">Human Resources</option>
                    <option value="Operations">Operations</option>
                  </select>
                </div>

                <button 
                  onClick={openAddUserModal}
                  className="flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-lg shadow-sm transition min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Karyawan
                </button>
              </div>

              {/* Responsive Table */}
              <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th scope="col" className="px-6 py-3.5">Karyawan</th>
                      <th scope="col" className="px-6 py-3.5">Username</th>
                      <th scope="col" className="px-6 py-3.5">Departemen</th>
                      <th scope="col" className="px-6 py-3.5">Jabatan</th>
                      <th scope="col" className="px-6 py-3.5">Status Akun</th>
                      <th scope="col" className="px-6 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loading && users.length === 0 ? (
                      <TableSkeleton rows={5} cols={6} />
                    ) : filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="px-6 py-12 text-center">
                          <div className="flex flex-col items-center justify-center text-slate-400">
                            <Users className="w-8 h-8 mb-2 stroke-1" />
                            <p className="text-xs font-semibold text-slate-600">Tidak ada data karyawan ditemukan</p>
                            <p className="text-[11px] text-slate-400 mt-0.5">Ubah kata kunci pencarian atau tambah karyawan baru.</p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-6 py-3.5">
                            <div className="font-semibold text-slate-900">{u.fullName}</div>
                            <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                              {u.employeeId || 'Tanpa NIP'} {u.email ? `• ${u.email}` : ''}
                            </div>
                          </td>
                          <td className="px-6 py-3.5 font-mono text-slate-700">{u.username}</td>
                          <td className="px-6 py-3.5 text-slate-700">{u.department || 'Belum Ditetapkan'}</td>
                          <td className="px-6 py-3.5 text-slate-600">{u.position || '-'}</td>
                          <td className="px-6 py-3.5">
                            <button 
                              onClick={() => handleToggleStatus(u)}
                              className={`px-2.5 py-1 rounded-md text-[10px] font-bold tracking-wide transition border ${
                                u.isActive 
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100' 
                                  : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                              }`}
                              title="Klik untuk mengubah status aktif"
                            >
                              {u.isActive ? 'AKTIF' : 'NONAKTIF'}
                            </button>
                          </td>
                          <td className="px-6 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => openEditUserModal(u)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 active:bg-blue-100 rounded-md transition"
                                title="Ubah profil karyawan"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                Ubah
                              </button>
                              <button
                                onClick={() => handleDeleteUser(u)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 active:bg-red-100 rounded-md transition"
                                title="Hapus karyawan"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Hapus
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: PRINTERS */}
          {activeTab === 'printers' && (
            <div className="bg-white rounded-card border border-slate-200 shadow-subtle max-w-7xl mx-auto overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Printer Terdaftar di Spooler</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {printers.length} printer fisik &amp; virtual terdeteksi di server cetak lokal
                  </p>
                </div>
                <button 
                  onClick={handleScanPrinters}
                  disabled={isScanning}
                  className="flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 active:bg-blue-200 border border-blue-200 rounded-lg transition min-h-[40px]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                  {isScanning ? 'Memindai Spooler...' : 'Scan &amp; Sinkronisasi Printer Lokal'}
                </button>
              </div>

              <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th scope="col" className="px-6 py-3.5">Nama Printer</th>
                      <th scope="col" className="px-6 py-3.5">Model Hardware</th>
                      <th scope="col" className="px-6 py-3.5">IP / Port</th>
                      <th scope="col" className="px-6 py-3.5">Lokasi Fisik</th>
                      <th scope="col" className="px-6 py-3.5">Print Server</th>
                      <th scope="col" className="px-6 py-3.5">Volume Cetak</th>
                      <th scope="col" className="px-6 py-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loading && printers.length === 0 ? (
                      <TableSkeleton rows={4} cols={7} />
                    ) : printers.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="px-6 py-12 text-center text-slate-400">
                          Tidak ada printer yang terdeteksi. Silakan klik tombol Scan Printer Lokal.
                        </td>
                      </tr>
                    ) : (
                      printers.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-6 py-3.5">
                            <div className="font-bold text-slate-900 flex items-center gap-2">
                              <Printer className="w-4 h-4 text-blue-600 shrink-0" />
                              <span>{p.name}</span>
                            </div>
                          </td>
                          <td className="px-6 py-3.5 text-slate-600">{p.model || 'Generic Spooler'}</td>
                          <td className="px-6 py-3.5 font-mono text-slate-700">{p.ipAddress || '-'}</td>
                          <td className="px-6 py-3.5 text-slate-600">{p.location || 'Local Workstation'}</td>
                          <td className="px-6 py-3.5 font-mono text-slate-500">{p.printerServer || 'localhost'}</td>
                          <td className="px-6 py-3.5 text-slate-700 font-mono">
                            {p.totalPages || 0} hlm ({p.totalJobs || 0} tugas)
                          </td>
                          <td className="px-6 py-3.5">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              ONLINE
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: COMPUTERS */}
          {activeTab === 'computers' && (
            <div className="bg-white rounded-card border border-slate-200 shadow-subtle max-w-7xl mx-auto overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-sm">Komputer Karyawan Terdaftar</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Workstation yang terpasang PrintGuard.Service dan UI otorisasi
                </p>
              </div>

              <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th scope="col" className="px-6 py-3.5">Hostname</th>
                      <th scope="col" className="px-6 py-3.5">Alamat IP</th>
                      <th scope="col" className="px-6 py-3.5">Versi Sistem Operasi</th>
                      <th scope="col" className="px-6 py-3.5">Versi Agent</th>
                      <th scope="col" className="px-6 py-3.5">Aktivitas Terakhir</th>
                      <th scope="col" className="px-6 py-3.5">Status Heartbeat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loading && computers.length === 0 ? (
                      <TableSkeleton rows={4} cols={6} />
                    ) : computers.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="px-6 py-12 text-center text-slate-400">
                          Belum ada komputer workstation yang mengirimkan heartbeat ke server.
                        </td>
                      </tr>
                    ) : (
                      computers.map((c) => (
                        <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-6 py-3.5 font-bold text-slate-900 flex items-center gap-2">
                            <Laptop className="w-4 h-4 text-slate-500 shrink-0" />
                            <span>{c.hostname}</span>
                          </td>
                          <td className="px-6 py-3.5 font-mono text-slate-700">{c.ipAddress}</td>
                          <td className="px-6 py-3.5 text-slate-600">{c.windowsVersion}</td>
                          <td className="px-6 py-3.5 font-mono text-slate-700">v{c.agentVersion}</td>
                          <td className="px-6 py-3.5 text-slate-500">
                            {c.lastSeenAt ? new Date(c.lastSeenAt).toLocaleString('id-ID') : '-'}
                          </td>
                          <td className="px-6 py-3.5">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                              c.status === 'ONLINE' 
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}>
                              {c.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: PRINT HISTORY */}
          {activeTab === 'history' && (
            <div className="bg-white rounded-card border border-slate-200 shadow-subtle max-w-7xl mx-auto overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">Riwayat &amp; Antrean Cetak</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Audit log dari seluruh dokumen yang diproses spooler</p>
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    aria-label="Filter status cetak"
                  >
                    <option value="ALL">Semua Status</option>
                    <option value="COMPLETED">COMPLETED (Selesai)</option>
                    <option value="AUTHORIZED">AUTHORIZED (Diverifikasi)</option>
                    <option value="HELD">HELD (Tertahan)</option>
                    <option value="DENIED">DENIED (Ditolak)</option>
                  </select>
                </div>

                <button 
                  onClick={exportHistoryCSV}
                  className="flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 active:bg-slate-100 border border-slate-200 rounded-lg transition min-h-[40px] shadow-2xs"
                >
                  <Download className="w-3.5 h-3.5 text-slate-500" />
                  Ekspor CSV
                </button>
              </div>

              <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th scope="col" className="px-6 py-3.5">ID Job</th>
                      <th scope="col" className="px-6 py-3.5">Waktu</th>
                      <th scope="col" className="px-6 py-3.5">Karyawan</th>
                      <th scope="col" className="px-6 py-3.5">Nama Dokumen</th>
                      <th scope="col" className="px-6 py-3.5">Printer</th>
                      <th scope="col" className="px-6 py-3.5">Lembar</th>
                      <th scope="col" className="px-6 py-3.5">Warna</th>
                      <th scope="col" className="px-6 py-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loading && printJobs.length === 0 ? (
                      <TableSkeleton rows={5} cols={8} />
                    ) : filteredHistory.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="px-6 py-12 text-center text-slate-400">
                          Belum ada catatan aktivitas cetak.
                        </td>
                      </tr>
                    ) : (
                      filteredHistory.map((j) => (
                        <tr key={j.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-6 py-3.5 font-mono text-slate-600 font-medium">{j.serverJobId}</td>
                          <td className="px-6 py-3.5 text-slate-500">
                            {new Date(j.submittedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </td>
                          <td className="px-6 py-3.5">
                            <div className="font-semibold text-slate-900">{j.userName || 'Unauthenticated'}</div>
                            <div className="text-[11px] text-slate-500">{j.departmentName || j.computerHostname}</div>
                          </td>
                          <td className="px-6 py-3.5 font-medium text-slate-800 max-w-xs truncate" title={j.documentName}>
                            {j.documentName}
                          </td>
                          <td className="px-6 py-3.5 text-slate-600">{j.printerName}</td>
                          <td className="px-6 py-3.5 text-slate-700 font-mono">
                            {j.totalPages}p x {j.copies}
                          </td>
                          <td className="px-6 py-3.5">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                              j.colorMode === 'COLOR' 
                                ? 'bg-indigo-50 text-indigo-700 border-indigo-200' 
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}>
                              {j.colorMode}
                            </span>
                          </td>
                          <td className="px-6 py-3.5">
                            <StatusBadge status={j.status} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 6: AUDIT LOGS */}
          {activeTab === 'audit' && (
            <div className="bg-white rounded-card border border-slate-200 shadow-subtle max-w-7xl mx-auto overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-sm">Log Audit Sistem &amp; Keamanan</h3>
                <p className="text-xs text-slate-500 mt-0.5">Catatan jejak aktivitas otorisasi dan konfigurasi</p>
              </div>

              <div className="divide-y divide-slate-100">
                {loading && auditLogs.length === 0 ? (
                  <div className="p-6 space-y-3">
                    {[1, 2, 3].map(i => (
                      <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : auditLogs.length === 0 ? (
                  <div className="p-12 text-center text-slate-400 text-xs">Belum ada riwayat log audit.</div>
                ) : (
                  auditLogs.map((log) => (
                    <div key={log.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/70 transition-colors text-xs">
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                          {log.adminName ? 'AD' : 'EM'}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-900">{log.action}</span>
                            <span className="text-slate-300">•</span>
                            <span className="text-slate-700">{log.description}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1 font-mono">
                            Aktor: {log.adminName || log.userName || 'Sistem'} | Target: {log.entityType} ({log.entityId || '-'})
                          </div>
                        </div>
                      </div>
                      <span className="text-slate-500 font-mono text-[11px] sm:self-center shrink-0">
                        {new Date(log.createdAt).toLocaleString('id-ID')}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Add / Edit Employee Modal Dialog */}
      {isUserModalOpen && (
        <div 
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-employee-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsUserModalOpen(false);
          }}
        >
          <div className="bg-white rounded-xl shadow-modal w-full max-w-md overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150 my-8">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center font-bold">
                  <Users className="w-4 h-4" />
                </div>
                <h3 id="modal-employee-title" className="font-bold text-slate-900 text-sm">
                  {editingUser ? `Edit Data: ${editingUser.fullName}` : 'Tambah Karyawan Baru'}
                </h3>
              </div>
              <button 
                onClick={() => setIsUserModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 min-h-[36px] min-w-[36px] flex items-center justify-center transition"
                aria-label="Tutup dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="p-6 space-y-4">
              {formError && (
                <div role="alert" className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="user-fullname" className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Lengkap <span className="text-red-500">*</span>
                  </label>
                  <input 
                    id="user-fullname"
                    ref={firstInputRef}
                    type="text" 
                    placeholder="Contoh: Rian Pratama"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    value={userForm.fullName}
                    onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="user-username" className="block text-xs font-semibold text-slate-700 mb-1">
                    Username Login <span className="text-red-500">*</span>
                  </label>
                  <input 
                    id="user-username"
                    type="text" 
                    placeholder="rian.pratama"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono disabled:bg-slate-100 disabled:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    value={userForm.username}
                    onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
                    disabled={!!editingUser}
                    required={!editingUser}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="user-password" className="block text-xs font-semibold text-slate-700 mb-1">
                    {editingUser ? 'Reset Kata Sandi' : 'Kata Sandi *'}
                  </label>
                  <input 
                    id="user-password"
                    type="password" 
                    placeholder={editingUser ? 'Kosongkan jika tetap' : 'Min. 6 karakter'}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    value={userForm.password}
                    onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                    required={!editingUser}
                  />
                </div>
                <div>
                  <label htmlFor="user-employeeid" className="block text-xs font-semibold text-slate-700 mb-1">
                    NIP / ID Karyawan
                  </label>
                  <input 
                    id="user-employeeid"
                    type="text" 
                    placeholder="EMP-005"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    value={userForm.employeeId}
                    onChange={(e) => setUserForm({ ...userForm, employeeId: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="user-email" className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Perusahaan
                </label>
                <input 
                  id="user-email"
                  type="email" 
                  placeholder="rian.pratama@company.local"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="user-dept" className="block text-xs font-semibold text-slate-700 mb-1">
                    Departemen
                  </label>
                  <select 
                    id="user-dept"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    value={userForm.departmentId}
                    onChange={(e) => setUserForm({ ...userForm, departmentId: Number(e.target.value) })}
                  >
                    <option value={1}>Information Technology</option>
                    <option value={2}>Finance &amp; Accounting</option>
                    <option value={3}>Human Resources</option>
                    <option value={4}>Operations</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="user-position" className="block text-xs font-semibold text-slate-700 mb-1">
                    Jabatan
                  </label>
                  <input 
                    id="user-position"
                    type="text" 
                    placeholder="Staff IT / Analis"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    value={userForm.position}
                    onChange={(e) => setUserForm({ ...userForm, position: e.target.value })}
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsUserModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 active:bg-slate-200 rounded-lg transition min-h-[40px]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-lg shadow-sm transition disabled:opacity-60 disabled:cursor-not-allowed min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                >
                  {isSubmitting ? 'Menyimpan...' : editingUser ? 'Simpan Perubahan' : 'Simpan Karyawan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// Subcomponents with accessibility and antislop compliance

function NavItem({ icon, label, active, onClick, badge }) {
  return (
    <button 
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
        active 
          ? 'bg-blue-50 text-blue-800 font-semibold border-l-4 border-blue-600 rounded-l-none' 
          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
      }`}
    >
      <div className="flex items-center gap-3">
        <span className={active ? 'text-blue-700' : 'text-slate-500'}>{icon}</span>
        <span>{label}</span>
      </div>
      {badge !== null && badge !== undefined && (
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold ${
          active ? 'bg-blue-200 text-blue-900' : 'bg-slate-100 text-slate-600'
        }`}>
          {badge}
        </span>
      )}
    </button>
  );
}

function MetricCard({ title, value, subtext, icon, iconBg }) {
  return (
    <div className="bg-white p-5 rounded-card border border-slate-200 shadow-subtle flex items-start justify-between">
      <div>
        <p className="text-xs font-medium text-slate-500 mb-1">{title}</p>
        <p className="text-2xl font-bold text-slate-900 font-mono tracking-tight">{value}</p>
        <p className="text-[11px] text-slate-500 mt-1">{subtext}</p>
      </div>
      <div className={`w-10 h-10 rounded-lg ${iconBg} flex items-center justify-center shrink-0`}>
        {icon}
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  let badgeStyle = "bg-slate-100 text-slate-700 border-slate-200";
  if (status === 'COMPLETED') badgeStyle = "bg-emerald-50 text-emerald-800 border-emerald-200";
  if (status === 'AUTHORIZED') badgeStyle = "bg-blue-50 text-blue-800 border-blue-200";
  if (status === 'HELD') badgeStyle = "bg-amber-50 text-amber-800 border-amber-200";
  if (status === 'DENIED' || status === 'FAILED') badgeStyle = "bg-red-50 text-red-800 border-red-200";

  return (
    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wide border ${badgeStyle}`}>
      {status}
    </span>
  );
}

function TableSkeleton({ rows = 4, cols = 6 }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rIdx) => (
        <tr key={rIdx} className="animate-pulse">
          {Array.from({ length: cols }).map((_, cIdx) => (
            <td key={cIdx} className="px-6 py-4">
              <div className="h-4 bg-slate-200 rounded w-3/4" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-20 bg-slate-200 rounded-card" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="h-24 bg-slate-200 rounded-card" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 h-64 bg-slate-200 rounded-card" />
        <div className="h-64 bg-slate-200 rounded-card" />
      </div>
    </div>
  );
}
