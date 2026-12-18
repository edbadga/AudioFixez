#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use serde::Serialize;
use tauri_plugin_opener::OpenerExt;

#[derive(Serialize)]
struct Session { name: String, pid: u32, master: f32, muted: bool, channels: Vec<f32>, active: bool, icon: Option<String> }
#[derive(Serialize)]
struct Scan { sessions: Vec<Session>, skipped: usize }

#[cfg(windows)]
mod audio {
    use super::{Session, Scan};
    use std::{path::Path, ptr::null};
    use windows::{core::{Interface, PWSTR, Error}, Win32::{Foundation::CloseHandle, Media::Audio::*, System::{Com::*, Threading::*}}};
    struct Apartment;
    impl Apartment { fn new() -> windows::core::Result<Self> { unsafe { CoInitializeEx(None, COINIT_MULTITHREADED).ok()?; } Ok(Self) } }
    impl Drop for Apartment { fn drop(&mut self) { unsafe { CoUninitialize(); } } }
    fn process_name(pid: u32) -> windows::core::Result<String> {
        unsafe {
            let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid)?;
            let mut buf = vec![0u16; 32768]; let mut len = buf.len() as u32;
            let result = QueryFullProcessImageNameW(handle, PROCESS_NAME_FORMAT(0), PWSTR(buf.as_mut_ptr()), &mut len);
            let _ = CloseHandle(handle); result?;
            let path = String::from_utf16_lossy(&buf[..len as usize]);
            Ok(Path::new(&path).file_name().map(|s| s.to_string_lossy().into_owned()).unwrap_or(path))
        }
    }
    extern "C" { fn af_icon(pid: u32, rgba: *mut u8) -> i32; }
    fn app_icon(pid: u32) -> Option<String> {
        use base64::Engine;
        let mut rgba = vec![0u8; 32*32*4];
        if pid == 0 || unsafe { af_icon(pid, rgba.as_mut_ptr()) } == 0 { return None; }
        let mut bytes = Vec::new();
        { let mut enc = png::Encoder::new(&mut bytes,32,32); enc.set_color(png::ColorType::Rgba); enc.set_depth(png::BitDepth::Eight); let mut w = enc.write_header().ok()?; w.write_image_data(&rgba).ok()?; }
        Some(format!("data:image/png;base64,{}", base64::engine::general_purpose::STANDARD.encode(bytes)))
    }
    fn read_session(control: &IAudioSessionControl, repair: Option<&str>) -> windows::core::Result<Option<(Session, bool)>> {
        unsafe {
            let extended: IAudioSessionControl2 = control.cast()?;
            let pid = extended.GetProcessId()?;
            if control.GetState()? == AudioSessionStateExpired { return Ok(None); }
            let name = if pid == 0 {"System sounds".into()} else {process_name(pid).unwrap_or_else(|_| format!("Process {pid}"))};
            let simple: ISimpleAudioVolume = control.cast()?;
            let chan: IChannelAudioVolume = control.cast()?;
            let count = chan.GetChannelCount()?;
            if count == 0 || count > 256 { return Ok(None); }
            let mut changed = false;
            if repair.is_some_and(|target| target.eq_ignore_ascii_case(&name)) && pid != 0 && pid != std::process::id() {
                chan.SetAllVolumes(&vec![1.0; count as usize], null())?; changed = true;
            }
            let channels = (0..count).map(|i| chan.GetChannelVolume(i)).collect::<Result<Vec<_>, Error>>()?;
            Ok(Some((Session { name, pid, master: simple.GetMasterVolume()?, muted: simple.GetMute()?.as_bool(), channels, active: control.GetState()? == AudioSessionStateActive, icon: None }, changed)))
        }
    }
    pub fn scan(repair: Option<String>) -> Result<Scan, String> {
        std::thread::spawn(move || -> Result<Scan, String> {
            let _com = Apartment::new().map_err(|e| e.to_string())?;
            let (mut sessions, mut skipped, mut found) = (Vec::new(), 0, false);
            unsafe {
                let en: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).map_err(|e| e.to_string())?;
                let endpoints = en.EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE).map_err(|e|e.to_string())?;
                for i in 0..endpoints.GetCount().map_err(|e|e.to_string())? {
                    let device = endpoints.Item(i).map_err(|e|e.to_string())?;
                    let result: windows::core::Result<IAudioSessionManager2> = device.Activate(CLSCTX_ALL, None);
                    let list = match result.and_then(|mgr| mgr.GetSessionEnumerator()) { Ok(v)=>v, Err(_)=>{skipped+=1; continue;} };
                    for j in 0..list.GetCount().map_err(|e|e.to_string())? {
                        match list.GetSession(j).and_then(|c| read_session(&c, repair.as_deref())) {
                            Ok(Some((s, changed))) => { found |= changed; sessions.push(s); },
                            Ok(None) => {}, Err(_) => { skipped += 1; },
                        }
                    }
                }
            }
            if repair.is_some() && !found { return Err("Application ended or could not be repaired. Scan again.".into()); }
            sessions.sort_by(|a,b| b.active.cmp(&a.active).then(a.name.to_lowercase().cmp(&b.name.to_lowercase())).then(a.pid.cmp(&b.pid)));
            let mut icons = std::collections::HashMap::new();
            for session in &mut sessions { session.icon = icons.entry(session.pid).or_insert_with(|| app_icon(session.pid)).clone(); }
            Ok(Scan { sessions, skipped })
        }).join().map_err(|_| "Audio worker failed".to_string())?
    }

}
#[tauri::command]
fn scan_audio() -> Result<Scan,String> {
    #[cfg(windows)] { audio::scan(None) }
    #[cfg(not(windows))] { Err("Windows only".into()) }
}
#[tauri::command]
fn repair_audio(name: String) -> Result<Scan,String> {
    #[cfg(windows)] { audio::scan(Some(name)) }
    #[cfg(not(windows))] { let _ = name; Err("Windows only".into()) }
}
#[tauri::command]
fn open_link(app: tauri::AppHandle, target: String) -> Result<(),String> {
    let url = match target.as_str() {
        "coffee" => "https://www.paypal.com/donate/?hosted_button_id=TJ6QT65ZCJKGS",
        "github" => "https://github.com/edbadga",
        _ => return Err("Unknown link".into()),
    };
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}
fn main() {
    let builder = tauri::Builder::default().plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![scan_audio, repair_audio, open_link]);
    let app = builder.build(tauri::generate_context!()).expect("Could not start AudioFixez");
    app.run(|_, _| {});
}
