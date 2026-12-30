import React, { useState, useEffect, useRef, useLayoutEffect } from "react";
import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import {
  Bell, Moon, Sun, Sparkles, User, LogIn, House, Compass, Rss, Library, BookOpen,
  MessageSquareText, UserPlus, BookCheck, Heart, Download, Lock,
} from "lucide-react";
import { isLoggedIn, isDemo } from "../utils/auth";
import useCurrentUser from "../hooks/useCurrentUser";
import Avatar from "./Avatar";
import { getLemonInfo } from "../api/userApi";
import { getNotifications, getUnreadCount, markAsRead, markAllAsRead } from "../api/notificationApi";
import { useBookGeneration } from "../context/BookGenerationContext";
import { useToast } from "../hooks/useToast";
import { useTheme } from "../hooks/useTheme";
import useInstallApp from "../hooks/useInstallApp";
import "./Header.css";

// 데스크톱 상단 탭 / 모바일 하단 탭 — 로그인 여부에 따라 노출
const NAV_ITEMS = [
  { to: "/", label: "홈", icon: House, end: true },
  { to: "/explore", label: "둘러보기", icon: Compass },
  { to: "/feed", label: "피드", icon: Rss, auth: true },
  { to: "/library", label: "서재", icon: Library, auth: true },
  { to: "/my-books", label: "내 책", icon: BookOpen, auth: true },
];

// 책 뷰어·집필 화면은 화면을 넓게 써야 해서 하단 탭을 숨긴다
const HIDE_BOTTOM_NAV = [/^\/book\/[^/]+\/read/, /^\/writing\//];

const NOTI_ICON = { REVIEW: MessageSquareText, FOLLOW: UserPlus, BOOK_GENERATED: BookCheck, SEQUEL: BookCheck, LIKE: Heart, NEW_BOOK: BookOpen, REVIEW_REPLY: MessageSquareText, ADMIN_NOTICE: Lock };

const isActivePath = (pathname, item) =>
  item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`);

/** 데스크톱 상단 탭 — 현재 위치를 pill 인디케이터가 따라간다 */
const DesktopNav = ({ items, pathname }) => {
  const refs = useRef({});
  const [indicator, setIndicator] = useState(null);
  const active = items.find((item) => isActivePath(pathname, item));

  useLayoutEffect(() => {
    const el = active && refs.current[active.to];
    setIndicator(el ? { x: el.offsetLeft, w: el.offsetWidth } : null);
  }, [active, items.length]);

  return (
    <nav className="topnav" aria-label="주요 메뉴">
      {indicator && (
        <span
          className="topnav-indicator"
          style={{ width: indicator.w, transform: `translateX(${indicator.x}px)` }}
          aria-hidden="true"
        />
      )}
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          ref={(el) => { refs.current[item.to] = el; }}
          state={item.to === "/" ? { refresh: true } : undefined}
          className={({ isActive }) => `topnav-link${isActive ? " topnav-link--active" : ""}`}
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
};

/** 모바일 하단 플로팅 탭 바 */
const BottomNav = ({ loggedIn, pathname, onGenerateClick }) => {
  const items = loggedIn
    ? [NAV_ITEMS[0], NAV_ITEMS[1], { to: "/generate", label: "만들기", icon: Sparkles, primary: true }, NAV_ITEMS[3], { to: "/mypage", label: "마이", icon: User }]
    : [NAV_ITEMS[0], NAV_ITEMS[1], { to: "/login", label: "로그인", icon: LogIn }];

  return (
    <nav className="bottomnav" aria-label="하단 메뉴">
      {items.map((item) => {
        const Icon = item.icon;
        const active = isActivePath(pathname, item);
        return (
          <Link
            key={item.to}
            to={item.to}
            state={item.to === "/" ? { refresh: true } : undefined}
            onClick={item.primary ? onGenerateClick : undefined}
            className={`bottomnav-link${active ? " bottomnav-link--active" : ""}${item.primary ? " bottomnav-link--primary" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            <span className="bottomnav-icon">
              <Icon size={item.primary ? 22 : 21} strokeWidth={active || item.primary ? 2.3 : 1.9} />
            </span>
            <span className="bottomnav-label">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
};

const Header = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { theme, toggleTheme } = useTheme();
  const [loggedIn, setLoggedIn] = useState(() => isLoggedIn());
  const { status, restore } = useBookGeneration();
  const showToast = useToast();

  const [notiOpen, setNotiOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [lemonCount, setLemonCount] = useState(null);
  const notiRef = useRef(null);
  const currentUser = useCurrentUser();
  const user = loggedIn ? currentUser : null;
  const demo = loggedIn && isDemo();

  // navigation마다 로그인 상태 재계산 (navigate 후 stale 방지)
  useEffect(() => {
    setLoggedIn(isLoggedIn());
    setNotiOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!loggedIn) return undefined;
    const fetchUnread = () => {
      getUnreadCount().then(setUnreadCount).catch(() => {});
    };
    fetchUnread();
    const interval = setInterval(fetchUnread, 5000);
    return () => clearInterval(interval);
  }, [loggedIn]);

  useEffect(() => {
    if (!loggedIn) return undefined;
    const fetchLemon = () => {
      getLemonInfo()
        .then((res) => setLemonCount(res.data.unlimited ? "∞" : res.data.lemonCount))
        .catch(() => {});
    };
    fetchLemon();
    const interval = setInterval(fetchLemon, 60000);
    // 리뷰 보너스처럼 다른 화면에서 레몬이 바뀌면 알려 준다
    window.addEventListener("remon:lemon-changed", fetchLemon);
    return () => {
      clearInterval(interval);
      window.removeEventListener("remon:lemon-changed", fetchLemon);
    };
    // 책 생성 상태가 바뀌면(시작·실패 환불) 레몬 수를 바로 다시 읽는다
  }, [loggedIn, status]);

  useEffect(() => {
    if (!notiOpen) return undefined;
    const handleClickOutside = (e) => {
      if (notiRef.current && !notiRef.current.contains(e.target)) setNotiOpen(false);
    };
    const handleKey = (e) => e.key === "Escape" && setNotiOpen(false);
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [notiOpen]);

  const handleNotiOpen = async () => {
    if (!notiOpen) {
      try {
        const data = await getNotifications();
        setNotifications(data);
      } catch {}
    }
    setNotiOpen((prev) => !prev);
  };

  const handleMarkAsRead = async (id) => {
    try {
      await markAsRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {}
  };

  const handleMarkAllAsRead = async () => {
    try {
      await markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {}
  };

  const handleNotiClick = async (noti) => {
    if (!noti.isRead) await handleMarkAsRead(noti.id);
    setNotiOpen(false);
    if (noti.type === "FOLLOW") navigate(`/profile/${noti.senderId}`);
    else if (noti.type === "REVIEW") navigate("/my-books");
    else if ((noti.type === "BOOK_GENERATED" || noti.type === "SEQUEL" || noti.type === "LIKE" || noti.type === "NEW_BOOK" || noti.type === "REVIEW_REPLY" || noti.type === "ADMIN_NOTICE") && noti.bookId) navigate(`/book/${noti.bookId}`);
  };

  // 이미 만드는 중이면 생성 페이지 대신 진행 상황을 띄운다
  const handleGenerateClick = (e) => {
    if (status === "generating") {
      e.preventDefault();
      restore();
      showToast("현재 책을 만들고 있어요! 잠시만 기다려주세요.", "info");
    }
  };

  const { showInstall, install } = useInstallApp();
  const navItems = NAV_ITEMS.filter((item) => !item.auth || loggedIn);
  const showBottomNav = !HIDE_BOTTOM_NAV.some((re) => re.test(pathname));

  return (
    <>
      <header className="header">
        <div className="header-bar">
          <Link to="/" state={{ refresh: true }} className="logo" aria-label="Remon 홈">
            <span className="logo-mark" aria-hidden="true">🍋</span>
            <span className="logo-text">Remon</span>
          </Link>

          <DesktopNav items={navItems} pathname={pathname} />

          <div className="header-actions">
            {loggedIn && lemonCount !== null && (
              <Link to="/mypage" className="header-lemon" title="오늘 남은 레몬">
                <span aria-hidden="true">🍋</span>
                <span className="header-lemon-num">{lemonCount}</span>
              </Link>
            )}

            {showInstall && (
              <button type="button" className="icon-btn" onClick={install} aria-label="앱으로 설치" title="앱으로 설치">
                <Download size={19} />
              </button>
            )}

            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label={theme === "light" ? "다크 모드로 전환" : "라이트 모드로 전환"}
            >
              {theme === "light" ? <Moon size={19} /> : <Sun size={19} />}
            </button>

            {loggedIn && (
              <div className="noti-wrapper" ref={notiRef}>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={handleNotiOpen}
                  aria-label={unreadCount > 0 ? `알림 ${unreadCount}개` : "알림"}
                  aria-expanded={notiOpen}
                >
                  <Bell size={19} />
                  {unreadCount > 0 && (
                    <span className="noti-badge">{unreadCount > 99 ? "99+" : unreadCount}</span>
                  )}
                </button>

                {notiOpen && (
                  <div className="noti-dropdown">
                    <div className="noti-header">
                      <span className="noti-title">알림</span>
                      {notifications.some((n) => !n.isRead) && (
                        <button type="button" className="noti-read-all-btn" onClick={handleMarkAllAsRead}>
                          모두 읽음
                        </button>
                      )}
                    </div>
                    <div className="noti-list">
                      {notifications.length === 0 ? (
                        <p className="noti-empty">새 알림이 없어요.</p>
                      ) : (
                        notifications.map((noti) => {
                          const Icon = NOTI_ICON[noti.type] || Bell;
                          return (
                            <button
                              type="button"
                              key={noti.id}
                              className={`noti-item${noti.isRead ? "" : " noti-item--unread"}`}
                              onClick={() => handleNotiClick(noti)}
                            >
                              <span className="noti-icon"><Icon size={16} /></span>
                              <span className="noti-content">
                                <span className="noti-message">{noti.message}</span>
                                <span className="noti-date">{noti.createdAt}</span>
                              </span>
                              {!noti.isRead && <span className="noti-dot" aria-hidden="true" />}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {loggedIn ? (
              <>
                {demo ? (
                  <Link to="/signup" className="btn btn--primary btn--sm header-create" title="체험 계정으로 둘러보는 중이에요">
                    체험 중 · 가입하기
                  </Link>
                ) : (
                  <Link to="/generate" className="btn btn--primary btn--sm header-create" onClick={handleGenerateClick}>
                    <Sparkles size={16} /> 책 만들기
                  </Link>
                )}
                <Link to="/mypage" className="header-avatar" aria-label="마이페이지">
                  <Avatar name={user?.avatar} />
                </Link>
              </>
            ) : (
              <Link to="/login" className="btn btn--dark btn--sm header-login">
                로그인
              </Link>
            )}
          </div>
        </div>
      </header>

      {showBottomNav && (
        <BottomNav loggedIn={loggedIn} pathname={pathname} onGenerateClick={handleGenerateClick} />
      )}
    </>
  );
};

export default Header;
