import React from "react";

/**
 * 빈 화면 / 오류 / 로딩 안내.
 * @param icon     lucide 아이콘 컴포넌트 (loading 이면 무시)
 * @param loading  true 면 스피너
 */
const EmptyState = ({ icon: Icon, title, desc, action, loading = false }) => (
  <div className="state" role={loading ? "status" : undefined}>
    {loading ? (
      <div className="spinner" aria-hidden="true" />
    ) : (
      Icon && (
        <div className="state-icon" aria-hidden="true">
          <Icon size={28} strokeWidth={1.6} />
        </div>
      )
    )}
    {title && <p className="state-title">{title}</p>}
    {desc && <p className="state-desc">{desc}</p>}
    {action && <div className="state-action">{action}</div>}
  </div>
);

export default EmptyState;
