# dsh-winbg

Windows window-automation plugin for [DeepSeek Harness](https://www.deepseek.com/en/harness/) (DSH).

操作 Windows 窗口的 DSH 插件：按句柄截图、SendInput 鼠标键盘、PostMessage 点击、摇杆滑动、窗口查找。

## Features / 功能

- **Per-hwnd screenshot** — captures a specific window by handle using `PrintWindow` (`PW_RENDERFULLCONTENT`), so it works **even when the window is occluded or minimized**. Returns client-area coordinates.
  按句柄截图，基于 `PrintWindow`，窗口被遮挡/最小化也能抓，返回客户端区域坐标。
- **SendInput mouse/keyboard** — absolute-coordinate clicks and key shortcuts that reach Chromium/Electron renderers which ignore PostMessage.
  SendInput 绝对坐标点击/按键，能触达不响应 PostMessage 的 Chromium/Electron 渲染进程。
- **PostMessage click** — lightweight `PostMessage`/`SendMessageTimeout` clicks for standard Win32 controls.
  标准 Win32 控件的轻量 PostMessage 点击。
- **Joystick swipe** — drag gestures for game-style virtual joysticks.
  游戏虚拟摇杆式拖动手势。
- **Window discovery** — find windows by title/class/process/PID.
  按标题/类名/进程/PID 查找窗口。

## Tools / 工具

`winbg_find_window`, `winbg_screenshot`, `winbg_click`, `winbg_click_input`, `winbg_swipe`, `winbg_type_text`, `winbg_send_string`, `winbg_cleanup`, `winbg_undo`, `winbg_scroll`, `winbg_key`, `winbg_wait_for`

## Install / 安装

Prebuilt tarball from the latest release:

```
dsh plugin --profile <name> add https://github.com/nothing-to-say-oh/game_hot_update/releases/latest/download/dsh-winbg.tgz
```

## Notes / 说明

- The native helper `bin/winbg.exe` is a compiled binary; the C# source is **not** distributed. It ships inside the release tarball.
  原生助手 `bin/winbg.exe` 为编译产物，**不**附带 C# 源码，随 Release 的 tarball 一起分发。
- The JS glue (`index.js`) is necessarily readable, as DSH plugins are interpreted.
  JS 胶水层 `index.js` 必然可读，因为 DSH 插件为解释执行。
- Windows only.
  仅支持 Windows。

## License

MIT
