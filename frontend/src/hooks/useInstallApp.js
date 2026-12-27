import { useState, useEffect } from "react";
import { useToast } from "./useToast";
import { canPromptInstall, promptInstall, subscribeInstall, isStandalone, isIos } from "../utils/installPrompt";

/**
 * "앱으로 설치" 버튼 (상단 메뉴·홈·마이페이지 공용).
 * 브라우저가 설치 가능하다고 알려 왔거나(안드로이드·PC 크롬/엣지) 아이폰일 때만 보여 준다 — 이미 앱으로 열었으면 숨긴다.
 */
const useInstallApp = () => {
  const showToast = useToast();
  const [installable, setInstallable] = useState(canPromptInstall());

  useEffect(() => subscribeInstall(() => setInstallable(canPromptInstall())), []);

  const install = async () => {
    if (installable) {
      if (await promptInstall()) showToast("Remon 앱을 설치했어요!", "success");
      return;
    }
    showToast("사파리 아래 공유 버튼 → '홈 화면에 추가'를 누르면 앱처럼 쓸 수 있어요.", "info");
  };

  return { showInstall: !isStandalone() && (installable || isIos()), install };
};

export default useInstallApp;
