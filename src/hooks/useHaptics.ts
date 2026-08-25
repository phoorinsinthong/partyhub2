import { useCallback } from 'react';

/**
 * Battery Status API ใช้ตรวจแบตต่ำเพื่อประหยัดแบตบนมือถือ
 * (API ไม่มี property savingMode ให้อ่าน — ใช้ level ≤ 15% เป็นเกณฑ์แทน;
 * fallback เป็น false ถ้าไม่รองรับ) เก็บ cache ไว้เพื่อไม่เรียก async ซ้ำ
 */
let battery: any = null;
let batteryReady = false;

function initBattery() {
  if (batteryReady) return;
  batteryReady = true;
  try {
    const nav = navigator as any;
    if (nav && typeof nav.getBattery === 'function') {
      nav.getBattery().then((b: any) => { battery = b; }).catch(() => { battery = null; });
    }
  } catch {
    battery = null;
  }
}

function isLowPower() {
  return !!(battery && typeof battery.level === 'number' && battery.level <= 0.15);
}

// เริ่มตรวจ Battery ทันทีตอนโหลด module เพื่อให้ state พร้อมก่อน user แตะปุ่มแรก
if (typeof navigator !== 'undefined') initBattery();

/**
 * Hook สำหรับจัดการ Haptic Feedback (การสั่นของมือถือ)
 * ช่วยเพิ่ม Immersive UX ในเกม
 * เมื่อเปิด Battery Saver จะข้ามการสั่นทั้งหมดเพื่อประหยัดแบต
 */
export function useHaptics() {
  // สั่นผ่าน helper เดียว — ข้ามเมื่ออยู่ใน Battery Saver หรือไม่รองรับ
  const buzz = useCallback((pattern: number | number[]) => {
    if (isLowPower()) return;
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  }, []);

  // สั่นเบาๆ (Tap/Click)
  const vibrateLight = useCallback(() => { buzz(10); }, [buzz]);

  // สั่นระดับกลาง (Warning/Alert)
  const vibrateMedium = useCallback(() => { buzz([20, 50, 20]); }, [buzz]);

  // สั่นแรงตู้มต้าม! (Epic Popup / Error)
  const vibrateHeavy = useCallback(() => { buzz([50, 100, 100, 50, 150]); }, [buzz]);

  // สั่นเหมือนหัวใจเต้น (ลุ้นระทึก)
  const vibrateHeartbeat = useCallback(() => { buzz([50, 200, 50, 600]); }, [buzz]);

  // สั่นเมื่อสำเร็จ (Success)
  const vibrateSuccess = useCallback(() => { buzz([30, 50, 30]); }, [buzz]);

  return {
    vibrateLight,
    vibrateMedium,
    vibrateHeavy,
    vibrateHeartbeat,
    vibrateSuccess,
  };
}
