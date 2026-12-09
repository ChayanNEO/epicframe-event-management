import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import LoginModal from './components/LoginModal.jsx';
import SignupModal from './components/SignupModal.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AuthGate from './components/AuthGate.jsx';
import { useAuth } from './context/AuthContext.jsx';
import ScrollToTop from './components/ScrollToTop.jsx';

import Home from './pages/Home.jsx';
import EventDetail from './pages/EventDetail.jsx';

import AttendeeDashboard from './pages/attendee/Dashboard.jsx';
import MyTickets from './pages/attendee/MyTickets.jsx';
import Notifications from './pages/attendee/Notifications.jsx';
import Settings from './pages/Settings.jsx';
import Support from './pages/Support.jsx';
import Profile from './pages/Profile.jsx';
import VerifyTicket from './pages/VerifyTicket.jsx';

import Dashboard from './pages/organizer/Dashboard.jsx';
import AdminDashboard from './pages/admin/Dashboard.jsx';
import LiveChats from './pages/admin/LiveChats.jsx';
import ChatWidget from './components/chat/ChatWidget.jsx';
import { CHAT_ASSISTANT_ENABLED } from './constants/features';
import EventForm from './pages/organizer/EventForm.jsx';
import Approvals from './pages/organizer/Approvals.jsx';
import Announcements from './pages/organizer/Announcements.jsx';
import Analytics from './pages/organizer/Analytics.jsx';

export default function App() {
  const { authModal, openAuth, closeAuth } = useAuth();

  return (
    <div className="min-h-screen bg-beige flex flex-col">
      <ScrollToTop />
      <Navbar onLoginClick={() => openAuth('login')} onSignupClick={() => openAuth('signup')} />
      <main className="flex-1 pt-20">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/events/:id" element={<EventDetail />} />
        <Route path="/verify/:id" element={<VerifyTicket />} />
        {/* No login/signup pages: old links land on the homepage with the pop-up open. */}
        <Route path="/login" element={<AuthGate mode="login" />} />
        <Route path="/register" element={<AuthGate mode="signup" />} />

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

        {CHAT_ASSISTANT_ENABLED && (
          <>
            <Route
              path="/admin/chats"
              element={
                <ProtectedRoute role="admin">
                  <LiveChats />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/chats/:id"
              element={
                <ProtectedRoute role="admin">
                  <LiveChats />
                </ProtectedRoute>
              }
            />
          </>
        )}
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
      {CHAT_ASSISTANT_ENABLED && <ChatWidget />}
      {authModal === 'login' && (
        <LoginModal onClose={closeAuth} onSwitch={() => openAuth('signup')} />
      )}
      {authModal === 'signup' && (
        <SignupModal onClose={closeAuth} onSwitch={() => openAuth('login')} />
      )}
    </div>
  );
}
