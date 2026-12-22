//! LoRa alıcısından USB seri hattıyla telemetri okuma ve CSV kaydı.
//! TEK YÖNLÜ: burada seri hatta yazan hiçbir komut yoktur ve eklenmemelidir (Bölüm 3, 9.2a). Haberleşme teyidi (ACK)
//! alıcı kartın kendi işidir, uygulamadan gönderilmez.
use std::io::{Read, Write};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::JoinHandle;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, State};

const SATIR_SINIR: usize = 512;

#[derive(Default)]
pub struct SeriDurum(Mutex<Option<(Arc<AtomicBool>, JoinHandle<()>)>>);

impl SeriDurum {
  /// Açık hattı kapatır ve okuyan iş parçacığının bitmesini bekler (aynı port hemen yeniden açılabilsin)
  fn kapat(&self) {
    let eski = self.0.lock().unwrap_or_else(|e| e.into_inner()).take();
    if let Some((dur, is)) = eski {
      dur.store(true, Ordering::Relaxed);
      let _ = is.join();
    }
  }
}

#[derive(serde::Serialize)]
pub struct SeriPort { ad: String, aciklama: String }

#[tauri::command(async)]
pub fn seri_portlar() -> Result<Vec<SeriPort>, String> {
  let l = serialport::available_ports().map_err(|e| e.to_string())?;
  Ok(l.into_iter()
    // Mac'te her cihaz iki kez görünür; tty.* taşıyıcı sinyali beklediği için cu.* kullanılır
    .filter(|p| !p.port_name.starts_with("/dev/tty."))
    .filter_map(|p| match p.port_type {
      serialport::SerialPortType::UsbPort(u) => Some(SeriPort { aciklama: u.product.or(u.manufacturer).unwrap_or_else(|| "USB seri".into()), ad: p.port_name }),
      serialport::SerialPortType::Unknown => Some(SeriPort { aciklama: String::new(), ad: p.port_name }),
      _ => None,
    })
    .collect())
}

/// dur işaretlenene kadar satır satır okur. Hat beklenmedik biçimde kapanırsa nedenini döndürür.
fn oku(hat: &mut dyn Read, dur: &AtomicBool, mut satir_geldi: impl FnMut(String)) -> Option<String> {
  let mut tampon = [0u8; 256];
  let mut satir: Vec<u8> = Vec::new();
  while !dur.load(Ordering::Relaxed) {
    match hat.read(&mut tampon) {
      Ok(0) => return Some("Bağlantı kapandı".into()),
      Ok(n) => for &b in &tampon[..n] {
        if b == b'\n' || satir.len() >= SATIR_SINIR {
          satir_geldi(String::from_utf8_lossy(&satir).to_string());
          satir.clear();
        }
        if b != b'\n' { satir.push(b); }
      },
      Err(e) if matches!(e.kind(), std::io::ErrorKind::TimedOut | std::io::ErrorKind::Interrupted | std::io::ErrorKind::WouldBlock) => {}
      Err(e) => return Some(e.to_string()),
    }
  }
  None
}

/// Portu açar; gelen her satır "seri-satir", beklenmedik kopma "seri-kapandi" olayıyla arayüze gider.
#[tauri::command(async)]
pub fn seri_ac(app: AppHandle, durum: State<'_, SeriDurum>, port: String, baud: u32) -> Result<(), String> {
  durum.kapat();
  let mut hat = serialport::new(&port, baud).timeout(Duration::from_millis(200)).open().map_err(|e| e.to_string())?;
  let dur = Arc::new(AtomicBool::new(false));
  let dur2 = dur.clone();
  let is = std::thread::spawn(move || {
    let neden = oku(&mut hat, &dur2, |s| { let _ = app.emit("seri-satir", s); });
    if let Some(n) = neden { let _ = app.emit("seri-kapandi", n); }
  });
  *durum.0.lock().unwrap_or_else(|e| e.into_inner()) = Some((dur, is));
  Ok(())
}

#[tauri::command(async)]
pub fn seri_kapat(durum: State<'_, SeriDurum>) { durum.kapat(); }

/// İndirilenler/Alfa Eta Telemetri içindeki kayıt dosyasının sonuna ekler, tam yolu döndürür.
#[tauri::command(async)]
pub fn telemetri_kaydet(app: AppHandle, ad: String, metin: String) -> Result<String, String> {
  if !ad.ends_with(".csv") || !ad.chars().all(|c| c.is_ascii_alphanumeric() || "._-".contains(c)) { return Err("Geçersiz dosya adı".into()); }
  let klasor = app.path().download_dir().map_err(|e| e.to_string())?.join("Alfa Eta Telemetri");
  std::fs::create_dir_all(&klasor).map_err(|e| e.to_string())?;
  let yol = klasor.join(&ad);
  let mut d = std::fs::OpenOptions::new().create(true).append(true).open(&yol).map_err(|e| e.to_string())?;
  d.write_all(metin.as_bytes()).map_err(|e| e.to_string())?;
  Ok(yol.to_string_lossy().to_string())
}

#[cfg(all(test, unix))]
mod testler {
  use super::*;

  /// Sanal seri hat çifti: bir ucu alıcı kart gibi yazar, öbür ucu uygulama gibi okur
  #[test]
  fn satirlari_okur_ve_durur() {
    let (mut kart, mut uygulama) = serialport::TTYPort::pair().unwrap();
    serialport::SerialPort::set_timeout(&mut uygulama, Duration::from_millis(50)).unwrap();
    let dur = Arc::new(AtomicBool::new(false));
    let dur2 = dur.clone();
    let is = std::thread::spawn(move || {
      let mut l = Vec::new();
      let neden = oku(&mut uygulama, &dur2, |s| l.push(s));
      (l, neden)
    });
    kart.write_all(b"TLM,32.5,41.0,").unwrap();
    std::thread::sleep(Duration::from_millis(150));
    kart.write_all(b"70.2,1850\r\nbozuk\n").unwrap();
    std::thread::sleep(Duration::from_millis(150));
    dur.store(true, Ordering::Relaxed);
    let (l, neden) = is.join().unwrap();
    assert_eq!(l, vec!["TLM,32.5,41.0,70.2,1850\r", "bozuk"]);
    assert!(neden.is_none());
  }
}
