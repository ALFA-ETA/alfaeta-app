mod telemetri;

use std::path::PathBuf;
use std::process::Command;
use tauri::Manager;

/// Dosyayı kullanıcının İndirilenler klasörüne kaydeder (aynı ad varsa "ad (2).xlsx" yapar), tam yolu döndürür.
#[tauri::command]
fn dosya_kaydet(app: tauri::AppHandle, ad: String, veri: Vec<u8>) -> Result<String, String> {
  let klasor = app.path().download_dir().map_err(|e| e.to_string())?;
  let temiz: String = ad.chars().map(|c| if "/\\:*?\"<>|".contains(c) { '-' } else { c }).collect();
  let (govde, uzanti) = match temiz.rfind('.') { Some(i) => (temiz[..i].to_string(), temiz[i..].to_string()), None => (temiz.clone(), String::new()) };
  let mut yol: PathBuf = klasor.join(&temiz);
  let mut n = 2;
  while yol.exists() { yol = klasor.join(format!("{govde} ({n}){uzanti}")); n += 1; }
  std::fs::write(&yol, veri).map_err(|e| e.to_string())?;
  Ok(yol.to_string_lossy().to_string())
}

fn calistir(komut: &str, arg: &[&str]) -> Option<String> {
  let c = Command::new(komut).args(arg).output().ok()?;
  if !c.status.success() { return None; }
  Some(String::from_utf8_lossy(&c.stdout).trim().to_string())
}

/// Bu bilgisayarın adı: Mac'te model adı + macOS sürümü, Windows/Linux'ta sistem adı + bilgisayar adı.
#[tauri::command]
fn cihaz_bilgisi() -> String {
  if cfg!(target_os = "macos") {
    let model = calistir("system_profiler", &["SPHardwareDataType"])
      .and_then(|m| m.lines().find_map(|l| l.trim().strip_prefix("Model Name:").map(|x| x.trim().to_string())))
      .unwrap_or_else(|| "Mac".into());
    let surum = calistir("sw_vers", &["-productVersion"]).unwrap_or_default();
    if surum.is_empty() { model } else { format!("{model} · macOS {surum}") }
  } else if cfg!(target_os = "windows") {
    let ad = std::env::var("COMPUTERNAME").unwrap_or_default();
    if ad.is_empty() { "Windows".into() } else { format!("Windows · {ad}") }
  } else {
    let os = std::fs::read_to_string("/etc/os-release").ok()
      .and_then(|m| m.lines().find_map(|l| l.strip_prefix("PRETTY_NAME=").map(|x| x.trim_matches('"').to_string())))
      .unwrap_or_else(|| "Linux".into());
    let ad = std::fs::read_to_string("/etc/hostname").map(|x| x.trim().to_string()).unwrap_or_default();
    if ad.is_empty() { os } else { format!("{os} · {ad}") }
  }
}

/// Mac'te kurulu bir programın gerçek ikonunu PNG olarak döndürür (bulamazsa boş). Ad küçük harfle aranır:
/// /Applications, alt klasörleri (ör. Adobe) ve ~/Applications. .icns ikon sips ile 64 piksel PNG'ye çevrilir.
#[tauri::command]
fn uygulama_ikonu(arama: String) -> Vec<u8> {
  if !cfg!(target_os = "macos") { return Vec::new(); }
  let arama = arama.to_lowercase();
  let mut kokler: Vec<PathBuf> = vec![PathBuf::from("/Applications"), PathBuf::from("/System/Applications")];
  if let Ok(ev) = std::env::var("HOME") { kokler.push(PathBuf::from(ev).join("Applications")); }
  let uygun = |p: &PathBuf| {
    let ad = p.file_name().map(|x| x.to_string_lossy().to_lowercase()).unwrap_or_default();
    ad.ends_with(".app") && ad.contains(&arama) && !ad.contains("uninstall") && !ad.contains("kaldır")
  };
  let mut bulunan: Option<PathBuf> = None;
  'ara: for kok in &kokler {
    let Ok(l) = std::fs::read_dir(kok) else { continue };
    for g in l.flatten() {
      let p = g.path();
      if uygun(&p) { bulunan = Some(p); break 'ara; }
      if p.is_dir() && !p.to_string_lossy().ends_with(".app") {
        if let Ok(l2) = std::fs::read_dir(&p) { for g2 in l2.flatten() { let p2 = g2.path(); if uygun(&p2) { bulunan = Some(p2); break 'ara; } } }
      }
    }
  }
  let Some(app) = bulunan else { return Vec::new() };
  let plist = app.join("Contents/Info.plist");
  let Some(mut ikon) = calistir("plutil", &["-extract", "CFBundleIconFile", "raw", "-o", "-", &plist.to_string_lossy()]) else { return Vec::new() };
  if !ikon.ends_with(".icns") { ikon.push_str(".icns"); }
  let kaynak = app.join("Contents/Resources").join(&ikon);
  if !kaynak.exists() { return Vec::new(); }
  let hedef = std::env::temp_dir().join(format!("alfaeta-ikon-{}.png", arama.replace(|c: char| !c.is_alphanumeric(), "-")));
  if calistir("sips", &["-s", "format", "png", "-Z", "64", &kaynak.to_string_lossy(), "--out", &hedef.to_string_lossy()]).is_none() { return Vec::new(); }
  let veri = std::fs::read(&hedef).unwrap_or_default();
  let _ = std::fs::remove_file(&hedef);
  veri
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_opener::init())
    .plugin(tauri_plugin_updater::Builder::new().build())
    .plugin(tauri_plugin_process::init())
    .manage(telemetri::SeriDurum::default())
    .invoke_handler(tauri::generate_handler![dosya_kaydet, cihaz_bilgisi, uygulama_ikonu, telemetri::seri_portlar, telemetri::seri_ac, telemetri::seri_kapat, telemetri::telemetri_kaydet])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
