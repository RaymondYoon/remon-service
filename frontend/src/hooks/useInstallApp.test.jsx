import React from "react";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import "../utils/installPrompt";
import { ToastContext } from "./useToast";
import useInstallApp from "./useInstallApp";

const Probe = () => {
  const { showInstall, install } = useInstallApp();
  return showInstall ? <button onClick={install}>앱으로 설치</button> : null;
};

test("설치 신호가 오면 버튼이 나타나고, 설치하면 알림을 띄우고 사라진다", async () => {
  const showToast = jest.fn();
  render(<ToastContext.Provider value={{ showToast }}><Probe /></ToastContext.Provider>);
  expect(screen.queryByRole("button")).toBeNull();

  const event = new Event("beforeinstallprompt");
  event.prompt = jest.fn();
  event.userChoice = Promise.resolve({ outcome: "accepted" });
  act(() => { window.dispatchEvent(event); });

  fireEvent.click(screen.getByRole("button", { name: "앱으로 설치" }));

  await waitFor(() => expect(showToast).toHaveBeenCalledWith("Remon 앱을 설치했어요!", "success"));
  expect(event.prompt).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("button")).toBeNull();
});
