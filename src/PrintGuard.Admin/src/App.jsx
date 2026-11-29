import React, { useState, useEffect } from 'react';
import { 
  Printer, Users, Monitor, FileText, CheckCircle2, XCircle, 
  Clock, ShieldAlert, BarChart3, Settings, LogOut, Search,
  Download, Plus, RefreshCw, AlertTriangle, X, Pencil, Trash2, Lock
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

  // Add / Edit Employee Modal state
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [successToast, setSuccessToast] = useState('');
  const [userForm, setUserForm] = useState(EMPTY_USER_FORM);

  const showToast = (message) => {
    setSuccessToast(message);
    setTimeout(() => setSuccessToast(''), 4000);
  };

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
      const u = await api.getUsers(searchQuery);
      setUsers(u);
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
    } finally {
      setLoading(false);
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

    if (!userForm.fullName || (!editingUser && (!userForm.username || !userForm.password))) {
      setFormError('Nama lengkap, username, dan password wajib diisi.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingUser) {
        const updated = await api.updateUser(editingUser.id, {
          employeeId: userForm.employeeId || null,
          fullName: userForm.fullName,
          email: userForm.email || null,
          departmentId: Number(userForm.departmentId),
          position: userForm.position || null,
          isActive: userForm.isActive
        });

        if (userForm.password.trim()) {
          await api.resetUserPassword(editingUser.id, userForm.password);
        }

        setUsers(users.map(u => u.id === editingUser.id ? updated : u));
        setIsUserModalOpen(false);
        showToast(`Data ${updated.fullName} berhasil diperbarui!`);
      } else {
        const newUser = await api.createUser({
          ...userForm,
          departmentId: Number(userForm.departmentId)
        });

        setUsers([newUser, ...users]);
        setIsUserModalOpen(false);
        setUserForm(EMPTY_USER_FORM);
        showToast(`Karyawan ${newUser.fullName} berhasil ditambahkan!`);
      }
    } catch (err) {
      setFormError(err.message || 'Gagal menyimpan data karyawan.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteUser = async (user) => {
    if (!window.confirm(`Hapus karyawan "${user.fullName}" (${user.username})?`)) {
      return;
    }
    try {
      await api.deleteUser(user.id);
      setUsers(users.filter(u => u.id !== user.id));
      showToast(`Karyawan ${user.fullName} berhasil dihapus.`);
    } catch (err) {
      alert(err.message || 'Gagal menghapus karyawan.');
    }
  };

  const handleToggleStatus = async (user) => {
    const nextStatus = !user.isActive;
    try {
      await api.setUserStatus(user.id, nextStatus);
      setUsers(users.map(u => u.id === user.id ? { ...u, isActive: nextStatus } : u));
      showToast(`Status ${user.fullName} diubah menjadi ${nextStatus ? 'ACTIVE' : 'INACTIVE'}`);
    } catch (err) {
      alert(err.message || 'Gagal mengubah status karyawan.');
    }
  };

  const exportHistoryCSV = () => {
    const csvEscape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = ["Job ID", "Date", "Employee", "Department", "Computer", "Document", "Printer", "Pages", "Copies", "Color Mode", "Status"];
    const rows = printJobs.map(j => [
      j.serverJobId,
      new Date(j.submittedAt).toLocaleString(),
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
    link.setAttribute("download", `printguard-history-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!currentAdmin) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-lg p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-slate-900 text-lg leading-none">PrintGuard</h1>
              <p className="text-[11px] text-slate-500 mt-1">Admin Console Login</p>
            </div>
          </div>

          {loginError && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg text-xs">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Username Admin</label>
              <input
                type="text"
                placeholder="admin"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                value={loginForm.username}
                onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                placeholder="••••••••"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                value={loginForm.password}
                onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                required
              />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Lock className="w-3.5 h-3.5" />
              {loginLoading ? 'Memverifikasi...' : 'Masuk ke Admin Console'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#F8FAFC]">
      {/* Toast Notification */}
      {successToast && (
        <div className="fixed top-5 right-5 z-50 bg-emerald-600 text-white px-4 py-2.5 rounded-lg shadow-lg flex items-center gap-2 text-xs font-semibold animate-bounce">
          <CheckCircle2 className="w-4 h-4" />
          {successToast}
        </div>
      )}

      {/* Sidebar Navigation */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col justify-between">
        <div>
          {/* Logo */}
          <div className="h-16 flex items-center px-6 border-b border-slate-100 gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm shadow-blue-500/30">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-slate-900 text-lg leading-tight">PrintGuard</h1>
              <span className="text-[11px] font-medium text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">Central Admin</span>
            </div>
          </div>

          {/* Navigation Items */}
          <nav className="p-4 space-y-1">
            <NavItem 
              icon={<BarChart3 className="w-4 h-4"/>} 
              label="Overview" 
              active={activeTab === 'dashboard'} 
              onClick={() => setActiveTab('dashboard')} 
            />
            <NavItem 
              icon={<Users className="w-4 h-4"/>} 
              label="Employees" 
              active={activeTab === 'users'} 
              onClick={() => setActiveTab('users')} 
            />
            <NavItem 
              icon={<Printer className="w-4 h-4"/>} 
              label="Printers" 
              active={activeTab === 'printers'} 
              onClick={() => setActiveTab('printers')} 
            />
            <NavItem 
              icon={<Monitor className="w-4 h-4"/>} 
              label="Computers" 
              active={activeTab === 'computers'} 
              onClick={() => setActiveTab('computers')} 
            />
            <NavItem 
              icon={<FileText className="w-4 h-4"/>} 
              label="Print History" 
              active={activeTab === 'history'} 
              onClick={() => setActiveTab('history')} 
            />
            <NavItem 
              icon={<ShieldAlert className="w-4 h-4"/>} 
              label="Audit Logs" 
              active={activeTab === 'audit'} 
              onClick={() => setActiveTab('audit')} 
            />
          </nav>
        </div>

        {/* User Footer */}
        <div className="p-4 border-t border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-xs uppercase">
              {(currentAdmin.fullName || currentAdmin.username || 'AD').slice(0, 2)}
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-800">{currentAdmin.fullName || currentAdmin.username}</p>
              <p className="text-[10px] text-slate-400">{currentAdmin.role || 'ADMIN'} • {currentAdmin.username}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            title="Logout"
            className="text-slate-400 hover:text-red-500 p-1.5 rounded-md hover:bg-red-50 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8">
          <div>
            <h2 className="text-xl font-bold text-slate-800 capitalize">
              {activeTab === 'dashboard' ? 'Dashboard Overview' : activeTab}
            </h2>
            <p className="text-xs text-slate-500">Print Management, Employee Authentication & Monitoring System</p>
          </div>

          <div className="flex items-center gap-3">
            <button 
              onClick={loadData}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </header>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-8">
          {activeTab === 'dashboard' && dashboardData && (
            <div className="space-y-6">
              {/* Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard 
                  title="Total Employees" 
                  value={dashboardData.totalEmployees} 
                  subtext="Registered in company" 
                  icon={<Users className="w-5 h-5 text-blue-600" />} 
                  bg="bg-blue-50"
                />
                <StatCard 
                  title="Active Printers" 
                  value={dashboardData.totalPrinters} 
                  subtext="Centralized network spoolers" 
                  icon={<Printer className="w-5 h-5 text-indigo-600" />} 
                  bg="bg-indigo-50"
                />
                <StatCard 
                  title="Online Computers" 
                  value={dashboardData.onlineComputers} 
                  subtext="Heartbeat active (5m)" 
                  icon={<Monitor className="w-5 h-5 text-emerald-600" />} 
                  bg="bg-emerald-50"
                />
                <StatCard 
                  title="Total Printed Pages" 
                  value={dashboardData.totalPrintedPages.toLocaleString()} 
                  subtext={`${dashboardData.colorPages} Color / ${dashboardData.monochromePages} Mono`} 
                  icon={<FileText className="w-5 h-5 text-amber-600" />} 
                  bg="bg-amber-50"
                />
              </div>

              {/* Analytics & Ranking Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Daily Activity Chart Card */}
                <div className="lg:col-span-2 bg-white p-6 rounded-card border border-slate-200 shadow-sm">
                  <div className="flex justify-between items-center mb-6">
                    <div>
                      <h3 className="font-bold text-slate-800 text-sm">Printing Activity (Last 7 Days)</h3>
                      <p className="text-xs text-slate-400">Total volume of print jobs released</p>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 bg-blue-50 text-blue-600 rounded-full">Weekly Trend</span>
                  </div>

                  <div className="h-48 flex items-end gap-4 pt-4 border-b border-slate-100">
                    {dashboardData.dailyActivity.map((d, i) => (
                      <div key={i} className="flex-1 flex flex-col items-center gap-2 group">
                        <span className="text-[10px] text-slate-400 opacity-0 group-hover:opacity-100 transition font-medium">{d.totalPages}p</span>
                        <div 
                          className="w-full bg-blue-500 group-hover:bg-blue-600 rounded-t transition"
                          style={{ height: `${(d.totalPages / 1100) * 140}px` }}
                        ></div>
                        <span className="text-[10px] text-slate-500 font-medium">{d.date.slice(5)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Color vs Mono Distribution */}
                <div className="bg-white p-6 rounded-card border border-slate-200 shadow-sm flex flex-col justify-between">
                  <div>
                    <h3 className="font-bold text-slate-800 text-sm mb-1">Color vs Monochrome</h3>
                    <p className="text-xs text-slate-400 mb-6">Ratio of physical toner consumption</p>

                    <div className="space-y-4">
                      <div>
                        <div className="flex justify-between text-xs font-medium mb-1">
                          <span className="text-slate-600">Black & White (Mono)</span>
                          <span className="font-bold text-slate-900">{dashboardData.totalPrintedPages > 0 ? Math.round((dashboardData.monochromePages / dashboardData.totalPrintedPages) * 100) : 0}%</span>
                        </div>
                        <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="bg-slate-700 h-full rounded-full" style={{ width: `${dashboardData.totalPrintedPages > 0 ? (dashboardData.monochromePages / dashboardData.totalPrintedPages) * 100 : 0}%` }}></div>
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-xs font-medium mb-1">
                          <span className="text-slate-600">Color Printing</span>
                          <span className="font-bold text-slate-900">{dashboardData.totalPrintedPages > 0 ? Math.round((dashboardData.colorPages / dashboardData.totalPrintedPages) * 100) : 0}%</span>
                        </div>
                        <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="bg-blue-500 h-full rounded-full" style={{ width: `${dashboardData.totalPrintedPages > 0 ? (dashboardData.colorPages / dashboardData.totalPrintedPages) * 100 : 0}%` }}></div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 bg-blue-50/50 rounded-lg border border-blue-100 text-[11px] text-blue-700 mt-6">
                    💡 Tip: Requiring authorization on color printers reduces non-essential printing costs by ~34%.
                  </div>
                </div>
              </div>

              {/* Leaderboards */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Top Employees */}
                <div className="bg-white p-6 rounded-card border border-slate-200 shadow-sm">
                  <h3 className="font-bold text-slate-800 text-sm mb-4">Top Printing Employees</h3>
                  <div className="space-y-3">
                    {dashboardData.topEmployees.length === 0 ? (
                      <p className="text-xs text-slate-400 py-4 text-center">Belum ada riwayat cetak selesai.</p>
                    ) : (
                      dashboardData.topEmployees.map((emp, i) => (
                        <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
                          <div className="flex items-center gap-3">
                            <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-600 font-bold flex items-center justify-center text-xs">
                              {i + 1}
                            </div>
                            <div>
                              <p className="text-xs font-bold text-slate-800">{emp.fullName}</p>
                              <p className="text-[10px] text-slate-500">{emp.department}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-xs font-bold text-slate-900">{emp.totalPages} pages</p>
                            <p className="text-[10px] text-slate-400">{emp.totalJobs} jobs</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Most Used Printers */}
                <div className="bg-white p-6 rounded-card border border-slate-200 shadow-sm">
                  <h3 className="font-bold text-slate-800 text-sm mb-4">Most Used Printers</h3>
                  <div className="space-y-3">
                    {dashboardData.mostUsedPrinters.map((prn, i) => (
                      <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
                        <div className="flex items-center gap-3">
                          <Printer className="w-5 h-5 text-slate-500" />
                          <div>
                            <p className="text-xs font-bold text-slate-800">{prn.printerName}</p>
                            <p className="text-[10px] text-emerald-600 font-medium">Status: Normal</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-bold text-slate-900">{prn.totalPages} pages</p>
                          <p className="text-[10px] text-slate-400">{prn.totalJobs} total jobs</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Employees Tab */}
          {activeTab === 'users' && (
            <div className="bg-white rounded-card border border-slate-200 shadow-sm">
              <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                <div className="relative w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input 
                    type="text" 
                    placeholder="Search employee name or username..." 
                    className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <button 
                  onClick={openAddUserModal}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Employee
                </button>
              </div>

              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="px-6 py-3">Employee</th>
                    <th className="px-6 py-3">Username</th>
                    <th className="px-6 py-3">Department</th>
                    <th className="px-6 py-3">Position</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/50">
                      <td className="px-6 py-3.5">
                        <div className="font-semibold text-slate-800">{u.fullName}</div>
                        <div className="text-[10px] text-slate-400">{u.employeeId || 'No ID'} • {u.email || '-'}</div>
                      </td>
                      <td className="px-6 py-3.5 font-mono text-slate-600">{u.username}</td>
                      <td className="px-6 py-3.5 text-slate-700">{u.department || 'Unassigned'}</td>
                      <td className="px-6 py-3.5 text-slate-500">{u.position || '-'}</td>
                      <td className="px-6 py-3.5">
                        <button 
                          onClick={() => handleToggleStatus(u)}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition hover:opacity-80 ${u.isActive ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' : 'bg-red-50 text-red-600 border border-red-200'}`}
                          title="Klik untuk mengubah status aktif/nonaktif"
                        >
                          {u.isActive ? 'ACTIVE' : 'INACTIVE'}
                        </button>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => openEditUserModal(u)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-blue-600 hover:bg-blue-50 rounded transition"
                            title="Edit karyawan"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            onClick={() => handleToggleStatus(u)}
                            className="px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 rounded transition"
                          >
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            onClick={() => handleDeleteUser(u)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50 rounded transition"
                            title="Hapus karyawan"
                          >
                            <Trash2 className="w-3 h-3" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Printers Tab */}
          {activeTab === 'printers' && (
            <div className="bg-white rounded-card border border-slate-200 shadow-sm">
              <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-800 text-sm">Managed Central Printers</h3>
                  <span className="text-xs text-slate-400">Total {printers.length} registered network devices</span>
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={async () => {
                      setLoading(true);
                      try {
                        const updated = await api.scanPrinters();
                        if (updated.length > 0) {
                          setPrinters(updated);
                          setSuccessToast(`Sinkronisasi sukses! ${updated.length} printer fisik/lokal terdeteksi.`);
                        } else {
                          const p = await api.getPrinters();
                          setPrinters(p);
                        }
                      } finally {
                        setLoading(false);
                        setTimeout(() => setSuccessToast(''), 4000);
                      }
                    }}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Scan &amp; Sync Local Printers
                  </button>
                </div>
              </div>

              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="px-6 py-3">Printer Name</th>
                    <th className="px-6 py-3">Model</th>
                    <th className="px-6 py-3">IP Address</th>
                    <th className="px-6 py-3">Location</th>
                    <th className="px-6 py-3">Print Server</th>
                    <th className="px-6 py-3">Volume</th>
                    <th className="px-6 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {printers.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/50">
                      <td className="px-6 py-3.5 font-bold text-slate-800 flex items-center gap-2">
                        <Printer className="w-4 h-4 text-blue-600" />
                        {p.name}
                      </td>
                      <td className="px-6 py-3.5 text-slate-600">{p.model}</td>
                      <td className="px-6 py-3.5 font-mono text-slate-700">{p.ipAddress}</td>
                      <td className="px-6 py-3.5 text-slate-500">{p.location}</td>
                      <td className="px-6 py-3.5 font-mono text-slate-500">{p.printerServer}</td>
                      <td className="px-6 py-3.5 text-slate-700">{p.totalPages || 0} pages ({p.totalJobs || 0} jobs)</td>
                      <td className="px-6 py-3.5">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-600">
                          ONLINE
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Computers Tab */}
          {activeTab === 'computers' && (
            <div className="bg-white rounded-card border border-slate-200 shadow-sm">
              <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-800 text-sm">Registered Client PCs</h3>
                  <p className="text-xs text-slate-400">Endpoints equipped with PrintGuard.Service & UI</p>
                </div>
              </div>

              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="px-6 py-3">Hostname</th>
                    <th className="px-6 py-3">IP Address</th>
                    <th className="px-6 py-3">OS Version</th>
                    <th className="px-6 py-3">Agent</th>
                    <th className="px-6 py-3">Last Seen</th>
                    <th className="px-6 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {computers.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/50">
                      <td className="px-6 py-3.5 font-bold text-slate-800 flex items-center gap-2">
                        <Monitor className="w-4 h-4 text-slate-500" />
                        {c.hostname}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-slate-600">{c.ipAddress}</td>
                      <td className="px-6 py-3.5 text-slate-500">{c.windowsVersion}</td>
                      <td className="px-6 py-3.5 text-slate-600">v{c.agentVersion}</td>
                      <td className="px-6 py-3.5 text-slate-500">{new Date(c.lastSeenAt).toLocaleString()}</td>
                      <td className="px-6 py-3.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${c.status === 'ONLINE' ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-600'}`}>
                          {c.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Print History Tab */}
          {activeTab === 'history' && (
            <div className="bg-white rounded-card border border-slate-200 shadow-sm">
              <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-800 text-sm">Print Activity Logs</h3>
                  <p className="text-xs text-slate-400">Complete audit trail of all held and released documents</p>
                </div>
                <button 
                  onClick={exportHistoryCSV}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export to CSV
                </button>
              </div>

              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="px-6 py-3">Job ID</th>
                    <th className="px-6 py-3">Time</th>
                    <th className="px-6 py-3">Employee</th>
                    <th className="px-6 py-3">Document</th>
                    <th className="px-6 py-3">Printer</th>
                    <th className="px-6 py-3">Pages</th>
                    <th className="px-6 py-3">Mode</th>
                    <th className="px-6 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {printJobs.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="px-6 py-8 text-center text-slate-400">Belum ada aktivitas cetak.</td>
                    </tr>
                  ) : (
                    printJobs.map((j) => (
                      <tr key={j.id} className="hover:bg-slate-50/50">
                        <td className="px-6 py-3.5 font-mono text-slate-600">{j.serverJobId}</td>
                        <td className="px-6 py-3.5 text-slate-500">{new Date(j.submittedAt).toLocaleTimeString()}</td>
                        <td className="px-6 py-3.5">
                          <div className="font-semibold text-slate-800">{j.userName || 'Unauthenticated'}</div>
                          <div className="text-[10px] text-slate-400">{j.departmentName || j.computerHostname}</div>
                        </td>
                        <td className="px-6 py-3.5 font-medium text-slate-700 max-w-xs truncate" title={j.documentName}>
                          {j.documentName}
                        </td>
                        <td className="px-6 py-3.5 text-slate-600">{j.printerName}</td>
                        <td className="px-6 py-3.5 text-slate-700">{j.totalPages}p × {j.copies}</td>
                        <td className="px-6 py-3.5">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${j.colorMode === 'COLOR' ? 'bg-purple-50 text-purple-600' : 'bg-slate-100 text-slate-600'}`}>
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
          )}

          {/* Audit Logs Tab */}
          {activeTab === 'audit' && (
            <div className="bg-white rounded-card border border-slate-200 shadow-sm">
              <div className="p-5 border-b border-slate-100">
                <h3 className="font-bold text-slate-800 text-sm">System & Administrative Audit Logs</h3>
                <p className="text-xs text-slate-400">Security events and configuration modifications</p>
              </div>

              <div className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <div key={log.id} className="p-4 flex items-center justify-between hover:bg-slate-50/50 text-xs">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-bold">
                        {log.adminName ? 'AD' : 'EM'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-800">{log.action}</span>
                          <span className="text-slate-400">•</span>
                          <span className="text-slate-600">{log.description}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Actor: {log.adminName || log.userName || 'System'} • Target: {log.entityType} ({log.entityId || '-'})
                        </div>
                      </div>
                    </div>
                    <span className="text-slate-400 font-mono text-[11px]">{new Date(log.createdAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Add / Edit Employee Modal */}
      {isUserModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                  <Users className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-slate-800 text-sm">
                  {editingUser ? `Edit Karyawan: ${editingUser.fullName}` : 'Tambah Karyawan Baru'}
                </h3>
              </div>
              <button 
                onClick={() => setIsUserModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg text-xs">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap *</label>
                  <input 
                    type="text" 
                    placeholder="Contoh: Rian Pratama"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                    value={userForm.fullName}
                    onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Username *</label>
                  <input 
                    type="text" 
                    placeholder="rian.pratama"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 font-mono disabled:bg-slate-50 disabled:text-slate-400"
                    value={userForm.username}
                    onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
                    disabled={!!editingUser}
                    required={!editingUser}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {editingUser ? 'Password Baru (Opsional)' : 'Password *'}
                  </label>
                  <input 
                    type="password" 
                    placeholder={editingUser ? 'Kosongkan jika tetap' : 'Min. 6 karakter'}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                    value={userForm.password}
                    onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                    required={!editingUser}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NIP / ID Karyawan</label>
                  <input 
                    type="text" 
                    placeholder="EMP-005"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 font-mono"
                    value={userForm.employeeId}
                    onChange={(e) => setUserForm({ ...userForm, employeeId: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Perusahaan</label>
                <input 
                  type="email" 
                  placeholder="rian.pratama@company.local"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Departemen</label>
                  <select 
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                    value={userForm.departmentId}
                    onChange={(e) => setUserForm({ ...userForm, departmentId: Number(e.target.value) })}
                  >
                    <option value={1}>Information Technology</option>
                    <option value={2}>Finance & Accounting</option>
                    <option value={3}>Human Resources</option>
                    <option value={4}>Operations</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Posisi / Jabatan</label>
                  <input 
                    type="text" 
                    placeholder="Staff IT / Analis"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                    value={userForm.position}
                    onChange={(e) => setUserForm({ ...userForm, position: e.target.value })}
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsUserModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition disabled:opacity-50"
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

function NavItem({ icon, label, active, onClick }) {
  return (
    <button 
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition ${
        active 
          ? 'bg-blue-50 text-blue-600 shadow-sm' 
          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function StatCard({ title, value, subtext, icon, bg }) {
  return (
    <div className="bg-white p-5 rounded-card border border-slate-200 shadow-sm flex items-center justify-between">
      <div>
        <p className="text-xs font-medium text-slate-500 mb-1">{title}</p>
        <p className="text-2xl font-bold text-slate-900 leading-tight">{value}</p>
        <p className="text-[11px] text-slate-400 mt-1">{subtext}</p>
      </div>
      <div className={`w-12 h-12 rounded-xl ${bg} flex items-center justify-center`}>
        {icon}
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  let style = "bg-slate-100 text-slate-700";
  if (status === 'COMPLETED') style = "bg-emerald-50 text-emerald-700 border border-emerald-200";
  if (status === 'AUTHORIZED') style = "bg-blue-50 text-blue-700 border border-blue-200";
  if (status === 'HELD') style = "bg-amber-50 text-amber-700 border border-amber-200";
  if (status === 'DENIED' || status === 'FAILED') style = "bg-red-50 text-red-700 border border-red-200";

  return (
    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${style}`}>
      {status}
    </span>
  );
}
