import React, { useState, useEffect } from 'react';
import Sidebar from './Sidebar';
import ProfileModal from './ProfileModal';
import { useAuth } from 'context/AuthContext';
import { Settings } from 'lucide-react';
import API from 'utils/api';

export default function Layout({ children }) {
  const { user }   = useAuth();
  const [showProfile, setShowProfile] = useState(false);
  const [avatar, setAvatar]           = useState(user?.avatar_url || null);

  useEffect(() => {
    API.get('/profile').then(r => setAvatar(r.data.avatar_url)).catch(() => {});
  }, [showProfile]);

  const initials = (user?.name || 'U').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  return (
    <div className="app-layout">
      <Sidebar />
      <main className="main-content">
        {/* Topbar — no search, no bell */}
        <div className="topbar" style={{ justifyContent: 'flex-end' }}>
          <div className="topbar-user">
            <div
              onClick={() => setShowProfile(true)}
              style={{
                width: 40, height: 40, borderRadius: '50%',
                background: avatar ? 'transparent' : 'var(--primary)',
                border: '2px solid var(--primary-pale)',
                overflow: 'hidden', display: 'grid', placeItems: 'center',
                cursor: 'pointer',
              }}
              title="Edit profile"
            >
              {avatar
                ? <img src={avatar} alt="avatar" style={{ width:'100%', height:'100%', objectFit:'cover' }}/>
                : <span style={{ color:'white', fontWeight:700, fontSize:14 }}>{initials}</span>}
            </div>
            <div style={{ cursor:'pointer' }} onClick={() => setShowProfile(true)}>
              <div className="user-name">{user?.name}</div>
              <div className="user-role" style={{ textTransform:'capitalize', display:'flex', alignItems:'center', gap:4 }}>
                {user?.role} <Settings size={10} style={{ opacity:0.5 }}/>
              </div>
            </div>
          </div>
        </div>
        {children}
      </main>
      {showProfile && <ProfileModal onClose={() => setShowProfile(false)} />}
    </div>
  );
}
