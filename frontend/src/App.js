import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Header from "./components/Header";
import ProtectedRoute from "./components/ProtectedRoute";
import Toast from "./components/Toast";
import GenerationToast from "./components/GenerationToast";
import { ToastContext, useToastState } from "./hooks/useToast";
import { BookGenerationProvider } from "./context/BookGenerationContext";
import { migrateOrClearLegacyAuth } from "./utils/auth";
import { ThemeProvider } from "./hooks/useTheme";
import "./styles/global.css";
import "./App.css";

// 앱 최초 로드 시 구 형식 localStorage 정리 (재로그인 유도)
migrateOrClearLegacyAuth();

// Code splitting: 페이지 컴포넌트 lazy load
const Home = lazy(() => import("./pages/Home"));
const BookDetail = lazy(() => import("./pages/BookDetail"));
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const MyLibrary = lazy(() => import("./pages/MyLibrary"));
const MyBooks = lazy(() => import("./pages/MyBooks"));
const OAuthCallback = lazy(() => import("./pages/OAuthCallback"));
const GeneratePage = lazy(() => import("./pages/GeneratePage"));
const ReadPage = lazy(() => import("./pages/ReadPage"));
const WritingPage = lazy(() => import("./pages/WritingPage"));
const ExplorePage = lazy(() => import("./pages/ExplorePage"));
const FeedPage = lazy(() => import("./pages/FeedPage"));
const UserProfilePage = lazy(() => import("./pages/UserProfilePage"));
const MyPage = lazy(() => import("./pages/MyPage"));
const BookEdit = lazy(() => import("./pages/BookEdit"));
const AdminReports = lazy(() => import("./pages/AdminReports"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminUsers = lazy(() => import("./pages/AdminUsers"));
const SeriesPage = lazy(() => import("./pages/SeriesPage"));
const SafetyPage = lazy(() => import("./pages/SafetyPage"));

function App() {
  const toastState = useToastState();

  useEffect(() => {
    const handler = (e) => toastState.showToast(e.detail, "error");
    window.addEventListener("api-network-error", handler);
    return () => window.removeEventListener("api-network-error", handler);
  }, [toastState.showToast]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ThemeProvider>
    <BookGenerationProvider>
    <ToastContext.Provider value={toastState}>
    <Router>
      <Header />
      <GenerationToast />

      <main>
        <Suspense fallback={<div className="page-loading"><div className="spinner" /></div>}>
          <Routes>
            {/* 공개 라우트 */}
            <Route path="/" element={<Home />} />
            <Route path="/explore" element={<ExplorePage />} />
            <Route path="/profile/:userId" element={<UserProfilePage />} />
            <Route path="/book/:id" element={<BookDetail />} />
            <Route path="/book/:id/read" element={<ReadPage />} />
            <Route path="/series/:id" element={<SeriesPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/oauth-callback" element={<OAuthCallback />} />

            {/* 인증 필요 라우트 */}
            <Route
              path="/book/:id/edit"
              element={
                <ProtectedRoute>
                  <BookEdit />
                </ProtectedRoute>
              }
            />
            <Route
              path="/mypage/safety"
              element={
                <ProtectedRoute>
                  <SafetyPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute>
                  <AdminUsers />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute>
                  <AdminReports />
                </ProtectedRoute>
              }
            />
            <Route
              path="/library"
              element={
                <ProtectedRoute>
                  <MyLibrary />
                </ProtectedRoute>
              }
            />
            <Route
              path="/generate"
              element={
                <ProtectedRoute>
                  <GeneratePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/writing/:id"
              element={
                <ProtectedRoute>
                  <WritingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-books"
              element={
                <ProtectedRoute>
                  <MyBooks />
                </ProtectedRoute>
              }
            />
            <Route
              path="/feed"
              element={
                <ProtectedRoute>
                  <FeedPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/mypage"
              element={
                <ProtectedRoute>
                  <MyPage />
                </ProtectedRoute>
              }
            />
          </Routes>
        </Suspense>
      </main>
    </Router>
    <Toast toasts={toastState.toasts} removeToast={toastState.removeToast} />
    </ToastContext.Provider>
    </BookGenerationProvider>
    </ThemeProvider>
  );
}

export default App;
