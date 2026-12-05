import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from 'context/AuthContext';
import {
  LayoutDashboard, BookOpen, Users, ClipboardList,
  BarChart2, LogOut, GraduationCap, FileText,
  School, CheckSquare, Calendar, Library, ShieldCheck
} from 'lucide-react';
import toast from 'react-hot-toast';
import API from 'utils/api';

const NAV_CONFIG = {
  admin: [
    { to: '/admin/dashboard',     label: 'Dashboard',     Icon: LayoutDashboard },
    { to: '/admin/institutions',  label: 'Institutions',  Icon: School },
    { to: '/admin/teachers',      label: 'Teachers',      Icon: Users },
    { to: '/admin/students',      label: 'Students',      Icon: GraduationCap },
    { to: '/admin/exams',         label: 'Exams',         Icon: ClipboardList },
  ],
  teacher: [
    { to: '/teacher/dashboard',   label: 'Dashboard',     Icon: LayoutDashboard },
    { to: '/teacher/classes',     label: 'Classes',       Icon: Users },
    { to: '/teacher/subjects',    label: 'Subjects',      Icon: BookOpen },
    { to: '/teacher/students',    label: 'My Students',   Icon: GraduationCap },
    { to: '/teacher/questions',   label: 'Question Bank', Icon: Library },
    { to: '/teacher/exams',       label: 'Exams',         Icon: ClipboardList },
    { to: '/teacher/evaluation',  label: 'Evaluation',    Icon: CheckSquare },
    { to: '/teacher/analytics',   label: 'Analytics',     Icon: BarChart2 },
  ],
  student: [
    { to: '/student/dashboard',   label: 'Dashboard',     Icon: LayoutDashboard },
    { to: '/student/enter-exam',  label: 'Enter Exam',    Icon: FileText },
    { to: '/student/results',     label: 'My Results',    Icon: BarChart2 },
  ],
};

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const navItems = NAV_CONFIG[user?.role] || [];
  const [institutionLogo, setInstitutionLogo] = useState(null);
  const [institutionName, setInstitutionName] = useState('ExamFlow');

  useEffect(() => {
    if (!user) return;
    if (user.institution_id) {
      // Teacher or Student — fetch their specific institution
      API.get(`/admin/institutions/${user.institution_id}/public`)
        .then(r => {
          setInstitutionLogo(r.data.logo_url || null);
          setInstitutionName(r.data.name || 'ExamFlow');
        }).catch(() => {});
    } else if (user.role === 'admin') {
      // Admin — show first institution if exists
      API.get('/admin/institutions')
        .then(r => {
          if (r.data[0]) {
            setInstitutionLogo(r.data[0].logo_url || null);
            setInstitutionName(r.data[0].name || 'ExamFlow');
          }
        }).catch(() => {});
    }
  }, [user]);

  const handleLogout = () => {
    logout();
    toast.success('Logged out');
    navigate('/login');
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        {/* Institution logo or fallback */}
        <div className="sidebar-logo-icon" style={{ overflow: 'hidden', background: institutionLogo ? 'white' : 'rgba(255,255,255,0.2)' }}>
          {institutionLogo
            ? <img src={institutionLogo} alt="logo" style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: 8 }} />
            : <span style={{ fontSize: 20 }}>🎓</span>}
        </div>
        <div>
          <div className="sidebar-logo-text">{institutionName.length > 18 ? institutionName.slice(0, 16) + '…' : institutionName}</div>
          <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)', marginTop: 1, textTransform: 'capitalize' }}>{user?.role} Portal</div>
        </div>
      </div>

      <nav className="sidebar-nav">
        {navItems.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
          >
            <Icon size={17} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <button className="nav-item" onClick={handleLogout}>
          <LogOut size={17} />
          Logout
        </button>
      </div>
    </aside>
  );
}
