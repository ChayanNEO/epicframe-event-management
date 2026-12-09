import { useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import LoginModal from './components/LoginModal.jsx';
import SignupModal from './components/SignupModal.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import ScrollToTop from './components/ScrollToTop.jsx';

import Home from './pages/Home.jsx';
import EventDetail from './pages/EventDetail.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';

import AttendeeDashboard from './pages/attendee/Dashboard.jsx';
import MyTickets from './pages/attendee/MyTickets.jsx';
import Notifications from './pages/attendee/Notifications.jsx';
import Settings from './pages/Settings.jsx';
import Support from './pages/Support.jsx';
import Profile from './pages/Profile.jsx';

import Dashboard from './pages/organizer/Dashboard.jsx';
import AdminDashboard from './pages/admin/Dashboard.jsx';
import EventForm from './pages/organizer/EventForm.jsx';
import Approvals from './pages/organizer/Approvals.jsx';
import Announcements from './pages/organizer/Announcements.jsx';
import Analytics from './pages/organizer/Analytics.jsx';

export default function App() {
  const [authModal, setAuthModal] = useState(null); // null | 'login' | 'signup'

  return (
    <div className="min-h-screen bg-beige flex flex-col">
      <ScrollToTop />
      <Navbar onLoginClick={() => setAuthModal('login')} onSignupClick={() => setAuthModal('signup')} />
      <main className="flex-1 pt-20">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/events/:id" element={<EventDetail />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute role="attendee">
              <AttendeeDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-tickets"
          element={
            <ProtectedRoute>
              <MyTickets />
            </ProtectedRoute>
          }
        />
        <Route
          path="/notifications"
          element={
            <ProtectedRoute>
              <Notifications />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <Settings />
            </ProtectedRoute>
          }
        />

        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/support"
          element={
            <ProtectedRoute>
              <Support />
            </ProtectedRoute>
          }
        />
        <Route
          path="/support/:id"
          element={
            <ProtectedRoute>
              <Support />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin"
          element={
            <ProtectedRoute role="admin">
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/organizer"
          element={
            <ProtectedRoute role="organizer">
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/organizer/events/new"
          element={
            <ProtectedRoute role="organizer">
              <EventForm />
            </ProtectedRoute>
          }
        />
        <Route
          path="/organizer/events/:id/edit"
          element={
            <ProtectedRoute role="organizer">
              <EventForm />
            </ProtectedRoute>
          }
        />
        <Route
          path="/organizer/events/:id/approvals"
          element={
            <ProtectedRoute role="organizer">
              <Approvals />
            </ProtectedRoute>
          }
        />
        <Route
          path="/organizer/events/:id/announcements"
          element={
            <ProtectedRoute role="organizer">
              <Announcements />
            </ProtectedRoute>
          }
        />
        <Route
          path="/organizer/events/:id/analytics"
          element={
            <ProtectedRoute role="organizer">
              <Analytics />
            </ProtectedRoute>
          }
        />
      </Routes>
      </main>
      <Footer />
      {authModal === 'login' && (
        <LoginModal onClose={() => setAuthModal(null)} onSwitch={() => setAuthModal('signup')} />
      )}
      {authModal === 'signup' && (
        <SignupModal onClose={() => setAuthModal(null)} onSwitch={() => setAuthModal('login')} />
      )}
    </div>
  );
}
