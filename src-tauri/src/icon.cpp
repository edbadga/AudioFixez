#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <shellapi.h>
#include <algorithm>
#include <array>
#include <cstdint>
#include <cstring>
#include <string>

static std::wstring image_path(DWORD pid) {
    HANDLE process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
    if (!process) return {};
    std::wstring path(32768, L'\0');
    DWORD length = static_cast<DWORD>(path.size());
    const BOOL ok = QueryFullProcessImageNameW(process, 0, path.data(), &length);
    CloseHandle(process);
    if (!ok) return {};
    path.resize(length);
    return path;
}

extern "C" int af_icon(uint32_t pid, uint8_t* rgba) {
    if (!rgba) return 0;
    auto path = image_path(pid);
    if (path.empty()) return 0;
    SHFILEINFOW info{};
    if (!SHGetFileInfoW(path.c_str(), 0, &info, sizeof(info), SHGFI_ICON | SHGFI_LARGEICON) || !info.hIcon) return 0;

    BITMAPINFO bitmap{};
    bitmap.bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
    bitmap.bmiHeader.biWidth = 32;
    bitmap.bmiHeader.biHeight = -32;
    bitmap.bmiHeader.biPlanes = 1;
    bitmap.bmiHeader.biBitCount = 32;
    bitmap.bmiHeader.biCompression = BI_RGB;
    HDC dc = CreateCompatibleDC(nullptr);
    void* bits = nullptr;
    HBITMAP image = dc ? CreateDIBSection(dc, &bitmap, DIB_RGB_COLORS, &bits, nullptr, 0) : nullptr;
    if (!dc || !image || !bits) {
        if (image) DeleteObject(image);
        if (dc) DeleteDC(dc);
        DestroyIcon(info.hIcon);
        return 0;
    }

    auto previous = SelectObject(dc, image);
    std::array<uint8_t, 4096> black{}, white{};
    std::memset(bits, 0, black.size());
    BOOL ok = DrawIconEx(dc, 0, 0, info.hIcon, 32, 32, 0, nullptr, DI_NORMAL);
    GdiFlush();
    std::memcpy(black.data(), bits, black.size());
    std::memset(bits, 255, white.size());
    ok = ok && DrawIconEx(dc, 0, 0, info.hIcon, 32, 32, 0, nullptr, DI_NORMAL);
    GdiFlush();
    std::memcpy(white.data(), bits, white.size());
    SelectObject(dc, previous);
    DeleteObject(image);
    DeleteDC(dc);
    DestroyIcon(info.hIcon);
    if (!ok) return 0;

    for (size_t i = 0; i < black.size(); i += 4) {
        int delta = 0;
        for (int channel = 0; channel < 3; ++channel)
            delta += std::clamp(int(white[i + channel]) - int(black[i + channel]), 0, 255);
        int alpha = 255 - delta / 3;
        rgba[i + 3] = static_cast<uint8_t>(alpha);
        for (int channel = 0; channel < 3; ++channel)
            rgba[i + channel] = alpha ? static_cast<uint8_t>(std::clamp(int(black[i + 2 - channel]) * 255 / alpha, 0, 255)) : 0;
    }
    return 1;
}
