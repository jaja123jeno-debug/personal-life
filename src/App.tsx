// @ts-nocheck
import React, { useState, useEffect, useMemo } from 'react';
import {
  Home,
  Flag,
  ListTodo,
  Wrench,
  Settings,
  Lock,
  Eye,
  EyeOff,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  ArrowRightLeft,
  Trash2,
  Bell,
  BellRing,
  X,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Calendar,
  Archive,
  RotateCcw,
  AlertTriangle,
  Edit3,
  BarChart3,
  Cloud,
  CloudOff,
  RefreshCw,
  CloudRain,
  Sun,
  MapPin,
  Repeat
} from 'lucide-react';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore, doc, setDoc, onSnapshot } from 'firebase/firestore';

// ==========================================
// 1. ข้อมูลตัวอย่างเริ่มต้น (Seed Data) & Helpers
// ==========================================
const STORAGE_KEY = 'personal_life_os_minimal_v2';
const CLOUD_CFG_KEY = 'personal_life_firebase_cfg_v1';

const DEFAULT_FIREBASE_CONFIG = JSON.stringify(
  {
    apiKey: 'AIzaSyAng0NMcnOwoqCgDn9bY3wIiXOfhL6qAFY',
    authDomain: 'personal-life-fc0bf.firebaseapp.com',
    projectId: 'personal-life-fc0bf',
    storageBucket: 'personal-life-fc0bf.firebasestorage.app',
    messagingSenderId: '422560747010',
    appId: '1:422560747010:web:d36103b364d7c67e7de11b',
    measurementId: 'G-F18SJVHKLV'
  },
  null,
  2
);

// ฟังก์ชันช่วยจัดการวันที่แบบ YYYY-MM-DD (ตามเวลาท้องถิ่น)
const getLocalDateStr = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

// ตรวจสอบว่างาน (รวมถึงงานแบบ Repeat) ตรงกับวันที่ targetDateStr หรือไม่
const isTodoOnDate = (todo, targetDateStr) => {
  if (!todo.dueDate) return false;
  if (todo.dueDate === targetDateStr) return true;
  const repeat = todo.repeat || 'none';
  if (repeat === 'none') return false;
  if (targetDateStr < todo.dueDate) return false;
  if (todo.repeatEndDate && targetDateStr > todo.repeatEndDate) return false;

  const [sy, sm, sd] = todo.dueDate.split('-').map(Number);
  const [ty, tm, td] = targetDateStr.split('-').map(Number);
  const startObj = new Date(sy, sm - 1, sd);
  const targetObj = new Date(ty, tm - 1, td);

  if (repeat === 'daily') return true;
  if (repeat === 'weekly') return startObj.getDay() === targetObj.getDay();
  if (repeat === 'monthly') return sd === td;
  return false;
};

// ตรวจสอบว่างานเสร็จสมบูรณ์ในวันที่กำหนดหรือไม่ (รองรับแยกสถานะรายวันสำหรับงาน Repeat)
const isTodoDoneOnDate = (todo, targetDateStr = getLocalDateStr(0)) => {
  const repeat = todo.repeat || 'none';
  if (repeat === 'none') {
    return todo.status === 'completed';
  }
  return Array.isArray(todo.completedDates) && todo.completedDates.includes(targetDateStr);
};

// กำหนดสีและป้ายชื่อตามระดับความสำคัญ (High = แดง, Medium = เหลือง, Low = เขียว)
const PRIORITY_META = {
  high: {
    id: 'high',
    label: 'High',
    dotClass: 'bg-red-500',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    calCardClass: 'bg-red-50 border-red-300 text-red-950',
    calSubClass: 'text-red-700',
    emoji: '🔴'
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    dotClass: 'bg-amber-400',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    calCardClass: 'bg-amber-50 border-amber-300 text-amber-950',
    calSubClass: 'text-amber-700',
    emoji: '🟡'
  },
  low: {
    id: 'low',
    label: 'Low',
    dotClass: 'bg-emerald-500',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    calCardClass: 'bg-emerald-50 border-emerald-300 text-emerald-950',
    calSubClass: 'text-emerald-700',
    emoji: '🟢'
  }
};

const getPriorityMeta = (priority) => PRIORITY_META[priority] || PRIORITY_META.medium;

const formatDueDate = (dateStr) => {
  if (!dateStr) return 'No due date';
  const today = getLocalDateStr(0);
  const tomorrow = getLocalDateStr(1);
  const yesterday = getLocalDateStr(-1);
  if (dateStr === today) return 'Today';
  if (dateStr === tomorrow) return 'Tomorrow';
  if (dateStr === yesterday) return 'Yesterday';
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    return dateObj.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
  } catch {
    return dateStr;
  }
};

const isOverdueDate = (dateStr) => {
  if (!dateStr) return false;
  return dateStr < getLocalDateStr(0);
};

const INITIAL_DATA = {
  mileage: 25750,
  fuelCap: 3000,
  location: { lat: 13.7563, lon: 100.5018, updatedAt: null },
  pockets: {
    fuel: {
      id: 'fuel',
      name: 'Bike & Fuel',
      emoji: '⛽',
      balance: 2850,
      percent: 20,
      isLocked: false,
      desc: 'Fuel, engine oil, and maintenance'
    },
    daily: {
      id: 'daily',
      name: 'Daily Essentials',
      emoji: '🍚',
      balance: 240,
      percent: 30,
      isLocked: false,
      desc: 'Daily meals, water, and necessities'
    },
    emergency: {
      id: 'emergency',
      name: 'Emergency Reserve',
      emoji: '🔒',
      balance: 1640,
      percent: 20,
      isLocked: true,
      desc: 'Locked safety net for rest or sick days'
    },
    treats: {
      id: 'treats',
      name: 'Treats & Dining',
      emoji: '🍗',
      balance: 180,
      percent: 20,
      isLocked: false,
      desc: 'Guilt-free rewards, coffee, and cravings'
    },
    bills: {
      id: 'bills',
      name: 'Monthly Bills',
      emoji: '🧾',
      balance: 450,
      percent: 10,
      isLocked: false,
      desc: 'Mobile data, rent, and utilities'
    }
  },
  parts: [
    { id: 'p1', name: 'Engine Oil (Semi-Synthetic)', lastMileage: 24000, intervalKm: 2000, warnBeforeKm: 300 },
    { id: 'p2', name: 'Spark Plug', lastMileage: 20000, intervalKm: 10000, warnBeforeKm: 500 },
    { id: 'p3', name: 'Front & Rear Brake Pads', lastMileage: 18000, intervalKm: 12000, warnBeforeKm: 500 },
    { id: 'p4', name: 'Air Filter', lastMileage: 18000, intervalKm: 12000, warnBeforeKm: 500 },
    { id: 'p5', name: 'Chain & Sprocket Set', lastMileage: 12000, intervalKm: 20000, warnBeforeKm: 500 },
    { id: 'p6', name: 'Front & Rear Tires', lastMileage: 12000, intervalKm: 20000, warnBeforeKm: 500 }
  ],
  weeklyChecks: [
    { id: 'w1', label: 'Check front & rear tire pressure', done: false },
    { id: 'w2', label: 'Inspect engine oil dipstick level', done: false },
    { id: 'w3', label: 'Clean & lubricate drive chain', done: false }
  ],
  todos: [
    {
      id: 'td1',
      title: 'Refine Personal Life OS workflow',
      status: 'in_progress',
      priority: 'high',
      dueDate: getLocalDateStr(2),
      startTime: '19:00',
      endTime: '20:30',
      remindTime: '21:00',
      remindEnabled: true,
      note: 'Streamline daily finances, bike care, and habits',
      subtasks: [
        { id: 'st1', text: 'Configure 5 MAKE Cloud Pockets', done: true },
        { id: 'st2', text: 'Set up mileage-based maintenance alerts', done: true },
        { id: 'st3', text: 'Track weekly habits consistently', done: false }
      ]
    },
    {
      id: 'td2',
      title: 'Pre-shift bike & tire check',
      status: 'in_progress',
      priority: 'high',
      dueDate: getLocalDateStr(0),
      startTime: '08:30',
      endTime: '09:00',
      repeat: 'daily',
      repeatEndDate: '',
      completedDates: [],
      remindTime: '08:15',
      remindEnabled: true,
      note: 'Daily safety check before riding',
      subtasks: [
        { id: 'st5', text: 'Check drive chain tension & lube', done: true },
        { id: 'st6', text: 'Verify tire pressure (29 / 33 PSI)', done: false }
      ]
    },
    {
      id: 'td3',
      title: 'Review study notes & practice coding',
      status: 'not_started',
      priority: 'medium',
      dueDate: getLocalDateStr(1),
      startTime: '20:00',
      endTime: '22:00',
      remindTime: '21:30',
      remindEnabled: true,
      note: 'Deep focus session without distractions',
      subtasks: [
        { id: 'st8', text: 'Summarize core concepts', done: false },
        { id: 'st9', text: 'Build a small hands-on exercise', done: false }
      ]
    },
    {
      id: 'td4',
      title: 'Settle monthly mobile data plan',
      status: 'completed',
      priority: 'low',
      dueDate: getLocalDateStr(-1),
      remindTime: '12:00',
      remindEnabled: false,
      note: 'Paid via Monthly Bills pocket',
      subtasks: [
        { id: 'st10', text: 'Transfer funds to Monthly Bills', done: true },
        { id: 'st11', text: 'Complete carrier payment', done: true }
      ]
    }
  ],
  habits: [
    {
      id: 'hb1',
      title: 'Split shift earnings into MAKE',
      emoji: '💰',
      completedDates: [
        getLocalDateStr(0),
        getLocalDateStr(-1),
        getLocalDateStr(-2),
        getLocalDateStr(-4),
        getLocalDateStr(-5)
      ]
    },
    {
      id: 'hb2',
      title: 'Stay within daily meal budget',
      emoji: '🥗',
      completedDates: [
        getLocalDateStr(-1),
        getLocalDateStr(-2),
        getLocalDateStr(-3),
        getLocalDateStr(-5)
      ]
    },
    {
      id: 'hb3',
      title: 'Quick tire & chain check',
      emoji: '🏍️',
      completedDates: [
        getLocalDateStr(0),
        getLocalDateStr(-3),
        getLocalDateStr(-6)
      ]
    }
  ],
  transactions: [
    {
      id: 't1',
      type: 'expense',
      pocketId: 'daily',
      amount: 60,
      note: 'Lunch & drinking water',
      date: new Date(Date.now() - 3600 * 1000 * 3).toISOString()
    },
    {
      id: 't2',
      type: 'expense',
      pocketId: 'fuel',
      amount: 100,
      note: 'Gasohol 95 refill',
      date: new Date(Date.now() - 3600 * 1000 * 6).toISOString()
    },
    {
      id: 't3',
      type: 'expense',
      pocketId: 'treats',
      amount: 189,
      note: 'KFC The Box set',
      date: new Date(Date.now() - 86400 * 1000 * 1).toISOString()
    },
    {
      id: 't4',
      type: 'shift',
      amount: 850,
      splits: { fuel: 170, daily: 255, emergency: 170, treats: 170, bills: 85 },
      note: 'Shift closed (+฿850)',
      date: new Date(Date.now() - 86400 * 1000 * 2).toISOString()
    },
    {
      id: 't5',
      type: 'expense',
      pocketId: 'daily',
      amount: 320,
      note: 'Groceries & meals',
      date: new Date(Date.now() - 86400 * 1000 * 3).toISOString()
    },
    {
      id: 't6',
      type: 'expense',
      pocketId: 'bills',
      amount: 450,
      note: 'Monthly mobile data',
      date: new Date(Date.now() - 86400 * 1000 * 5).toISOString()
    },
    {
      id: 't7',
      type: 'maintenance',
      pocketId: 'fuel',
      amount: 220,
      note: 'Engine oil & filter service',
      date: new Date(Date.now() - 86400 * 1000 * 7).toISOString()
    }
  ]
};

const POCKET_ORDER = ['fuel', 'daily', 'emergency', 'treats', 'bills'];

// ฟังก์ชันช่วยจัดรูปแบบตัวเลขและวันที่
const formatBaht = (num) => {
  return Number(num || 0).toLocaleString('en-US');
};

const formatTime = (isoString) => {
  try {
    const d = new Date(isoString);
    return d.toLocaleString('en-US', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '';
  }
};

// คำนวณสถานะอะไหล่แต่ละชิ้น (โทนสี Minimal ขาว-เทา)
const getPartStatus = (part, currentMileage) => {
  const nextMileage = part.lastMileage + part.intervalKm;
  const remaining = nextMileage - currentMileage;
  const used = Math.max(0, currentMileage - part.lastMileage);
  const progress = Math.min(100, Math.max(0, (used / part.intervalKm) * 100));

  let status = 'ok';
  let label = 'Optimal';
  let badgeClass = 'bg-zinc-100 text-zinc-600 border-zinc-200';
  let barClass = 'bg-zinc-700';

  if (remaining <= 0) {
    status = 'danger';
    label = 'Service Due';
    badgeClass = 'bg-zinc-900 text-white border-zinc-900';
    barClass = 'bg-zinc-900';
  } else if (remaining <= part.warnBeforeKm) {
    status = 'warn';
    label = 'Due Soon';
    badgeClass = 'bg-zinc-200 text-zinc-900 border-zinc-300';
    barClass = 'bg-zinc-800';
  }

  return { nextMileage, remaining, progress, status, label, badgeClass, barClass };
};

// ==========================================
// 2. Main Component: App
// ==========================================
export default function App() {
  // โหลดข้อมูลจาก localStorage หรือใช้ Seed Data
  const [data, setData] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...INITIAL_DATA,
          ...parsed,
          todos: parsed.todos || INITIAL_DATA.todos,
          habits: parsed.habits || INITIAL_DATA.habits
        };
      }
    } catch (e) {
      console.error('Failed to load state:', e);
    }
    return INITIAL_DATA;
  });

  // สถานะการซิงก์ขึ้น Firebase Cloud Firestore
  const [cloudConfig, setCloudConfig] = useState(() => {
    try {
      const savedCfg = localStorage.getItem(CLOUD_CFG_KEY);
      if (savedCfg) {
        const parsed = JSON.parse(savedCfg);
        return {
          configJson: parsed.configJson?.trim() ? parsed.configJson : DEFAULT_FIREBASE_CONFIG,
          syncKey: parsed.syncKey || 'my-personal-life'
        };
      }
    } catch {}
    return { configJson: DEFAULT_FIREBASE_CONFIG, syncKey: 'my-personal-life' };
  });
  const [cloudStatus, setCloudStatus] = useState('offline'); // 'offline' | 'connecting' | 'synced' | 'error'
  const [cloudErrorMsg, setCloudErrorMsg] = useState('');
  const [cloudDbRef, setCloudDbRef] = useState(null);
  const isRemoteUpdateRef = React.useRef(false);

  // เชื่อมต่อ Firebase อัตโนมัติเมื่อมี Config
  useEffect(() => {
    if (!cloudConfig?.configJson?.trim() || !cloudConfig?.syncKey?.trim()) {
      setCloudStatus('offline');
      setCloudErrorMsg('');
      setCloudDbRef(null);
      return;
    }

    let unsubscribeSnapshot = null;
    let isCancelled = false;

    const connectCloud = async () => {
      try {
        setCloudStatus('connecting');
        setCloudErrorMsg('');
        const parsedCfg = JSON.parse(cloudConfig.configJson);
        const appName = 'personal-life-sync-v2';
        const existingApp = getApps().find((a) => a.name === appName);
        const fbApp = existingApp || initializeApp(parsedCfg, appName);
        const db = getFirestore(fbApp);

        if (isCancelled) return;

        const cleanKey = cloudConfig.syncKey.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
        const docRef = doc(db, 'personal_life_workspaces', cleanKey);
        setCloudDbRef(docRef);

        unsubscribeSnapshot = onSnapshot(
          docRef,
          (snap) => {
            if (snap.exists()) {
              const remoteData = snap.data();
              if (remoteData?.payload) {
                isRemoteUpdateRef.current = true;
                setData((prev) => ({
                  ...prev,
                  ...remoteData.payload
                }));
              }
            } else {
              // อัปโหลดข้อมูลเริ่มต้นขึ้น Cloud ครั้งแรก
              setDoc(docRef, { payload: data, updatedAt: Date.now() }, { merge: true }).catch(() => {});
            }
            setCloudStatus('synced');
            setCloudErrorMsg('');
          },
          (err) => {
            console.error('Firestore sync error:', err);
            setCloudStatus('error');
            setCloudErrorMsg(err?.code || err?.message || 'Firestore permission denied');
          }
        );
      } catch (err) {
        console.error('Firebase init failed:', err);
        setCloudStatus('error');
        setCloudErrorMsg(err?.code || err?.message || 'Invalid JSON config');
      }
    };

    connectCloud();

    return () => {
      isCancelled = true;
      if (unsubscribeSnapshot) unsubscribeSnapshot();
    };
  }, [cloudConfig]);

  // บันทึกลง localStorage และซิงก์ขึ้น Firebase อัตโนมัติทุกครั้งที่ข้อมูลเปลี่ยน
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.error('Failed to save state:', e);
    }

    if (isRemoteUpdateRef.current) {
      isRemoteUpdateRef.current = false;
      return;
    }

    if (cloudDbRef && cloudStatus === 'synced') {
      setDoc(cloudDbRef, { payload: data, updatedAt: Date.now() }, { merge: true }).catch((e) => {
        console.error('Cloud push failed:', e);
      });
    }
  }, [data, cloudDbRef, cloudStatus]);

  // สถานะ UI หลัก
  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'shift' | 'tasks' | 'garage' | 'stats'
  const [showEmergency, setShowEmergency] = useState(false);
  const [weatherInfo, setWeatherInfo] = useState(null);
  const [toast, setToast] = useState(null);
  const [pushBanner, setPushBanner] = useState(null);
  const [notifPermission, setNotifPermission] = useState(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'default';
  });

  // Modals
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [capOverflowModal, setCapOverflowModal] = useState(null); // { excess: number }
  const [replacePartModal, setReplacePartModal] = useState(null); // part object
  const [editPartModal, setEditPartModal] = useState(null); // null | 'new' | part object
  const [editMileageModal, setEditMileageModal] = useState(false);
  const [todoModalOpen, setTodoModalOpen] = useState(false);
  const [todoPrefill, setTodoPrefill] = useState(null);
  const [editingTodo, setEditingTodo] = useState(null);

  // ดึงตำแหน่ง GPS ปัจจุบันอัตโนมัติ + พยากรณ์อากาศ & โอกาสเกิดฝน (Open-Meteo ฟรี ไม่ต้องใช้ API Key)
  useEffect(() => {
    const fetchWeatherForCoords = async (lat, lon) => {
      try {
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&daily=temperature_2m_max,precipitation_probability_max&timezone=auto`
        );
        const json = await res.json();
        const temp = Math.round(
          json.current_weather?.temperature ?? json.daily?.temperature_2m_max?.[0] ?? 32
        );
        const rainProb = Number(json.daily?.precipitation_probability_max?.[0] ?? 0);
        setWeatherInfo({ temp, rainProb, lat, lon });
      } catch (err) {
        console.error('Weather fetch failed:', err);
      }
    };

    const fallbackLat = data.location?.lat || 13.7563;
    const fallbackLon = data.location?.lon || 100.5018;
    fetchWeatherForCoords(fallbackLat, fallbackLon);

    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(4));
          const lon = Number(pos.coords.longitude.toFixed(4));
          fetchWeatherForCoords(lat, lon);
          setData((prev) => {
            if (prev.location?.lat === lat && prev.location?.lon === lon) return prev;
            return {
              ...prev,
              location: { lat, lon, updatedAt: Date.now() }
            };
          });
        },
        () => {
          // หากไม่ได้เปิดสิทธิ์ GPS จะใช้พิกัดล่าสุดที่บันทึกไว้หรือกรุงเทพฯ แทน
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 }
      );
    }
  }, []);

  // แสดง Toast แจ้งเตือนสั้นๆ
  const triggerToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 2800);
  };

  // ขอสิทธิ์แจ้งเตือน Browser Notification API
  const requestBrowserNotification = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      triggerToast('Notifications are not supported on this browser', 'warn');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === 'granted') {
        triggerToast('Daily reminders enabled');
        sendMobileNotification(
          'Personal Life • Reminders Active',
          'You will receive daily alerts for scheduled tasks and due bike maintenance.'
        );
      } else {
        triggerToast('Permission declined — using in-app banners instead', 'warn');
      }
    } catch {
      triggerToast('Unable to request notification permission', 'warn');
    }
  };

  // ส่งแจ้งเตือนทั้งแบบ Mobile Banner ในแอป และ Browser Notification จริง
  const sendMobileNotification = (title, body, targetTab = null) => {
    const id = Date.now();
    setPushBanner({ id, title, body, targetTab, time: 'Just now' });

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
      } catch {
        // ข้ามหากรันใน iframe ที่บล็อก Notification
      }
    }

    setTimeout(() => {
      setPushBanner((prev) => (prev?.id === id ? null : prev));
    }, 4500);
  };

  // อะไหล่ที่ถึงรอบหรือใกล้ถึงรอบเปลี่ยน (สำหรับแจ้งเตือนทุกวันจนกว่าจะเปลี่ยน)
  const dueParts = useMemo(() => {
    return data.parts
      .map((p) => ({ ...p, meta: getPartStatus(p, data.mileage) }))
      .filter((p) => p.meta.status !== 'ok')
      .sort((a, b) => a.meta.remaining - b.meta.remaining);
  }, [data.parts, data.mileage]);

  // แจ้งเตือนรายวันอัตโนมัติทุกวันหากมีอะไหล่ถึงรอบ/ใกล้ถึงรอบเปลี่ยน จนกว่าจะกดเปลี่ยน
  useEffect(() => {
    if (dueParts.length === 0) return;
    const todayStr = getLocalDateStr(0);
    const dailyKey = `daily_service_alert_${todayStr}_${dueParts.map((p) => p.id).join('_')}`;
    if (!sessionStorage.getItem(dailyKey)) {
      sessionStorage.setItem(dailyKey, '1');
      const topPart = dueParts[0];
      const msg =
        topPart.meta.remaining <= 0
          ? `${topPart.name} is overdue by ${formatBaht(Math.abs(topPart.meta.remaining))} km. Daily reminder until serviced.`
          : `${topPart.name} is due in ${formatBaht(topPart.meta.remaining)} km. Daily reminder until serviced.`;
      const timer = setTimeout(() => {
        sendMobileNotification('Daily Maintenance Reminder', msg, 'garage');
      }, 900);
      return () => clearTimeout(timer);
    }
  }, [dueParts]);

  // ระบบตรวจเช็กเวลาแจ้งเตือนงานอัตโนมัติทุก 15 วินาที
  useEffect(() => {
    const checkReminders = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentHHMM = `${hh}:${mm}`;
      const todayStr = getLocalDateStr(0);

      data.todos.forEach((todo) => {
        const isNotDone = !isTodoDoneOnDate(todo, todayStr);
        const isDueTodayOrUnset = !todo.dueDate || isTodoOnDate(todo, todayStr);
        if (todo.remindEnabled && isNotDone && isDueTodayOrUnset && todo.remindTime === currentHHMM) {
          const firedKey = `notified_${todo.id}_${todayStr}_${currentHHMM}`;
          if (!sessionStorage.getItem(firedKey)) {
            sessionStorage.setItem(firedKey, '1');
            sendMobileNotification(
              `Scheduled Task: ${todo.title}`,
              todo.note || 'Tap to review your checklist and update progress.',
              'tasks'
            );
          }
        }
      });
    };

    const timer = setInterval(checkReminders, 15000);
    return () => clearInterval(timer);
  }, [data.todos]);

  // ยอดเงินที่ใช้ได้วันนี้ (ไม่รวมงบฟุ่มเฟือย Treats & Dining)
  const essentialDailyBudget = data.pockets.daily.balance;

  // ==========================================
  // 4. ฟังก์ชันจัดการธุรกรรม การเงิน และรถ
  // ==========================================
  const handleAddExpense = (pocketId, amount, note) => {
    const val = Number(amount);
    if (!val || val <= 0) return;

    setData((prev) => {
      const target = prev.pockets[pocketId];
      if (!target) return prev;
      const newTx = {
        id: 'tx_' + Date.now(),
        type: 'expense',
        pocketId,
        amount: val,
        note: note?.trim() || `${target.name} expense`,
        date: new Date().toISOString()
      };
      return {
        ...prev,
        pockets: {
          ...prev.pockets,
          [pocketId]: {
            ...target,
            balance: Math.max(0, target.balance - val)
          }
        },
        transactions: [newTx, ...prev.transactions]
      };
    });
    setExpenseModalOpen(false);
    triggerToast(`Recorded -฿${formatBaht(val)}`);
  };

  const handleTransferDailyToTreats = () => {
    const leftover = data.pockets.daily.balance;
    if (leftover <= 0) return;

    setData((prev) => {
      const amt = prev.pockets.daily.balance;
      if (amt <= 0) return prev;
      const newTx = {
        id: 'tx_' + Date.now(),
        type: 'transfer',
        pocketId: 'treats',
        amount: amt,
        note: `Rolled over ฿${formatBaht(amt)} from Daily to Treats`,
        date: new Date().toISOString()
      };
      return {
        ...prev,
        pockets: {
          ...prev.pockets,
          daily: { ...prev.pockets.daily, balance: 0 },
          treats: { ...prev.pockets.treats, balance: prev.pockets.treats.balance + amt }
        },
        transactions: [newTx, ...prev.transactions]
      };
    });
    triggerToast(`Transferred ฿${formatBaht(leftover)} to Treats`);
  };

  const handleUndoTransaction = (tx) => {
    setData((prev) => {
      const updatedPockets = { ...prev.pockets };
      if ((tx.type === 'expense' || tx.type === 'maintenance') && tx.pocketId && updatedPockets[tx.pocketId]) {
        updatedPockets[tx.pocketId] = {
          ...updatedPockets[tx.pocketId],
          balance: updatedPockets[tx.pocketId].balance + Number(tx.amount || 0)
        };
      } else if (tx.type === 'shift' && tx.splits) {
        Object.entries(tx.splits).forEach(([pid, amt]) => {
          if (updatedPockets[pid]) {
            updatedPockets[pid] = {
              ...updatedPockets[pid],
              balance: Math.max(0, updatedPockets[pid].balance - Number(amt || 0))
            };
          }
        });
      } else if (tx.type === 'transfer' && tx.pocketId === 'treats') {
        const amt = Number(tx.amount || 0);
        updatedPockets.treats = {
          ...updatedPockets.treats,
          balance: Math.max(0, updatedPockets.treats.balance - amt)
        };
        updatedPockets.daily = {
          ...updatedPockets.daily,
          balance: updatedPockets.daily.balance + amt
        };
      }

      return {
        ...prev,
        pockets: updatedPockets,
        transactions: prev.transactions.filter((item) => item.id !== tx.id)
      };
    });
    triggerToast('Entry undone');
  };

  const handleCloseShift = (income, newMileage, splits) => {
    const netIncome = Number(income);
    if (!netIncome || netIncome <= 0) return;
    const odo = Number(newMileage) || data.mileage;

    let overflowExcess = 0;

    setData((prev) => {
      const nextPockets = { ...prev.pockets };
      POCKET_ORDER.forEach((pid) => {
        const addAmt = Number(splits[pid] || 0);
        nextPockets[pid] = {
          ...nextPockets[pid],
          balance: nextPockets[pid].balance + addAmt
        };
      });

      if (nextPockets.fuel.balance > prev.fuelCap) {
        overflowExcess = nextPockets.fuel.balance - prev.fuelCap;
      }

      const newTx = {
        id: 'tx_' + Date.now(),
        type: 'shift',
        amount: netIncome,
        splits,
        note: `Shift closed (+฿${formatBaht(netIncome)})`,
        date: new Date().toISOString()
      };

      return {
        ...prev,
        mileage: Math.max(prev.mileage, odo),
        pockets: nextPockets,
        transactions: [newTx, ...prev.transactions]
      };
    });

    setActiveTab('home');
    triggerToast(`Allocated +฿${formatBaht(netIncome)} across pockets`);

    if (overflowExcess > 0) {
      setCapOverflowModal({ excess: overflowExcess });
    }
  };

  const handleResolveCapOverflow = (mode) => {
    if (!capOverflowModal) return;
    const excess = capOverflowModal.excess;

    if (mode !== 'keep') {
      setData((prev) => {
        const halfEmer = Math.ceil(excess / 2);
        const halfTreats = excess - halfEmer;
        const addEmer = mode === 'all_emergency' ? excess : halfEmer;
        const addTreats = mode === 'split_50_50' ? halfTreats : 0;

        return {
          ...prev,
          pockets: {
            ...prev.pockets,
            fuel: {
              ...prev.pockets.fuel,
              balance: Math.max(0, prev.pockets.fuel.balance - excess)
            },
            emergency: {
              ...prev.pockets.emergency,
              balance: prev.pockets.emergency.balance + addEmer
            },
            treats: {
              ...prev.pockets.treats,
              balance: prev.pockets.treats.balance + addTreats
            }
          }
        };
      });
      triggerToast('Maintenance surplus reallocated');
    }
    setCapOverflowModal(null);
  };

  const handleToggleWeekly = (id) => {
    setData((prev) => ({
      ...prev,
      weeklyChecks: prev.weeklyChecks.map((w) => (w.id === id ? { ...w, done: !w.done } : w))
    }));
  };

  const handleResetWeekly = () => {
    setData((prev) => ({
      ...prev,
      weeklyChecks: prev.weeklyChecks.map((w) => ({ ...w, done: false }))
    }));
    triggerToast('Weekly checklist reset');
  };

  const handleReplacePart = (part, replacedMileage, cost) => {
    const odo = Number(replacedMileage) || data.mileage;
    const serviceCost = Number(cost) || 0;

    setData((prev) => {
      const updatedParts = prev.parts.map((p) =>
        p.id === part.id ? { ...p, lastMileage: odo } : p
      );
      const nextFuelBal =
        serviceCost > 0 ? Math.max(0, prev.pockets.fuel.balance - serviceCost) : prev.pockets.fuel.balance;

      const nextTransactions =
        serviceCost > 0
          ? [
              {
                id: 'tx_' + Date.now(),
                type: 'maintenance',
                pocketId: 'fuel',
                amount: serviceCost,
                note: `Service: ${part.name}`,
                date: new Date().toISOString()
              },
              ...prev.transactions
            ]
          : prev.transactions;

      return {
        ...prev,
        mileage: Math.max(prev.mileage, odo),
        parts: updatedParts,
        pockets: {
          ...prev.pockets,
          fuel: { ...prev.pockets.fuel, balance: nextFuelBal }
        },
        transactions: nextTransactions
      };
    });

    setReplacePartModal(null);
    triggerToast(`${part.name} cycle reset`);
  };

  const handleSavePart = (partObj) => {
    setData((prev) => {
      const exists = prev.parts.some((p) => p.id === partObj.id);
      const nextParts = exists
        ? prev.parts.map((p) => (p.id === partObj.id ? partObj : p))
        : [...prev.parts, partObj];
      return { ...prev, parts: nextParts };
    });
    setEditPartModal(null);
    triggerToast('Maintenance item saved');
  };

  const handleDeletePart = (partId) => {
    setData((prev) => ({
      ...prev,
      parts: prev.parts.filter((p) => p.id !== partId)
    }));
    setEditPartModal(null);
    triggerToast('Maintenance item deleted');
  };

  // ==========================================
  // 4.5 ฟังก์ชันจัดการ To-Do List (สถานะ + Repeat แยกรายวัน + Edit/Delete) & Habits
  // ==========================================
  const handleAddTodo = (newTodo) => {
    setData((prev) => ({
      ...prev,
      todos: [
        {
          id: 'td_' + Date.now(),
          completedDates: [],
          ...newTodo
        },
        ...prev.todos
      ]
    }));
    setTodoModalOpen(false);
    triggerToast(`Added "${newTodo.title}"`);
  };

  const handleUpdateTodo = (updatedTodo) => {
    setData((prev) => ({
      ...prev,
      todos: prev.todos.map((t) => (t.id === updatedTodo.id ? { ...t, ...updatedTodo } : t))
    }));
    setEditingTodo(null);
    triggerToast(`Updated "${updatedTodo.title}"`);
  };

  const handleChangeTodoStatus = (id, nextStatus, targetDateStr = getLocalDateStr(0)) => {
    setData((prev) => ({
      ...prev,
      todos: prev.todos.map((t) => {
        if (t.id !== id) return t;
        const isRepeat = t.repeat && t.repeat !== 'none';

        // กรณีเป็นงาน Repeat: เก็บหรือลบวันที่ทำเสร็จแยกเฉพาะวันนั้นๆ ไม่กระทบวันอื่น
        if (isRepeat) {
          const prevDates = Array.isArray(t.completedDates) ? t.completedDates : [];
          if (nextStatus === 'completed') {
            const nextDates = prevDates.includes(targetDateStr)
              ? prevDates
              : [...prevDates, targetDateStr];
            return { ...t, completedDates: nextDates };
          } else {
            const nextDates = prevDates.filter((d) => d !== targetDateStr);
            return { ...t, completedDates: nextDates, status: nextStatus };
          }
        }

        // กรณีเป็นงานปกติ (ไม่ Repeat)
        let nextSubtasks = t.subtasks || [];
        if (nextStatus === 'completed' && nextSubtasks.length > 0) {
          nextSubtasks = nextSubtasks.map((st) => ({ ...st, done: true }));
        } else if (nextStatus !== 'completed' && t.status === 'completed' && nextSubtasks.length > 0) {
          nextSubtasks = nextSubtasks.map((st, idx) =>
            idx === nextSubtasks.length - 1 ? { ...st, done: false } : st
          );
        }
        return { ...t, status: nextStatus, subtasks: nextSubtasks };
      })
    }));
    if (nextStatus === 'completed') {
      triggerToast('Completed for this date');
    } else if (nextStatus === 'in_progress') {
      triggerToast('Moved to In Progress');
    }
  };

  const handleToggleSubtask = (todoId, subId) => {
    let becameCompleted = false;
    setData((prev) => ({
      ...prev,
      todos: prev.todos.map((t) => {
        if (t.id !== todoId) return t;
        const updatedSubs = (t.subtasks || []).map((st) =>
          st.id === subId ? { ...st, done: !st.done } : st
        );
        const total = updatedSubs.length;
        const doneCount = updatedSubs.filter((st) => st.done).length;

        let nextStatus = t.status;
        if (total > 0 && doneCount === total) {
          nextStatus = 'completed';
          becameCompleted = true;
        } else if (doneCount > 0 && t.status === 'not_started') {
          nextStatus = 'in_progress';
        } else if (doneCount < total && t.status === 'completed') {
          nextStatus = 'in_progress';
        }

        return { ...t, subtasks: updatedSubs, status: nextStatus };
      })
    }));

    if (becameCompleted) {
      triggerToast('All steps completed — task archived');
    }
  };

  const handleAddSubtask = (todoId, text) => {
    if (!text.trim()) return;
    setData((prev) => ({
      ...prev,
      todos: prev.todos.map((t) => {
        if (t.id !== todoId) return t;
        const nextSubs = [
          ...(t.subtasks || []),
          { id: 'st_' + Date.now(), text: text.trim(), done: false }
        ];
        return {
          ...t,
          subtasks: nextSubs,
          status: t.status === 'completed' ? 'in_progress' : t.status
        };
      })
    }));
  };

  const handleDeleteSubtask = (todoId, subId) => {
    setData((prev) => ({
      ...prev,
      todos: prev.todos.map((t) => {
        if (t.id !== todoId) return t;
        const nextSubs = (t.subtasks || []).filter((st) => st.id !== subId);
        return { ...t, subtasks: nextSubs };
      })
    }));
  };

  const handleToggleTodoRemind = (id) => {
    setData((prev) => ({
      ...prev,
      todos: prev.todos.map((t) =>
        t.id === id ? { ...t, remindEnabled: !t.remindEnabled } : t
      )
    }));
  };

  const handleDeleteTodo = (id) => {
    setData((prev) => ({
      ...prev,
      todos: prev.todos.filter((t) => t.id !== id)
    }));
    triggerToast('Task deleted');
  };

  // จัดการ Habit Tracker รายสัปดาห์
  const handleToggleHabitDate = (habitId, dateStr) => {
    setData((prev) => ({
      ...prev,
      habits: (prev.habits || []).map((hb) => {
        if (hb.id !== habitId) return hb;
        const exists = hb.completedDates.includes(dateStr);
        const nextDates = exists
          ? hb.completedDates.filter((d) => d !== dateStr)
          : [...hb.completedDates, dateStr];
        return { ...hb, completedDates: nextDates };
      })
    }));
  };

  const handleAddHabit = (title, emoji) => {
    if (!title.trim()) return;
    setData((prev) => ({
      ...prev,
      habits: [
        ...(prev.habits || []),
        {
          id: 'hb_' + Date.now(),
          title: title.trim(),
          emoji: emoji || '•',
          completedDates: []
        }
      ]
    }));
    triggerToast(`Added habit "${title.trim()}"`);
  };

  const handleDeleteHabit = (habitId) => {
    setData((prev) => ({
      ...prev,
      habits: (prev.habits || []).filter((hb) => hb.id !== habitId)
    }));
    triggerToast('Habit removed');
  };

  const handleResetAllData = () => {
    setData(INITIAL_DATA);
    localStorage.removeItem(STORAGE_KEY);
    setSettingsModalOpen(false);
    triggerToast('Workspace reset to default values');
  };

  return (
    <div className="min-h-screen bg-zinc-200/70 flex justify-center font-['Inter',sans-serif] text-zinc-900 antialiased">
      {/* โหลดฟอนต์ Minimal Inter */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
        body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      {/* กรอบมือถือ Mobile-First โทนขาว-เทา */}
      <div className="w-full max-w-md min-h-screen bg-[#FAFAFA] border-x border-zinc-200/80 relative flex flex-col">
        {/* แถบ Push Notification ด้านบนสุดสไตล์ Minimal */}
        {pushBanner && (
          <div
            onClick={() => {
              if (pushBanner.targetTab) setActiveTab(pushBanner.targetTab);
              setPushBanner(null);
            }}
            className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-[390px] bg-zinc-900/95 backdrop-blur-md text-white p-3.5 rounded-2xl shadow-xl border border-zinc-800 cursor-pointer transition-all"
          >
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center shrink-0 mt-0.5">
                <BellRing className="w-4 h-4 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-medium uppercase tracking-widest text-zinc-400">
                    Personal Life
                  </span>
                  <span className="text-[10px] text-zinc-500">{pushBanner.time}</span>
                </div>
                <p className="text-xs font-semibold text-white mt-0.5 truncate">{pushBanner.title}</p>
                <p className="text-[11px] text-zinc-300 mt-0.5 line-clamp-2">{pushBanner.body}</p>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setPushBanner(null);
                }}
                className="text-zinc-500 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Toast แจ้งเตือนสั้นๆ */}
        {toast && !pushBanner && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-[380px]">
            <div
              className={`px-4 py-2.5 rounded-2xl shadow-lg text-xs font-medium flex items-center justify-center gap-2 text-white ${
                toast.type === 'warn' ? 'bg-zinc-700' : 'bg-zinc-900'
              }`}
            >
              <span>{toast.message}</span>
            </div>
          </div>
        )}

        {/* เนื้อหาหลักตามแท็บที่เลือก */}
        <div className="flex-1 overflow-y-auto pb-24">
          {activeTab === 'home' && (
            <HomeTab
              data={data}
              weatherInfo={weatherInfo}
              essentialDailyBudget={essentialDailyBudget}
              showEmergency={showEmergency}
              setShowEmergency={setShowEmergency}
              dueParts={dueParts}
              onOpenExpense={() => setExpenseModalOpen(true)}
              onGoShift={() => setActiveTab('shift')}
              onGoTasks={() => setActiveTab('tasks')}
              onGoGarage={() => setActiveTab('garage')}
              onGoStats={() => setActiveTab('stats')}
              onOpenSettings={() => setSettingsModalOpen(true)}
              cloudStatus={cloudStatus}
              onTransferDailyToTreats={handleTransferDailyToTreats}
              onChangeTodoStatus={handleChangeTodoStatus}
              onUndoTx={handleUndoTransaction}
            />
          )}

          {activeTab === 'stats' && (
            <StatsTab
              transactions={data.transactions}
              pockets={data.pockets}
              onOpenExpense={() => setExpenseModalOpen(true)}
            />
          )}

          {activeTab === 'shift' && (
            <ShiftTab
              data={data}
              onCloseShift={handleCloseShift}
              onOpenSettings={() => setSettingsModalOpen(true)}
            />
          )}

          {activeTab === 'tasks' && (
            <TasksTab
              todos={data.todos}
              habits={data.habits || []}
              notifPermission={notifPermission}
              onRequestNotif={requestBrowserNotification}
              onTestAlert={() => {
                const activeTask = data.todos.find((t) => t.status !== 'completed');
                sendMobileNotification(
                  activeTask ? `Reminder: ${activeTask.title}` : 'Daily Check-in',
                  activeTask
                    ? `Due ${formatDueDate(activeTask.dueDate)} at ${activeTask.remindTime}`
                    : 'Review your daily budget and habit streak.',
                  'tasks'
                );
              }}
              onOpenAddTodo={(prefill = null) => {
                setTodoPrefill(prefill);
                setTodoModalOpen(true);
              }}
              onOpenEditTodo={(todo) => setEditingTodo(todo)}
              onChangeStatus={handleChangeTodoStatus}
              onToggleSubtask={handleToggleSubtask}
              onAddSubtask={handleAddSubtask}
              onDeleteSubtask={handleDeleteSubtask}
              onToggleRemind={handleToggleTodoRemind}
              onDeleteTodo={handleDeleteTodo}
              onToggleHabitDate={handleToggleHabitDate}
              onAddHabit={handleAddHabit}
              onDeleteHabit={handleDeleteHabit}
            />
          )}

          {activeTab === 'garage' && (
            <GarageTab
              data={data}
              duePartsCount={dueParts.length}
              onOpenEditMileage={() => setEditMileageModal(true)}
              onToggleWeekly={handleToggleWeekly}
              onResetWeekly={handleResetWeekly}
              onOpenReplacePart={(part) => setReplacePartModal(part)}
              onOpenEditPart={(part) => setEditPartModal(part)}
              onOpenAddPart={() => setEditPartModal('new')}
            />
          )}
        </div>

        {/* แถบนำทางด้านล่าง Minimal 5 แท็บ */}
        <nav className="fixed bottom-0 w-full max-w-md bg-white/95 backdrop-blur-md border-t border-zinc-200/80 px-1.5 py-2 flex justify-around items-center z-30">
          <button
            onClick={() => setActiveTab('home')}
            className={`flex flex-col items-center gap-1 py-1.5 px-3 rounded-xl transition-all ${
              activeTab === 'home'
                ? 'text-zinc-900 bg-zinc-100 font-semibold'
                : 'text-zinc-400 hover:text-zinc-700'
            }`}
          >
            <Home className="w-4 h-4" />
            <span className="text-[10px] tracking-wide">Today</span>
          </button>

          <button
            onClick={() => setActiveTab('shift')}
            className={`flex flex-col items-center gap-1 py-1.5 px-3 rounded-xl transition-all ${
              activeTab === 'shift'
                ? 'text-zinc-900 bg-zinc-100 font-semibold'
                : 'text-zinc-400 hover:text-zinc-700'
            }`}
          >
            <Flag className="w-4 h-4" />
            <span className="text-[10px] tracking-wide">Shift</span>
          </button>

          <button
            onClick={() => setActiveTab('stats')}
            className={`flex flex-col items-center gap-1 py-1.5 px-3 rounded-xl transition-all ${
              activeTab === 'stats'
                ? 'text-zinc-900 bg-zinc-100 font-semibold'
                : 'text-zinc-400 hover:text-zinc-700'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span className="text-[10px] tracking-wide">Stats</span>
          </button>

          <button
            onClick={() => setActiveTab('tasks')}
            className={`flex flex-col items-center gap-1 py-1.5 px-3 rounded-xl transition-all relative ${
              activeTab === 'tasks'
                ? 'text-zinc-900 bg-zinc-100 font-semibold'
                : 'text-zinc-400 hover:text-zinc-700'
            }`}
          >
            <ListTodo className="w-4 h-4" />
            <span className="text-[10px] tracking-wide">Tasks</span>
            {data.todos.some((t) => !isTodoDoneOnDate(t, getLocalDateStr(0))) && (
              <span className="absolute top-1.5 right-2.5 w-1.5 h-1.5 rounded-full bg-zinc-900" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('garage')}
            className={`flex flex-col items-center gap-1 py-1.5 px-3 rounded-xl transition-all relative ${
              activeTab === 'garage'
                ? 'text-zinc-900 bg-zinc-100 font-semibold'
                : 'text-zinc-400 hover:text-zinc-700'
            }`}
          >
            <Wrench className="w-4 h-4" />
            <span className="text-[10px] tracking-wide">Garage</span>
            {dueParts.length > 0 && (
              <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-zinc-900 ring-2 ring-white" />
            )}
          </button>
        </nav>

        {/* ================= MODALS ================= */}
        {expenseModalOpen && (
          <ExpenseModal
            pockets={data.pockets}
            onClose={() => setExpenseModalOpen(false)}
            onSubmit={handleAddExpense}
          />
        )}

        {settingsModalOpen && (
          <SettingsModal
            data={data}
            cloudConfig={cloudConfig}
            cloudStatus={cloudStatus}
            cloudErrorMsg={cloudErrorMsg}
            onSaveCloud={(nextCfg) => {
              setCloudConfig(nextCfg);
              localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(nextCfg));
              triggerToast(nextCfg.configJson.trim() ? 'Connecting to Firebase Cloud...' : 'Cloud sync disabled');
            }}
            onClose={() => setSettingsModalOpen(false)}
            onSave={(newCap, newPercents) => {
              setData((prev) => {
                const updatedPockets = { ...prev.pockets };
                Object.entries(newPercents).forEach(([pid, pct]) => {
                  updatedPockets[pid] = { ...updatedPockets[pid], percent: pct };
                });
                return { ...prev, fuelCap: newCap, pockets: updatedPockets };
              });
              setSettingsModalOpen(false);
              triggerToast('Preferences saved');
            }}
            onReset={handleResetAllData}
          />
        )}

        {capOverflowModal && (
          <CapOverflowModal
            excess={capOverflowModal.excess}
            fuelCap={data.fuelCap}
            onResolve={handleResolveCapOverflow}
          />
        )}

        {replacePartModal && (
          <ReplacePartModal
            part={replacePartModal}
            currentMileage={data.mileage}
            fuelBalance={data.pockets.fuel.balance}
            onClose={() => setReplacePartModal(null)}
            onConfirm={handleReplacePart}
          />
        )}

        {editPartModal && (
          <EditPartModal
            part={editPartModal === 'new' ? null : editPartModal}
            currentMileage={data.mileage}
            onClose={() => setEditPartModal(null)}
            onSave={handleSavePart}
            onDelete={handleDeletePart}
          />
        )}

        {editMileageModal && (
          <EditMileageModal
            currentMileage={data.mileage}
            onClose={() => setEditMileageModal(false)}
            onSave={(val) => {
              setData((prev) => ({ ...prev, mileage: val }));
              setEditMileageModal(false);
              triggerToast(`Odometer updated to ${formatBaht(val)} km`);
            }}
          />
        )}

        {todoModalOpen && (
          <TodoFormModal
            prefill={todoPrefill}
            onClose={() => {
              setTodoModalOpen(false);
              setTodoPrefill(null);
            }}
            onSubmit={(newTodo) => {
              handleAddTodo(newTodo);
              setTodoPrefill(null);
            }}
          />
        )}

        {editingTodo && (
          <TodoFormModal
            initialTodo={editingTodo}
            onClose={() => setEditingTodo(null)}
            onSubmit={(updated) => handleUpdateTodo(updated)}
            onDelete={(id) => {
              handleDeleteTodo(id);
              setEditingTodo(null);
            }}
          />
        )}
      </div>
    </div>
  );
}

// ==========================================
// 5. แท็บ 1: Today (Minimal White & Gray Layout)
// ==========================================
function HomeTab({
  data,
  weatherInfo,
  essentialDailyBudget,
  showEmergency,
  setShowEmergency,
  dueParts,
  onOpenExpense,
  onGoShift,
  onGoTasks,
  onGoGarage,
  onGoStats,
  onOpenSettings,
  cloudStatus,
  onTransferDailyToTreats,
  onChangeTodoStatus,
  onUndoTx
}) {
  const [showPockets, setShowPockets] = useState(false);
  const fuelPercent = Math.min(100, Math.round((data.pockets.fuel.balance / data.fuelCap) * 100));
  const todayStr = getLocalDateStr(0);
  const activeTodos = data.todos.filter((t) => !isTodoDoneOnDate(t, todayStr));

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  });

  return (
    <div className="p-5 space-y-5">
      {/* Header: Minimal Personal Life */}
      <div className="flex items-center justify-between pt-1">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-[11px] uppercase tracking-widest text-zinc-400 font-medium">
              {todayFormatted}
            </p>
            <button
              onClick={onOpenSettings}
              className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-500 hover:text-zinc-900 transition"
              title="Cloud Sync Status"
            >
              {cloudStatus === 'synced' ? (
                <>
                  <Cloud className="w-2.5 h-2.5 text-zinc-900" />
                  <span className="text-zinc-800 font-medium">Synced</span>
                </>
              ) : cloudStatus === 'connecting' ? (
                <>
                  <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                  <span>Syncing...</span>
                </>
              ) : (
                <>
                  <CloudOff className="w-2.5 h-2.5" />
                  <span>Local</span>
                </>
              )}
            </button>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Personal Life</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onGoStats}
            className="p-2.5 bg-white rounded-full border border-zinc-200/80 text-zinc-500 hover:text-zinc-900 active:scale-95 transition"
            title="Monthly Spending Chart"
          >
            <BarChart3 className="w-4 h-4" />
          </button>
          <button
            onClick={onOpenSettings}
            className="p-2.5 bg-white rounded-full border border-zinc-200/80 text-zinc-500 hover:text-zinc-900 active:scale-95 transition"
            title="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* การ์ดสภาพอากาศ GPS & โอกาสเกิดฝนวันนี้ */}
      {weatherInfo && (
        <div className="bg-white rounded-2xl px-4 py-3 border border-zinc-200/80 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2.5">
            {weatherInfo.rainProb >= 40 ? (
              <CloudRain className="w-4 h-4 text-zinc-900 shrink-0" />
            ) : (
              <Sun className="w-4 h-4 text-zinc-700 shrink-0" />
            )}
            <div>
              <span className="font-semibold text-zinc-900">{weatherInfo.temp}°C Today</span>
              <span className="text-zinc-400 mx-1.5">•</span>
              <span
                className={
                  weatherInfo.rainProb >= 40 ? 'font-semibold text-zinc-900' : 'text-zinc-500'
                }
              >
                Rain chance {weatherInfo.rainProb}%
              </span>
            </div>
          </div>
          <span className="text-[10px] text-zinc-400 flex items-center gap-1">
            <MapPin className="w-3 h-3" /> GPS
          </span>
        </div>
      )}

      {/* 1. ยอดเงินที่ใช้ได้วันนี้ (เฉพาะ Daily Essentials ไม่รวม Treats/ฟุ่มเฟือย) */}
      <div className="bg-white rounded-3xl p-6 border border-zinc-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.02)]">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-500">Available Today</span>
          <span className="text-[11px] text-zinc-400 bg-zinc-100 px-2.5 py-0.5 rounded-full">
            Essentials Only
          </span>
        </div>

        <div className="mt-3 flex items-baseline gap-1.5">
          <span className="text-xl font-normal text-zinc-400">฿</span>
          <span className="text-4xl font-semibold tracking-tight text-zinc-900">
            {formatBaht(essentialDailyBudget)}
          </span>
        </div>

        <p className="text-[11px] text-zinc-400 mt-1.5">
          Excludes treats & indulgence budget (฿{formatBaht(data.pockets.treats.balance)} separate)
        </p>

        {/* แถบซ่อนเงินสำรองฉุกเฉิน */}
        <div className="mt-5 pt-3.5 border-t border-zinc-100 flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 text-zinc-500">
            <Lock className="w-3.5 h-3.5 text-zinc-400" />
            <span>Emergency Reserve</span>
            <span className="font-semibold text-zinc-800 ml-1">
              {showEmergency ? `฿${formatBaht(data.pockets.emergency.balance)}` : '••••'}
            </span>
          </div>
          <button
            onClick={() => setShowEmergency(!showEmergency)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 transition"
            title={showEmergency ? 'Hide reserve' : 'Reveal reserve'}
          >
            {showEmergency ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* 2. ปุ่มลัด (Quick Actions) */}
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={onOpenExpense}
          className="bg-white hover:bg-zinc-50 border border-zinc-200/90 text-zinc-900 rounded-2xl py-3.5 px-4 flex items-center justify-center gap-2 font-medium text-xs active:scale-[0.98] transition"
        >
          <Minus className="w-4 h-4 text-zinc-500" />
          Record Expense
        </button>

        <button
          onClick={onGoShift}
          className="bg-zinc-900 hover:bg-zinc-800 text-white rounded-2xl py-3.5 px-4 flex items-center justify-center gap-2 font-medium text-xs active:scale-[0.98] transition"
        >
          <Flag className="w-3.5 h-3.5 text-zinc-300" />
          Close Shift
        </button>
      </div>

      {/* 3. งานที่ต้องทำ (Focus Tasks) */}
      <div className="bg-white rounded-3xl p-5 border border-zinc-200/80 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-zinc-900">Focus Tasks</h2>
            <span className="text-[11px] font-medium bg-zinc-100 text-zinc-600 px-2 py-0.5 rounded-full">
              {activeTodos.length}
            </span>
          </div>
          <button
            onClick={onGoTasks}
            className="text-xs font-medium text-zinc-500 hover:text-zinc-900 flex items-center gap-0.5 transition"
          >
            View all <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {activeTodos.length === 0 ? (
          <p className="text-xs text-zinc-400 py-3 text-center">All clear for today.</p>
        ) : (
          <div className="space-y-2">
            {activeTodos.slice(0, 3).map((todo) => {
              const subs = todo.subtasks || [];
              const doneSubs = subs.filter((s) => s.done).length;
              const pct = subs.length > 0 ? Math.round((doneSubs / subs.length) * 100) : 0;
              const prio = getPriorityMeta(todo.priority);

              return (
                <div
                  key={todo.id}
                  className="p-3 rounded-2xl bg-zinc-50/80 border border-zinc-100 flex items-center justify-between gap-2.5"
                >
                  <button
                    onClick={() => onChangeTodoStatus(todo.id, 'completed', todayStr)}
                    className="flex items-center gap-3 min-w-0 text-left flex-1 group"
                    title="Mark complete"
                  >
                    <Circle className="w-4 h-4 text-zinc-300 group-hover:text-zinc-900 shrink-0 transition" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${prio.dotClass}`} />
                        <p className="text-xs font-medium text-zinc-800 truncate">{todo.title}</p>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] text-zinc-500">
                          {todo.status === 'in_progress' ? 'In Progress' : 'Not Started'}
                        </span>
                        {todo.dueDate && (
                          <span
                            className={`text-[10px] flex items-center gap-0.5 ${
                              isOverdueDate(todo.dueDate) && (!todo.repeat || todo.repeat === 'none')
                                ? 'text-zinc-900 font-semibold'
                                : 'text-zinc-400'
                            }`}
                          >
                            • {todo.repeat && todo.repeat !== 'none' ? `Repeats ${todo.repeat}` : formatDueDate(todo.dueDate)}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                  {subs.length > 0 && (
                    <span className="text-[11px] font-medium text-zinc-600 bg-white border border-zinc-200/80 px-2 py-0.5 rounded-lg shrink-0">
                      {pct}%
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. แจ้งเตือนเปลี่ยนอะไหล่ (แสดงเฉพาะเมื่อใกล้ถึงรอบหรือเลยรอบ และแจ้งเตือนทุกวันจนกว่าจะเปลี่ยน) */}
      {dueParts.length > 0 && (
        <div className="bg-zinc-900 text-white rounded-3xl p-4 space-y-2.5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-zinc-300" />
              <span className="text-xs font-semibold tracking-wide">
                Daily Service Reminder ({dueParts.length})
              </span>
            </div>
            <span className="text-[10px] text-zinc-400 bg-white/10 px-2 py-0.5 rounded-full">
              Alerts daily until serviced
            </span>
          </div>

          <div className="space-y-1.5">
            {dueParts.map((part) => (
              <button
                key={part.id}
                onClick={onGoGarage}
                className="w-full p-2.5 rounded-2xl bg-white/10 hover:bg-white/15 flex items-center justify-between text-left transition"
              >
                <div>
                  <p className="text-xs font-medium text-white">{part.name}</p>
                  <p className="text-[11px] text-zinc-300 mt-0.5">
                    {part.meta.remaining <= 0
                      ? `Overdue by ${formatBaht(Math.abs(part.meta.remaining))} km`
                      : `Due in ${formatBaht(part.meta.remaining)} km`}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 5. Cloud Pockets & Recent Activity (พับเก็บได้เพื่อให้หน้าหลักโปร่งสะอาด) */}
      <div className="bg-white rounded-3xl border border-zinc-200/80 overflow-hidden">
        <button
          onClick={() => setShowPockets(!showPockets)}
          className="w-full p-4 flex items-center justify-between text-left hover:bg-zinc-50/70 transition"
        >
          <div>
            <h2 className="text-xs font-semibold text-zinc-800">Cloud Pockets & Activity</h2>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              5 MAKE wallets & recent entries
            </p>
          </div>
          {showPockets ? (
            <ChevronUp className="w-4 h-4 text-zinc-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-zinc-400" />
          )}
        </button>

        {showPockets && (
          <div className="p-4 pt-1 border-t border-zinc-100 space-y-4">
            <div className="space-y-2">
              {POCKET_ORDER.map((pid) => {
                const p = data.pockets[pid];
                const isFuel = pid === 'fuel';
                const isEmer = pid === 'emergency';

                return (
                  <div
                    key={pid}
                    className="p-3 rounded-2xl bg-zinc-50 border border-zinc-100"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-zinc-800">{p.name}</span>
                          {p.isLocked && (
                            <span className="text-[10px] bg-zinc-200/80 text-zinc-600 px-1.5 py-0.5 rounded font-medium flex items-center gap-0.5">
                              <Lock className="w-2.5 h-2.5" /> Locked
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5">{p.desc}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-semibold text-zinc-900">
                          {isEmer && !showEmergency ? '••••' : `฿${formatBaht(p.balance)}`}
                        </p>
                        <p className="text-[10px] text-zinc-400">{p.percent}%</p>
                      </div>
                    </div>

                    {isFuel && (
                      <div className="mt-2.5 pt-2 border-t border-zinc-200/60">
                        <div className="flex justify-between text-[10px] mb-1 text-zinc-500">
                          <span>Maintenance Cap</span>
                          <span>
                            ฿{formatBaht(p.balance)} / ฿{formatBaht(data.fuelCap)} ({fuelPercent}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-zinc-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-zinc-800 rounded-full transition-all duration-500"
                            style={{ width: `${fuelPercent}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              onClick={onTransferDailyToTreats}
              disabled={data.pockets.daily.balance <= 0}
              className="w-full py-2.5 px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200/80 disabled:opacity-40 disabled:cursor-not-allowed text-zinc-800 text-xs font-medium flex items-center justify-center gap-1.5 transition"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 text-zinc-500" />
              Roll over leftover ฿{formatBaht(data.pockets.daily.balance)} to Treats
            </button>

            {/* ประวัติรายการล่าสุด */}
            <div className="pt-2 border-t border-zinc-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-700">Recent Entries</span>
                <span className="text-[10px] text-zinc-400">Tap trash to undo</span>
              </div>

              {data.transactions.length === 0 ? (
                <p className="text-center text-xs text-zinc-400 py-4">No transactions recorded</p>
              ) : (
                <div className="space-y-1.5">
                  {data.transactions.slice(0, 6).map((tx) => {
                    const isExpense = tx.type === 'expense' || tx.type === 'maintenance';
                    const isShift = tx.type === 'shift';

                    return (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between py-2 px-2.5 rounded-xl hover:bg-zinc-50 transition"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-zinc-800 truncate">{tx.note}</p>
                          <p className="text-[10px] text-zinc-400">{formatTime(tx.date)}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 ml-2">
                          <span
                            className={`text-xs font-semibold ${
                              isExpense
                                ? 'text-zinc-600'
                                : isShift
                                ? 'text-zinc-900'
                                : 'text-zinc-500'
                            }`}
                          >
                            {isExpense ? '-' : isShift ? '+' : ''}฿{formatBaht(tx.amount)}
                          </span>
                          <button
                            onClick={() => onUndoTx(tx)}
                            className="p-1 text-zinc-300 hover:text-zinc-800 rounded transition"
                            title="Undo entry"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ==========================================
// 7.5 แท็บ: Tasks (List + Weekly Apple Calendar View) & Habits
// ==========================================
function TasksTab({
  todos,
  habits,
  notifPermission,
  onRequestNotif,
  onTestAlert,
  onOpenAddTodo,
  onOpenEditTodo,
  onChangeStatus,
  onToggleSubtask,
  onAddSubtask,
  onDeleteSubtask,
  onToggleRemind,
  onDeleteTodo,
  onToggleHabitDate,
  onAddHabit,
  onDeleteHabit
}) {
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'calendar'
  const [calWeekOffset, setCalWeekOffset] = useState(0);
  const [selectedCalDate, setSelectedCalDate] = useState(() => getLocalDateStr(0));

  const [statusFilter, setStatusFilter] = useState('all');
  const [showCompleted, setShowCompleted] = useState(false);
  const [expandedIds, setExpandedIds] = useState(() => {
    const initial = {};
    todos.forEach((t) => {
      if (t.status === 'in_progress') initial[t.id] = true;
    });
    return initial;
  });
  const [newSubTexts, setNewSubTexts] = useState({});

  const [weekOffset, setWeekOffset] = useState(0);
  const [addingHabit, setAddingHabit] = useState(false);
  const [newHabitTitle, setNewHabitTitle] = useState('');

  // สร้างรายการ 7 วัน เรียงจากซ้ายไปขวาโดยให้วันล่าสุดอยู่ขวาสุด และย้อนอดีตไปทางซ้าย
  const weekDays = useMemo(() => {
    const days = [];
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    for (let i = 6; i >= 0; i--) {
      const offset = -(weekOffset * 7 + i);
      const dateStr = getLocalDateStr(offset);
      const d = new Date();
      d.setDate(d.getDate() + offset);
      days.push({
        dateStr,
        dayNum: d.getDate(),
        dayShort: dayNames[d.getDay()],
        isToday: offset === 0
      });
    }
    return days;
  }, [weekOffset]);

  // สร้างแถบ 7 วัน (Sun - Sat) สำหรับ Weekly Calendar สไตล์ Apple Calendar
  const calendarWeekDays = useMemo(() => {
    const today = new Date();
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay() + calWeekOffset * 7);

    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const arr = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dateStr = `${y}-${m}-${day}`;
      arr.push({
        dateStr,
        dayShort: dayNames[d.getDay()],
        dayNum: d.getDate(),
        monthShort: d.toLocaleDateString('en-US', { month: 'short' }),
        isToday: dateStr === getLocalDateStr(0)
      });
    }
    return arr;
  }, [calWeekOffset]);

  const calendarHours = useMemo(() => {
    const hrs = [];
    for (let h = 6; h <= 23; h++) {
      hrs.push(`${String(h).padStart(2, '0')}:00`);
    }
    return hrs;
  }, []);

  const dayCalendarTasks = useMemo(() => {
    return todos
      .filter((t) => isTodoOnDate(t, selectedCalDate))
      .sort((a, b) => (a.startTime || '99:99').localeCompare(b.startTime || '99:99'));
  }, [todos, selectedCalDate]);

  // คำนวณตำแหน่ง top และความสูง height (px) ของบล็อกงานตามเวลาเริ่ม-สิ้นสุดจริง (1 ชั่วโมง = 56px)
  const HOUR_HEIGHT = 56;
  const START_HOUR = 6;
  const END_HOUR = 24;

  const positionedCalendarEvents = useMemo(() => {
    const parseMins = (timeStr, fallbackMins) => {
      if (!timeStr || !timeStr.includes(':')) return fallbackMins;
      const [h, m] = timeStr.split(':').map(Number);
      return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
    };

    const items = dayCalendarTasks.map((ev) => {
      const startMins = parseMins(ev.startTime, 9 * 60);
      const rawEndMins = parseMins(ev.endTime, startMins + 60);
      const endMins = Math.max(startMins + 30, rawEndMins);

      const clampedStart = Math.max(START_HOUR * 60, startMins);
      const clampedEnd = Math.min(END_HOUR * 60, Math.max(clampedStart + 30, endMins));

      const topPx = ((clampedStart - START_HOUR * 60) / 60) * HOUR_HEIGHT;
      const heightPx = Math.max(32, ((clampedEnd - clampedStart) / 60) * HOUR_HEIGHT - 2);

      return { ...ev, startMins, endMins, topPx, heightPx, colIndex: 0, totalCols: 1 };
    });

    // จัดคอลัมน์อัตโนมัติหากมีงานเวลาชน/ซ้อนทับกัน
    for (let i = 0; i < items.length; i++) {
      const overlapping = items.filter(
        (other, idx) =>
          idx !== i && other.startMins < items[i].endMins && other.endMins > items[i].startMins
      );
      if (overlapping.length > 0) {
        const group = [items[i], ...overlapping].sort((a, b) =>
          a.startMins !== b.startMins ? a.startMins - b.startMins : a.id.localeCompare(b.id)
        );
        items[i].totalCols = group.length;
        items[i].colIndex = group.findIndex((g) => g.id === items[i].id);
      }
    }

    return items;
  }, [dayCalendarTasks]);

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const todayStr = getLocalDateStr(0);

  const activeTodos = useMemo(() => {
    const notDone = todos.filter((t) => !isTodoDoneOnDate(t, todayStr));
    if (statusFilter === 'all') return notDone;
    return notDone.filter((t) => t.status === statusFilter);
  }, [todos, statusFilter, todayStr]);

  const completedTodos = useMemo(() => {
    return todos.filter((t) => isTodoDoneOnDate(t, todayStr));
  }, [todos, todayStr]);

  const counts = useMemo(() => {
    const notDone = todos.filter((t) => !isTodoDoneOnDate(t, todayStr));
    return {
      in_progress: notDone.filter((t) => t.status === 'in_progress').length,
      not_started: notDone.filter((t) => t.status === 'not_started').length,
      completed: completedTodos.length
    };
  }, [todos, completedTodos, todayStr]);

  return (
    <div className="p-5 space-y-5">
      {/* Header + ปุ่มสลับ List / Calendar */}
      <div className="flex items-center justify-between pt-1">
        <div>
          <p className="text-[11px] uppercase tracking-widest text-zinc-400 font-medium">
            Workflow
          </p>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Tasks & Habits</h1>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex bg-zinc-200/70 p-0.5 rounded-full">
            <button
              onClick={() => setViewMode('list')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                viewMode === 'list' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-500'
              }`}
            >
              List
            </button>
            <button
              onClick={() => setViewMode('calendar')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                viewMode === 'calendar' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-500'
              }`}
            >
              Calendar
            </button>
          </div>

          <button
            onClick={() =>
              onOpenAddTodo(viewMode === 'calendar' ? { dueDate: selectedCalDate } : null)
            }
            className="flex items-center gap-1 text-xs font-medium bg-zinc-900 text-white px-3 py-2 rounded-full active:scale-95 transition"
          >
            <Plus className="w-3.5 h-3.5" /> New
          </button>
        </div>
      </div>

      {/* ================= มุมมอง CALENDAR (Apple Calendar Style) ================= */}
      {viewMode === 'calendar' && (
        <div className="space-y-4">
          {/* แถบเลือกสัปดาห์และวัน (Sun - Sat) */}
          <div className="bg-white rounded-3xl p-4 border border-zinc-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-900">
                {calendarWeekDays[0]?.monthShort} {calendarWeekDays[0]?.dayNum} –{' '}
                {calendarWeekDays[6]?.monthShort} {calendarWeekDays[6]?.dayNum}
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => {
                    setCalWeekOffset(0);
                    setSelectedCalDate(getLocalDateStr(0));
                  }}
                  className="px-2.5 py-1 rounded-full bg-zinc-100 hover:bg-zinc-200 text-[11px] font-medium text-zinc-700"
                >
                  Today
                </button>
                <button
                  onClick={() => setCalWeekOffset((w) => w - 1)}
                  className="p-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-600"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setCalWeekOffset((w) => w + 1)}
                  className="p-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-600"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {calendarWeekDays.map((day) => {
                const isSelected = day.dateStr === selectedCalDate;
                const hasEvents = todos.some((t) => isTodoOnDate(t, day.dateStr));
                return (
                  <button
                    key={day.dateStr}
                    onClick={() => setSelectedCalDate(day.dateStr)}
                    className={`py-2 rounded-2xl flex flex-col items-center gap-1 transition ${
                      isSelected
                        ? 'bg-zinc-900 text-white'
                        : day.isToday
                        ? 'bg-zinc-100 text-zinc-900'
                        : 'hover:bg-zinc-50 text-zinc-600'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-medium ${
                        isSelected ? 'text-zinc-300' : 'text-zinc-400'
                      }`}
                    >
                      {day.dayShort}
                    </span>
                    <span className="text-xs font-semibold">{day.dayNum}</span>
                    <span
                      className={`w-1 h-1 rounded-full ${
                        hasEvents
                          ? isSelected
                            ? 'bg-white'
                            : 'bg-zinc-900'
                          : 'bg-transparent'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* ตารางเวลา Timeline 06:00 - 23:00 น. (บล็อกงานยืดยาวตามช่วงเวลาจริงเหมือน Apple Calendar) */}
          <div className="bg-white rounded-3xl p-4 border border-zinc-200/80 space-y-2">
            <div className="flex items-center justify-between pb-1">
              <span className="text-xs font-semibold text-zinc-900">
                Schedule • {formatDueDate(selectedCalDate)}
              </span>
              <span className="text-[10px] text-zinc-400">Tap any slot to schedule</span>
            </div>

            <div
              className="relative select-none"
              style={{ height: `${calendarHours.length * HOUR_HEIGHT}px` }}
            >
              {/* เส้นตารางรายชั่วโมงพื้นหลัง (กดช่องว่างเพื่อสร้างงานตามชั่วโมงนั้นได้ทันที) */}
              {calendarHours.map((hourStr, idx) => {
                const hourPrefix = hourStr.slice(0, 2);
                return (
                  <div
                    key={hourStr}
                    onClick={() => {
                      const nextHour = String(Math.min(23, Number(hourPrefix) + 1)).padStart(
                        2,
                        '0'
                      );
                      onOpenAddTodo({
                        dueDate: selectedCalDate,
                        startTime: hourStr,
                        endTime: `${nextHour}:00`,
                        remindTime: hourStr
                      });
                    }}
                    style={{ top: `${idx * HOUR_HEIGHT}px`, height: `${HOUR_HEIGHT}px` }}
                    className="absolute inset-x-0 flex items-start gap-2.5 border-t border-zinc-100 hover:bg-zinc-50/90 cursor-pointer transition group"
                  >
                    <span className="text-[10px] font-medium text-zinc-400 w-10 pt-1 shrink-0">
                      {hourStr}
                    </span>
                    <div className="flex-1 h-full pt-1">
                      <span className="opacity-0 group-hover:opacity-100 text-[10px] text-zinc-400 transition">
                        + Add at {hourStr}
                      </span>
                    </div>
                  </div>
                );
              })}

              {/* ชั้นบล็อกงานที่ยืดความสูงตั้งแต่ startTime จนถึง endTime */}
              <div className="absolute top-0 bottom-0 left-12 right-0 pointer-events-none">
                {positionedCalendarEvents.map((ev) => {
                  const isDoneOnSelectedDay = isTodoDoneOnDate(ev, selectedCalDate);
                  const prio = getPriorityMeta(ev.priority);
                  const widthPct = 100 / ev.totalCols;
                  const leftPct = ev.colIndex * widthPct;
                  const isCompact = ev.heightPx < 48;

                  return (
                    <div
                      key={ev.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenEditTodo(ev);
                      }}
                      style={{
                        top: `${ev.topPx}px`,
                        height: `${ev.heightPx}px`,
                        left: `calc(${leftPct}% + 2px)`,
                        width: `calc(${widthPct}% - 4px)`
                      }}
                      className={`pointer-events-auto absolute rounded-xl border px-2.5 py-1.5 shadow-xs cursor-pointer overflow-hidden transition flex items-start justify-between gap-1.5 ${
                        isDoneOnSelectedDay
                          ? 'bg-zinc-100/95 border-zinc-200 text-zinc-400'
                          : prio.calCardClass
                      }`}
                    >
                      <div className="flex items-start gap-1.5 min-w-0 flex-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onChangeStatus(
                              ev.id,
                              isDoneOnSelectedDay ? 'in_progress' : 'completed',
                              selectedCalDate
                            );
                          }}
                          className="mt-0.5 shrink-0"
                          title={
                            isDoneOnSelectedDay
                              ? 'Uncheck for this date'
                              : 'Complete for this date'
                          }
                        >
                          {isDoneOnSelectedDay ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-zinc-500" />
                          ) : (
                            <Circle className="w-3.5 h-3.5 opacity-60 hover:opacity-100" />
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${prio.dotClass}`} />
                            <span
                              className={`text-xs font-semibold truncate ${
                                isDoneOnSelectedDay ? 'line-through' : ''
                              }`}
                            >
                              {ev.title}
                            </span>
                          </div>

                          {!isCompact && (
                            <p
                              className={`text-[10px] mt-0.5 truncate ${
                                isDoneOnSelectedDay ? 'text-zinc-400' : prio.calSubClass
                              }`}
                            >
                              {ev.startTime || '09:00'} – {ev.endTime || '10:00'}
                              {ev.repeat && ev.repeat !== 'none' ? ` • ${ev.repeat}` : ''}
                            </p>
                          )}
                        </div>
                      </div>

                      {!isCompact && (
                        <span className="text-[10px] opacity-60 shrink-0">Edit</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= มุมมอง LIST (Habits + Tasks) ================= */}
      {viewMode === 'list' && (
        <>
          {/* ส่วนที่ 1: Weekly Habits (เรียงย้อนหลังไปทางซ้าย) */}
          <div className="bg-white rounded-3xl p-5 border border-zinc-200/80 space-y-3.5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900">Weekly Habits</h2>
                <p className="text-[11px] text-zinc-400">Latest day on right, past days left</p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setWeekOffset((w) => w + 1)}
                  className="p-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-600"
                  title="Previous week"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setWeekOffset((w) => Math.max(0, w - 1))}
                  disabled={weekOffset === 0}
                  className="p-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200 disabled:opacity-30 text-zinc-600"
                  title="Next week"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setAddingHabit(!addingHabit)}
                  className="ml-1 px-2.5 py-1 rounded-full bg-zinc-900 text-white text-[11px] font-medium"
                >
                  + Habit
                </button>
              </div>
            </div>

            {addingHabit && (
              <div className="flex items-center gap-1.5 pt-1">
                <input
                  type="text"
                  value={newHabitTitle}
                  onChange={(e) => setNewHabitTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newHabitTitle.trim()) {
                      onAddHabit(newHabitTitle);
                      setNewHabitTitle('');
                      setAddingHabit(false);
                    }
                  }}
                  placeholder="New daily habit..."
                  className="flex-1 px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs focus:outline-none focus:border-zinc-900"
                  autoFocus
                />
                <button
                  onClick={() => {
                    if (newHabitTitle.trim()) {
                      onAddHabit(newHabitTitle);
                      setNewHabitTitle('');
                      setAddingHabit(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl bg-zinc-900 text-white text-xs font-medium"
                >
                  Add
                </button>
              </div>
            )}

            {/* หัวตาราง 7 วัน */}
            <div className="grid grid-cols-[1fr_repeat(7,26px)] items-center gap-1 pt-1 text-center">
              <span className="text-left text-[10px] font-medium text-zinc-400">Habit</span>
              {weekDays.map((d) => (
                <div key={d.dateStr} className="flex flex-col items-center">
                  <span className="text-[9px] text-zinc-400">{d.dayShort[0]}</span>
                  <span
                    className={`text-[10px] font-semibold mt-0.5 ${
                      d.isToday ? 'text-zinc-900 underline' : 'text-zinc-500'
                    }`}
                  >
                    {d.dayNum}
                  </span>
                </div>
              ))}
            </div>

            {/* รายการ Habit แต่ละแถว */}
            <div className="space-y-2">
              {habits.map((hb) => (
                <div
                  key={hb.id}
                  className="grid grid-cols-[1fr_repeat(7,26px)] items-center gap-1 py-1 group"
                >
                  <div className="flex items-center gap-1.5 min-w-0 pr-1">
                    <span className="text-xs shrink-0">{hb.emoji}</span>
                    <span className="text-xs font-medium text-zinc-800 truncate">{hb.title}</span>
                    <button
                      onClick={() => onDeleteHabit(hb.id)}
                      className="opacity-0 group-hover:opacity-100 text-zinc-300 hover:text-zinc-800 p-0.5 transition shrink-0"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>

                  {weekDays.map((d) => {
                    const done = (hb.completedDates || []).includes(d.dateStr);
                    return (
                      <button
                        key={d.dateStr}
                        onClick={() => onToggleHabitDate(hb.id, d.dateStr)}
                        className={`w-6 h-6 rounded-lg flex items-center justify-center transition mx-auto ${
                          done
                            ? 'bg-zinc-900 text-white'
                            : 'bg-zinc-100 hover:bg-zinc-200 text-transparent'
                        }`}
                      >
                        <Check className="w-3 h-3" />
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* ส่วนที่ 2: แถบแจ้งเตือน Reminder Bar */}
          <div className="bg-white rounded-2xl px-4 py-3 border border-zinc-200/80 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Bell className="w-4 h-4 text-zinc-700 shrink-0" />
              <span className="text-xs text-zinc-600 truncate">
                {notifPermission === 'granted'
                  ? 'Browser alerts active'
                  : 'Enable browser reminders'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {notifPermission !== 'granted' && (
                <button
                  onClick={onRequestNotif}
                  className="px-2.5 py-1 rounded-full bg-zinc-900 text-white text-[11px] font-medium"
                >
                  Enable
                </button>
              )}
              <button
                onClick={onTestAlert}
                className="px-2.5 py-1 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-[11px] font-medium"
              >
                Test Alert
              </button>
            </div>
          </div>

          {/* ส่วนที่ 3: ตัวกรองสถานะและรายการ Tasks */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              { id: 'all', label: `All (${counts.in_progress + counts.not_started})` },
              { id: 'in_progress', label: `In Progress (${counts.in_progress})` },
              { id: 'not_started', label: `Not Started (${counts.not_started})` }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition ${
                  statusFilter === tab.id
                    ? 'bg-zinc-900 text-white'
                    : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTodos.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 border border-zinc-200/80 text-center">
              <p className="text-xs text-zinc-400">No tasks in this view.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeTodos.map((todo) => {
                const subs = todo.subtasks || [];
                const doneCount = subs.filter((s) => s.done).length;
                const progressPct = subs.length > 0 ? Math.round((doneCount / subs.length) * 100) : 0;
                const isExpanded = !!expandedIds[todo.id];
                const prio = getPriorityMeta(todo.priority);

                return (
                  <div
                    key={todo.id}
                    className="bg-white rounded-3xl p-4 border border-zinc-200/80 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <button
                          onClick={() => onChangeStatus(todo.id, 'completed', todayStr)}
                          className="mt-0.5 text-zinc-300 hover:text-zinc-900 transition shrink-0"
                          title="Complete for today"
                        >
                          <Circle className="w-4 h-4" />
                        </button>

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`text-[10px] font-medium px-2 py-0.5 rounded-full border flex items-center gap-1 ${prio.badgeClass}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${prio.dotClass}`} />
                              {prio.label}
                            </span>

                            <button
                              onClick={() =>
                                onChangeStatus(
                                  todo.id,
                                  todo.status === 'in_progress' ? 'not_started' : 'in_progress',
                                  todayStr
                                )
                              }
                              className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${
                                todo.status === 'in_progress'
                                  ? 'bg-zinc-900 text-white border-zinc-900'
                                  : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                              }`}
                            >
                              {todo.status === 'in_progress' ? 'In Progress' : 'Not Started'}
                            </button>

                            {todo.dueDate && (
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1 border ${
                                  isOverdueDate(todo.dueDate) && (!todo.repeat || todo.repeat === 'none')
                                    ? 'bg-zinc-900 text-white border-zinc-900 font-semibold'
                                    : 'bg-zinc-50 text-zinc-600 border-zinc-200'
                                }`}
                              >
                                <Calendar className="w-2.5 h-2.5" />
                                {formatDueDate(todo.dueDate)}
                              </span>
                            )}

                            {todo.remindTime && (
                              <button
                                onClick={() => onToggleRemind(todo.id)}
                                className={`text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1 border ${
                                  todo.remindEnabled
                                    ? 'bg-zinc-100 text-zinc-800 border-zinc-300'
                                    : 'bg-zinc-50 text-zinc-400 border-zinc-200'
                                }`}
                              >
                                <Clock className="w-2.5 h-2.5" />
                                {todo.startTime && todo.endTime
                                  ? `${todo.startTime}-${todo.endTime}`
                                  : todo.startTime || todo.remindTime}
                              </button>
                            )}

                            {todo.repeat && todo.repeat !== 'none' && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700 border border-zinc-200 flex items-center gap-1">
                                <Repeat className="w-2.5 h-2.5" />
                                {todo.repeat}
                                {todo.repeatEndDate ? ` → ${todo.repeatEndDate}` : ''}
                              </span>
                            )}
                          </div>

                          <h3 className="text-sm font-medium text-zinc-900">{todo.title}</h3>
                          {todo.note && (
                            <p className="text-[11px] text-zinc-400 mt-0.5">{todo.note}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => onOpenEditTodo(todo)}
                          className="p-1.5 text-zinc-400 hover:text-zinc-900 rounded-lg"
                          title="Edit task / repeat"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => toggleExpand(todo.id)}
                          className="px-2 py-1 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-600 text-[10px] font-medium flex items-center gap-1"
                        >
                          <span>{subs.length > 0 ? `${doneCount}/${subs.length}` : 'Steps'}</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )}
                        </button>
                        <button
                          onClick={() => onDeleteTodo(todo.id)}
                          className="p-1.5 text-zinc-300 hover:text-zinc-800 rounded-lg"
                          title="Delete task"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                {subs.length > 0 && (
                  <div>
                    <div className="flex justify-between text-[10px] mb-1">
                      <span className="text-zinc-400">Progress</span>
                      <span className="font-semibold text-zinc-800">{progressPct}%</span>
                    </div>
                    <div className="w-full h-1 bg-zinc-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-zinc-900 rounded-full transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                )}

                {isExpanded && (
                  <div className="pt-2.5 border-t border-zinc-100 space-y-2">
                    {subs.map((st) => (
                      <div
                        key={st.id}
                        className="flex items-center justify-between gap-2 pl-1 py-1 rounded-xl hover:bg-zinc-50 group"
                      >
                        <button
                          onClick={() => onToggleSubtask(todo.id, st.id)}
                          className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                        >
                          {st.done ? (
                            <CheckCircle2 className="w-4 h-4 text-zinc-900 shrink-0" />
                          ) : (
                            <Circle className="w-4 h-4 text-zinc-300 shrink-0" />
                          )}
                          <span
                            className={`text-xs ${
                              st.done ? 'line-through text-zinc-400' : 'text-zinc-700'
                            }`}
                          >
                            {st.text}
                          </span>
                        </button>
                        <button
                          onClick={() => onDeleteSubtask(todo.id, st.id)}
                          className="opacity-0 group-hover:opacity-100 p-1 text-zinc-300 hover:text-zinc-800 transition"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}

                    <div className="flex items-center gap-1.5 pt-1">
                      <input
                        type="text"
                        value={newSubTexts[todo.id] || ''}
                        onChange={(e) =>
                          setNewSubTexts((prev) => ({ ...prev, [todo.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && (newSubTexts[todo.id] || '').trim()) {
                            onAddSubtask(todo.id, newSubTexts[todo.id]);
                            setNewSubTexts((prev) => ({ ...prev, [todo.id]: '' }));
                          }
                        }}
                        placeholder="+ Add a step..."
                        className="flex-1 px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs focus:outline-none focus:border-zinc-900"
                      />
                      <button
                        onClick={() => {
                          if ((newSubTexts[todo.id] || '').trim()) {
                            onAddSubtask(todo.id, newSubTexts[todo.id]);
                            setNewSubTexts((prev) => ({ ...prev, [todo.id]: '' }));
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl bg-zinc-900 text-white text-xs font-medium"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ส่วนที่ 4: งานที่เสร็จแล้ว (ซ่อนไว้ & กดดูย้อนหลังได้) */}
      {completedTodos.length > 0 && (
        <div className="pt-1">
          <button
            onClick={() => setShowCompleted(!showCompleted)}
            className="w-full py-2.5 px-4 rounded-2xl bg-zinc-200/60 hover:bg-zinc-200 text-zinc-600 text-xs font-medium flex items-center justify-between transition"
          >
            <span className="flex items-center gap-2">
              <Archive className="w-3.5 h-3.5 text-zinc-500" />
              Completed Today ({completedTodos.length})
            </span>
            {showCompleted ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {showCompleted && (
            <div className="mt-2.5 space-y-2">
              {completedTodos.map((todo) => (
                <div
                  key={todo.id}
                  className="bg-white/80 rounded-2xl p-3.5 border border-zinc-200/70 flex items-center justify-between gap-2"
                >
                  <button
                    onClick={() => onChangeStatus(todo.id, 'in_progress', todayStr)}
                    className="flex items-start gap-2.5 text-left flex-1 min-w-0"
                    title="Tap to restore for today"
                  >
                    <CheckCircle2 className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium line-through text-zinc-400 truncate">
                        {todo.title}
                      </p>
                      <p className="text-[10px] text-zinc-400">
                        {todo.repeat && todo.repeat !== 'none'
                          ? `Repeats ${todo.repeat} • Resets tomorrow`
                          : `Due ${formatDueDate(todo.dueDate)} • Tap to restore`}
                      </p>
                    </div>
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => onOpenEditTodo(todo)}
                      className="p-1.5 text-zinc-400 hover:text-zinc-900 rounded-lg"
                      title="Edit task"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onDeleteTodo(todo.id)}
                      className="p-1.5 text-zinc-300 hover:text-zinc-800 rounded-lg"
                      title="Delete permanently"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
        </>
      )}
    </div>
  );
}

// ==========================================
// 6. แท็บ: Stats (กราฟรายจ่ายรายเดือน)
// ==========================================
function StatsTab({ transactions, pockets, onOpenExpense }) {
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  const monthOptions = useMemo(() => {
    const opts = [];
    const base = new Date();
    for (let i = 0; i < 6; i++) {
      const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
      const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      opts.push({ val, label });
    }
    return opts;
  }, []);

  const { totalSpent, breakdown, monthExpenses } = useMemo(() => {
    const totals = { daily: 0, fuel: 0, treats: 0, bills: 0, emergency: 0 };
    let sum = 0;
    const filtered = transactions.filter((tx) => {
      if (tx.type !== 'expense' && tx.type !== 'maintenance') return false;
      const d = new Date(tx.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      return key === selectedMonth;
    });

    filtered.forEach((tx) => {
      const pid = tx.pocketId || 'daily';
      totals[pid] = (totals[pid] || 0) + Number(tx.amount || 0);
      sum += Number(tx.amount || 0);
    });

    const items = POCKET_ORDER.map((pid) => ({
      id: pid,
      name: pockets[pid].name,
      amount: totals[pid] || 0,
      pct: sum > 0 ? Math.round(((totals[pid] || 0) / sum) * 100) : 0
    })).sort((a, b) => b.amount - a.amount);

    return { totalSpent: sum, breakdown: items, monthExpenses: filtered };
  }, [transactions, pockets, selectedMonth]);

  return (
    <div className="p-5 space-y-5">
      <div className="flex items-center justify-between pt-1">
        <div>
          <p className="text-[11px] uppercase tracking-widest text-zinc-400 font-medium">
            Analytics
          </p>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Monthly Spending</h1>
        </div>
        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="bg-white border border-zinc-200 rounded-full px-3 py-1.5 text-xs font-medium text-zinc-800 focus:outline-none"
        >
          {monthOptions.map((m) => (
            <option key={m.val} value={m.val}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-3xl p-6 border border-zinc-200/80 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs text-zinc-400">Total Monthly Outflow</span>
            <p className="text-3xl font-semibold text-zinc-900 mt-1">฿{formatBaht(totalSpent)}</p>
          </div>
          <button
            onClick={onOpenExpense}
            className="px-3 py-2 rounded-full bg-zinc-900 text-white text-xs font-medium"
          >
            + Expense
          </button>
        </div>

        <div className="space-y-3 pt-2 border-t border-zinc-100">
          {breakdown.map((item) => (
            <div key={item.id} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-zinc-700">{item.name}</span>
                <span className="font-semibold text-zinc-900">
                  ฿{formatBaht(item.amount)} ({item.pct}%)
                </span>
              </div>
              <div className="w-full h-2 bg-zinc-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-zinc-900 rounded-full transition-all duration-500"
                  style={{ width: `${item.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-3xl p-5 border border-zinc-200/80 space-y-3">
        <h2 className="text-xs font-semibold text-zinc-800">
          Expense Log ({monthExpenses.length})
        </h2>
        {monthExpenses.length === 0 ? (
          <p className="text-xs text-zinc-400 text-center py-4">No expenses for this month.</p>
        ) : (
          <div className="space-y-2">
            {monthExpenses.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between py-2 border-b border-zinc-100 last:border-0"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-zinc-800 truncate">{tx.note}</p>
                  <p className="text-[10px] text-zinc-400">
                    {pockets[tx.pocketId]?.name} • {formatTime(tx.date)}
                  </p>
                </div>
                <span className="text-xs font-semibold text-zinc-900 shrink-0 ml-2">
                  -฿{formatBaht(tx.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ==========================================
// 7. แท็บ: Shift (ปิดกะ & แบ่งเงินเข้า Pocket)
// ==========================================
function ShiftTab({ data, onCloseShift, onOpenSettings }) {
  const [income, setIncome] = useState('');
  const [newMileage, setNewMileage] = useState(String(data.mileage));
  const [enabledPockets, setEnabledPockets] = useState({
    fuel: true,
    daily: true,
    emergency: true,
    treats: true,
    bills: true
  });

  const splits = useMemo(() => {
    const num = Number(income) || 0;
    const res = { fuel: 0, daily: 0, emergency: 0, treats: 0, bills: 0 };
    if (num <= 0) return res;

    const activeIds = POCKET_ORDER.filter((pid) => enabledPockets[pid]);
    const totalActiveWeight = activeIds.reduce(
      (sum, pid) => sum + (data.pockets[pid]?.percent || 0),
      0
    );

    if (totalActiveWeight <= 0) return res;

    let allocated = 0;
    activeIds.forEach((pid, idx) => {
      if (idx === activeIds.length - 1) {
        res[pid] = Math.max(0, num - allocated);
      } else {
        const share = Math.round((num * data.pockets[pid].percent) / totalActiveWeight);
        res[pid] = share;
        allocated += share;
      }
    });
    return res;
  }, [income, enabledPockets, data.pockets]);

  return (
    <div className="p-5 space-y-5">
      <div className="flex items-center justify-between pt-1">
        <div>
          <p className="text-[11px] uppercase tracking-widest text-zinc-400 font-medium">
            Income Allocation
          </p>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Close Shift</h1>
        </div>
        <button
          onClick={onOpenSettings}
          className="px-3 py-1.5 rounded-full bg-white border border-zinc-200 text-xs font-medium text-zinc-600"
        >
          Edit Ratios
        </button>
      </div>

      <div className="bg-white rounded-3xl p-5 border border-zinc-200/80 space-y-4">
        <div>
          <label className="text-xs font-medium text-zinc-500 block mb-1">
            Net Shift Earnings (THB)
          </label>
          <input
            type="number"
            value={income}
            onChange={(e) => setIncome(e.target.value)}
            placeholder="0"
            className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl text-2xl font-semibold text-zinc-900 focus:outline-none focus:border-zinc-900"
          />
        </div>

        <div>
          <label className="text-xs font-medium text-zinc-500 block mb-1">
            Ending Odometer (km)
          </label>
          <input
            type="number"
            value={newMileage}
            onChange={(e) => setNewMileage(e.target.value)}
            className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-2xl text-sm font-semibold text-zinc-900"
          />
        </div>
      </div>

      <div className="bg-white rounded-3xl p-5 border border-zinc-200/80 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-zinc-800">Pocket Distribution</h2>
          <span className="text-[10px] text-zinc-400">Tap to toggle pockets</span>
        </div>

        <div className="space-y-2">
          {POCKET_ORDER.map((pid) => {
            const p = data.pockets[pid];
            const active = enabledPockets[pid];
            return (
              <button
                key={pid}
                onClick={() => setEnabledPockets((prev) => ({ ...prev, [pid]: !prev[pid] }))}
                className={`w-full p-3 rounded-2xl border flex items-center justify-between transition ${
                  active
                    ? 'bg-zinc-50 border-zinc-300 text-zinc-900'
                    : 'bg-white border-zinc-100 text-zinc-400'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-4 h-4 rounded flex items-center justify-center ${
                      active ? 'bg-zinc-900 text-white' : 'border border-zinc-300'
                    }`}
                  >
                    {active && <Check className="w-3 h-3" />}
                  </div>
                  <span className="text-xs font-medium">{p.name}</span>
                  <span className="text-[10px] text-zinc-400">({p.percent}%)</span>
                </div>
                <span className="text-xs font-semibold">+฿{formatBaht(splits[pid])}</span>
              </button>
            );
          })}
        </div>
      </div>

      <button
        onClick={() => onCloseShift(income, newMileage, splits)}
        disabled={!income || Number(income) <= 0}
        className="w-full py-4 rounded-2xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white font-semibold text-sm transition"
      >
        Confirm & Allocate ฿{formatBaht(income || 0)}
      </button>
    </div>
  );
}

// ==========================================
// 7.2 แท็บ: Garage (ดูแลรถ & รอบเปลี่ยนอะไหล่)
// ==========================================
function GarageTab({
  data,
  duePartsCount,
  onOpenEditMileage,
  onToggleWeekly,
  onResetWeekly,
  onOpenReplacePart,
  onOpenEditPart,
  onOpenAddPart
}) {
  return (
    <div className="p-5 space-y-5">
      <div className="flex items-center justify-between pt-1">
        <div>
          <p className="text-[11px] uppercase tracking-widest text-zinc-400 font-medium">
            Maintenance
          </p>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Garage & Service</h1>
        </div>
        <button
          onClick={onOpenAddPart}
          className="flex items-center gap-1 text-xs font-medium bg-zinc-900 text-white px-3 py-2 rounded-full"
        >
          <Plus className="w-3.5 h-3.5" /> Add Part
        </button>
      </div>

      {/* การ์ดเลขไมล์ปัจจุบัน */}
      <div className="bg-white rounded-3xl p-5 border border-zinc-200/80 flex items-center justify-between">
        <div>
          <span className="text-xs text-zinc-400">Current Odometer</span>
          <p className="text-2xl font-semibold text-zinc-900 mt-0.5">
            {formatBaht(data.mileage)} <span className="text-sm font-normal text-zinc-400">km</span>
          </p>
        </div>
        <button
          onClick={onOpenEditMileage}
          className="px-3.5 py-2 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-medium flex items-center gap-1.5"
        >
          <Edit3 className="w-3.5 h-3.5" /> Update
        </button>
      </div>

      {/* เช็กลิสต์ตรวจรถประจำสัปดาห์ */}
      <div className="bg-white rounded-3xl p-5 border border-zinc-200/80 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-zinc-800">Weekly Pre-Ride Checklist</h2>
          <button
            onClick={onResetWeekly}
            className="text-[11px] text-zinc-400 hover:text-zinc-800 flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" /> Reset
          </button>
        </div>

        <div className="space-y-2">
          {data.weeklyChecks.map((item) => (
            <button
              key={item.id}
              onClick={() => onToggleWeekly(item.id)}
              className="w-full p-2.5 rounded-2xl bg-zinc-50 hover:bg-zinc-100 flex items-center gap-2.5 text-left transition"
            >
              {item.done ? (
                <CheckCircle2 className="w-4 h-4 text-zinc-900 shrink-0" />
              ) : (
                <Circle className="w-4 h-4 text-zinc-300 shrink-0" />
              )}
              <span
                className={`text-xs ${
                  item.done ? 'line-through text-zinc-400' : 'text-zinc-800 font-medium'
                }`}
              >
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* รายการอะไหล่และการบำรุงรักษาตามระยะ */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-zinc-800">
            Service Intervals ({data.parts.length})
          </h2>
          {duePartsCount > 0 && (
            <span className="text-[11px] font-medium text-zinc-900 bg-zinc-200 px-2.5 py-0.5 rounded-full">
              {duePartsCount} due
            </span>
          )}
        </div>

        <div className="space-y-2.5">
          {data.parts.map((part) => {
            const meta = getPartStatus(part, data.mileage);
            return (
              <div
                key={part.id}
                className="bg-white rounded-3xl p-4 border border-zinc-200/80 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-zinc-900 truncate">{part.name}</h3>
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-full border shrink-0 ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Last: {formatBaht(part.lastMileage)} km • Next: {formatBaht(meta.nextMileage)} km
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => onOpenEditPart(part)}
                      className="p-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-600"
                      title="Edit interval"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onOpenReplacePart(part)}
                      className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium"
                    >
                      Service
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-zinc-400">
                      {meta.remaining <= 0
                        ? `Overdue by ${formatBaht(Math.abs(meta.remaining))} km`
                        : `${formatBaht(meta.remaining)} km remaining`}
                    </span>
                    <span className="font-semibold text-zinc-700">{Math.round(meta.progress)}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${meta.barClass}`}
                      style={{ width: `${meta.progress}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ExpenseModal({ pockets, onClose, onSubmit }) {
  const [pocketId, setPocketId] = useState('daily');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-zinc-900">Record Expense</h3>
          <button onClick={onClose} className="p-1.5 rounded-full bg-zinc-100 text-zinc-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <label className="text-xs font-medium text-zinc-500 block mb-1.5">Select Pocket</label>
          <div className="grid grid-cols-2 gap-2">
            {POCKET_ORDER.map((pid) => {
              const p = pockets[pid];
              const selected = pocketId === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => setPocketId(pid)}
                  className={`p-2.5 rounded-2xl border text-left transition ${
                    selected
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-800 hover:bg-zinc-100'
                  }`}
                >
                  <p className="text-xs font-semibold truncate">{p.name}</p>
                  <p className={`text-[10px] mt-0.5 ${selected ? 'text-zinc-300' : 'text-zinc-400'}`}>
                    ฿{formatBaht(p.balance)}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-zinc-500 block mb-1">Amount (THB)</label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl text-xl font-semibold text-zinc-900 focus:outline-none focus:border-zinc-900"
            autoFocus
          />
        </div>

        <div>
          <label className="text-xs font-medium text-zinc-500 block mb-1">Note (Optional)</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g., Lunch, Fuel refill"
            className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs"
          />
        </div>

        <button
          type="button"
          onClick={() => onSubmit(pocketId, amount, note)}
          disabled={!amount || Number(amount) <= 0}
          className="w-full py-3.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white font-medium text-sm"
        >
          Confirm Expense
        </button>
      </div>
    </div>
  );
}

function CapOverflowModal({ excess, fuelCap, onResolve }) {
  const halfEmer = Math.ceil(excess / 2);
  const halfTreats = excess - halfEmer;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-3xl p-5 space-y-4">
        <div className="text-center pt-1">
          <h3 className="text-base font-semibold text-zinc-900">
            Maintenance Cap Exceeded (฿{formatBaht(fuelCap)})
          </h3>
          <p className="text-xs text-zinc-500 mt-1">
            You have a fuel efficiency surplus of{' '}
            <span className="font-semibold text-zinc-900">฿{formatBaht(excess)}</span>. How would
            you like to allocate it?
          </p>
        </div>

        <div className="space-y-2">
          <button
            onClick={() => onResolve('all_emergency')}
            className="w-full p-3.5 rounded-2xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-left transition"
          >
            <p className="text-xs font-semibold text-zinc-900">1. Save 100% to Emergency Reserve</p>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Add full +฿{formatBaht(excess)} to your locked reserve
            </p>
          </button>

          <button
            onClick={() => onResolve('split_50_50')}
            className="w-full p-3.5 rounded-2xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-left transition"
          >
            <p className="text-xs font-semibold text-zinc-900">2. Split 50 / 50 Reward</p>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              ฿{formatBaht(halfEmer)} to Emergency + ฿{formatBaht(halfTreats)} to Treats
            </p>
          </button>

          <button
            onClick={() => onResolve('keep')}
            className="w-full py-2.5 text-xs font-medium text-zinc-400 hover:text-zinc-700"
          >
            Keep in Bike & Fuel pocket
          </button>
        </div>
      </div>
    </div>
  );
}

function ReplacePartModal({ part, currentMileage, fuelBalance, onClose, onConfirm }) {
  const [mileage, setMileage] = useState(String(currentMileage));
  const [cost, setCost] = useState('');

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-zinc-900">Log Service: {part.name}</h3>
          <button onClick={onClose} className="p-1.5 rounded-full bg-zinc-100 text-zinc-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <label className="text-xs font-medium text-zinc-500 block mb-1">
            Odometer at Service (km)
          </label>
          <input
            type="number"
            value={mileage}
            onChange={(e) => setMileage(e.target.value)}
            className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-base font-semibold"
          />
          <p className="text-[11px] text-zinc-500 mt-1">
            Next service due at{' '}
            <span className="font-semibold text-zinc-900">
              {formatBaht((Number(mileage) || currentMileage) + part.intervalKm)} km
            </span>
          </p>
        </div>

        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="text-xs font-medium text-zinc-500">
              Service Cost (THB — deducted from Bike & Fuel)
            </label>
            <span className="text-[10px] text-zinc-400">Balance ฿{formatBaht(fuelBalance)}</span>
          </div>
          <input
            type="number"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
            placeholder="0"
            className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-semibold"
          />
        </div>

        <button
          onClick={() => onConfirm(part, mileage, cost)}
          className="w-full py-3.5 rounded-2xl bg-zinc-900 text-white font-medium text-sm"
        >
          Confirm & Reset Cycle
        </button>
      </div>
    </div>
  );
}

function EditPartModal({ part, currentMileage, onClose, onSave, onDelete }) {
  const [name, setName] = useState(part ? part.name : '');
  const [lastMileage, setLastMileage] = useState(String(part ? part.lastMileage : currentMileage));
  const [intervalKm, setIntervalKm] = useState(String(part ? part.intervalKm : 5000));
  const [warnBeforeKm, setWarnBeforeKm] = useState(String(part ? part.warnBeforeKm : 300));

  const handleSave = () => {
    if (!name.trim()) return;
    onSave({
      id: part ? part.id : 'p_' + Date.now(),
      name: name.trim(),
      lastMileage: Number(lastMileage) || 0,
      intervalKm: Math.max(100, Number(intervalKm) || 2000),
      warnBeforeKm: Math.max(50, Number(warnBeforeKm) || 300)
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-zinc-900">
            {part ? 'Edit Maintenance Item' : 'New Maintenance Item'}
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-full bg-zinc-100 text-zinc-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-xs font-medium text-zinc-500 block mb-1">Part Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Drive Belt, Roller Weights"
              className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-medium"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-xs font-medium text-zinc-500 block mb-1">
                Last Serviced (km)
              </label>
              <input
                type="number"
                value={lastMileage}
                onChange={(e) => setLastMileage(e.target.value)}
                className="w-full px-3.5 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-semibold"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-zinc-500 block mb-1">
                Interval (km)
              </label>
              <input
                type="number"
                value={intervalKm}
                onChange={(e) => setIntervalKm(e.target.value)}
                className="w-full px-3.5 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-semibold"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-500 block mb-1">
              Start Daily Reminder Before (km)
            </label>
            <input
              type="number"
              value={warnBeforeKm}
              onChange={(e) => setWarnBeforeKm(e.target.value)}
              className="w-full px-3.5 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-semibold"
            />
          </div>
        </div>

        <button
          onClick={handleSave}
          disabled={!name.trim()}
          className="w-full py-3 rounded-2xl bg-zinc-900 disabled:opacity-40 text-white font-medium text-sm"
        >
          Save Maintenance Item
        </button>

        {part && (
          <button
            onClick={() => onDelete(part.id)}
            className="w-full py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-600 text-xs font-medium"
          >
            Delete Item
          </button>
        )}
      </div>
    </div>
  );
}

function EditMileageModal({ currentMileage, onClose, onSave }) {
  const [val, setVal] = useState(String(currentMileage));

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-zinc-900">Update Odometer</h3>
          <button onClick={onClose} className="p-1.5 rounded-full bg-zinc-100 text-zinc-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <label className="text-xs font-medium text-zinc-500 block mb-1">
            Current Odometer (km)
          </label>
          <input
            type="number"
            value={val}
            onChange={(e) => setVal(e.target.value)}
            className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl text-xl font-semibold text-zinc-900"
            autoFocus
          />
        </div>

        <button
          onClick={() => onSave(Number(val) || currentMileage)}
          className="w-full py-3.5 rounded-2xl bg-zinc-900 text-white font-medium text-sm"
        >
          Save Odometer
        </button>
      </div>
    </div>
  );
}

function TodoFormModal({ initialTodo, prefill, onClose, onSubmit, onDelete }) {
  const isEditing = !!initialTodo;
  const [title, setTitle] = useState(initialTodo?.title || '');
  const [priority, setPriority] = useState(initialTodo?.priority || 'medium'); // 'high' | 'medium' | 'low'
  const [status, setStatus] = useState(initialTodo?.status || 'in_progress');
  const [dueDate, setDueDate] = useState(
    initialTodo?.dueDate || prefill?.dueDate || getLocalDateStr(0)
  );
  const [startTime, setStartTime] = useState(
    initialTodo?.startTime || prefill?.startTime || '09:00'
  );
  const [endTime, setEndTime] = useState(initialTodo?.endTime || prefill?.endTime || '10:30');
  const [repeat, setRepeat] = useState(initialTodo?.repeat || 'none'); // 'none' | 'daily' | 'weekly' | 'monthly'
  const [repeatEndDate, setRepeatEndDate] = useState(initialTodo?.repeatEndDate || '');
  const [remindTime, setRemindTime] = useState(
    initialTodo?.remindTime || prefill?.remindTime || '08:45'
  );
  const [remindEnabled, setRemindEnabled] = useState(
    initialTodo ? Boolean(initialTodo.remindEnabled) : true
  );
  const [note, setNote] = useState(initialTodo?.note || '');
  const [subtaskInput, setSubtaskInput] = useState('');
  const [subtasks, setSubtasks] = useState(initialTodo?.subtasks || []);

  const handleAddSubItem = () => {
    if (!subtaskInput.trim()) return;
    setSubtasks((prev) => [
      ...prev,
      { id: 'st_' + Date.now() + '_' + prev.length, text: subtaskInput.trim(), done: false }
    ]);
    setSubtaskInput('');
  };

  const handleSubmit = () => {
    if (!title.trim()) return;
    onSubmit({
      ...(initialTodo || {}),
      title: title.trim(),
      priority,
      status,
      dueDate,
      startTime,
      endTime,
      repeat,
      repeatEndDate: repeat !== 'none' ? repeatEndDate : '',
      completedDates: repeat !== 'none' ? initialTodo?.completedDates || [] : [],
      remindTime,
      remindEnabled,
      note: note.trim(),
      subtasks
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-zinc-900">
            {isEditing ? 'Edit Task / Event' : 'New Task / Event'}
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-full bg-zinc-100 text-zinc-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <label className="text-xs font-medium text-zinc-500 block mb-1">Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Weekend bike check, Review notes"
            className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-medium focus:outline-none focus:border-zinc-900"
            autoFocus
          />
        </div>

        {/* ระดับความสำคัญตามสี (แดง / เหลือง / เขียว) */}
        <div>
          <label className="text-xs font-medium text-zinc-500 block mb-1.5">Priority Level</label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'high', label: 'High (แดง)', dot: 'bg-red-500', active: 'border-red-500 bg-red-50 text-red-900' },
              { id: 'medium', label: 'Medium (เหลือง)', dot: 'bg-amber-400', active: 'border-amber-500 bg-amber-50 text-amber-900' },
              { id: 'low', label: 'Low (เขียว)', dot: 'bg-emerald-500', active: 'border-emerald-500 bg-emerald-50 text-emerald-900' }
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPriority(p.id)}
                className={`py-2 px-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition ${
                  priority === p.id ? p.active : 'border-zinc-200 bg-white text-zinc-600'
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-full ${p.dot}`} />
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="text-xs font-medium text-zinc-500 block mb-1">Status</label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setStatus('in_progress')}
                className={`py-2 px-2 rounded-xl border text-[11px] font-medium transition ${
                  status === 'in_progress'
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-zinc-200 text-zinc-500'
                }`}
              >
                In Progress
              </button>
              <button
                type="button"
                onClick={() => setStatus('not_started')}
                className={`py-2 px-2 rounded-xl border text-[11px] font-medium transition ${
                  status === 'not_started'
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-zinc-200 text-zinc-500'
                }`}
              >
                Not Started
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-500 block mb-1">Start Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-medium text-zinc-800"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="text-xs font-medium text-zinc-500 block mb-1">Start Time</label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold text-zinc-800"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-zinc-500 block mb-1">End Time</label>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold text-zinc-800"
            />
          </div>
        </div>

        {/* ตั้งค่า Repeat (ทุกวัน / ทุกสัปดาห์ / ทุกเดือน) และวันที่หยุดทำซ้ำ */}
        <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200/80 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Repeat className="w-3.5 h-3.5 text-zinc-700" />
              <span className="text-xs font-medium text-zinc-800">Repeat Schedule</span>
            </div>
            {repeat !== 'none' && (
              <span className="text-[10px] text-zinc-500">Resets daily automatically</span>
            )}
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {[
              { id: 'none', label: 'Never' },
              { id: 'daily', label: 'Daily' },
              { id: 'weekly', label: 'Weekly' },
              { id: 'monthly', label: 'Monthly' }
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRepeat(opt.id)}
                className={`py-1.5 rounded-xl border text-[11px] font-medium transition ${
                  repeat === opt.id
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'bg-white border-zinc-200 text-zinc-600'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {repeat !== 'none' && (
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-zinc-500">Stop Repeating On (Optional)</span>
              <div className="flex items-center gap-1">
                <input
                  type="date"
                  value={repeatEndDate}
                  min={dueDate}
                  onChange={(e) => setRepeatEndDate(e.target.value)}
                  className="px-2.5 py-1 bg-white border border-zinc-200 rounded-xl text-xs font-medium text-zinc-800"
                />
                {repeatEndDate && (
                  <button
                    type="button"
                    onClick={() => setRepeatEndDate('')}
                    className="p-1 text-zinc-400 hover:text-zinc-800"
                    title="Clear end date"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200/80 space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-zinc-700">
              Checklist Steps (Auto-calculates %)
            </label>
            <span className="text-[10px] text-zinc-400">{subtasks.length} steps</span>
          </div>

          <div className="flex gap-1.5">
            <input
              type="text"
              value={subtaskInput}
              onChange={(e) => setSubtaskInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSubItem();
                }
              }}
              placeholder="Add a step..."
              className="flex-1 px-3 py-1.5 bg-white border border-zinc-200 rounded-xl text-xs focus:outline-none focus:border-zinc-900"
            />
            <button
              type="button"
              onClick={handleAddSubItem}
              className="px-3 py-1.5 rounded-xl bg-zinc-900 text-white text-xs font-medium"
            >
              +
            </button>
          </div>

          {subtasks.length > 0 && (
            <div className="space-y-1 pt-1">
              {subtasks.map((st, idx) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border border-zinc-100 text-xs"
                >
                  <span className="truncate">
                    {idx + 1}. {st.text}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSubtasks((prev) => prev.filter((item) => item.id !== st.id))}
                    className="text-zinc-300 hover:text-zinc-800 p-0.5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200/80 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-zinc-700" />
              <span className="text-xs font-medium text-zinc-800">Scheduled Alert</span>
            </div>
            <button
              type="button"
              onClick={() => setRemindEnabled(!remindEnabled)}
              className={`w-10 h-5 rounded-full transition p-0.5 ${
                remindEnabled ? 'bg-zinc-900' : 'bg-zinc-300'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white transition-transform ${
                  remindEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {remindEnabled && (
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-zinc-500">Alert Time</span>
              <input
                type="time"
                value={remindTime}
                onChange={(e) => setRemindTime(e.target.value)}
                className="px-3 py-1.5 bg-white border border-zinc-200 rounded-xl text-xs font-semibold text-zinc-800"
              />
            </div>
          )}
        </div>

        <div>
          <label className="text-xs font-medium text-zinc-500 block mb-1">Note (Optional)</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Additional details..."
            className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs"
          />
        </div>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={!title.trim()}
          className="w-full py-3.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white font-medium text-sm"
        >
          {isEditing ? 'Save Changes' : 'Create Task'}
        </button>

        {isEditing && onDelete && (
          <button
            type="button"
            onClick={() => onDelete(initialTodo.id)}
            className="w-full py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-medium flex items-center justify-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete Task / Repeat Schedule
          </button>
        )}
      </div>
    </div>
  );
}

function SettingsModal({
  data,
  cloudConfig,
  cloudStatus,
  cloudErrorMsg,
  onSaveCloud,
  onClose,
  onSave,
  onReset
}) {
  const [cap, setCap] = useState(String(data.fuelCap));
  const [percents, setPercents] = useState(() => {
    const obj = {};
    POCKET_ORDER.forEach((pid) => {
      obj[pid] = data.pockets[pid].percent;
    });
    return obj;
  });
  const [cfgText, setCfgText] = useState(cloudConfig?.configJson || '');
  const [syncKey, setSyncKey] = useState(cloudConfig?.syncKey || 'my-personal-life');

  const totalPercent = Object.values(percents).reduce((sum, v) => sum + (Number(v) || 0), 0);

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-zinc-900">Preferences</h3>
          <button onClick={onClose} className="p-1.5 rounded-full bg-zinc-100 text-zinc-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ส่วนตั้งค่า Firebase Cloud Sync */}
        <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200/80 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Cloud className="w-4 h-4 text-zinc-800" />
              <span className="text-xs font-semibold text-zinc-900">Firebase Cloud Sync</span>
            </div>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white border border-zinc-200 text-zinc-600">
              {cloudStatus === 'synced'
                ? 'Connected'
                : cloudStatus === 'connecting'
                ? 'Connecting...'
                : cloudStatus === 'error'
                ? 'Config Error'
                : 'Offline'}
            </span>
          </div>

          <p className="text-[11px] text-zinc-500">
            Paste your Firebase Web Config JSON and use the same Sync ID on all devices to sync data in real time.
          </p>

          <div>
            <label className="text-[10px] font-medium text-zinc-500 block mb-1">
              Sync ID (Use same ID on phone & PC)
            </label>
            <input
              type="text"
              value={syncKey}
              onChange={(e) => setSyncKey(e.target.value)}
              placeholder="e.g., jaja-personal-life"
              className="w-full px-3 py-1.5 bg-white border border-zinc-200 rounded-xl text-xs font-medium"
            />
          </div>

          <div>
            <label className="text-[10px] font-medium text-zinc-500 block mb-1">
              Firebase Config (JSON)
            </label>
            <textarea
              rows={3}
              value={cfgText}
              onChange={(e) => setCfgText(e.target.value)}
              placeholder='{"apiKey":"...","authDomain":"...","projectId":"..."}'
              className="w-full px-3 py-1.5 bg-white border border-zinc-200 rounded-xl text-[11px] font-mono focus:outline-none focus:border-zinc-900"
            />
          </div>

          <button
            onClick={() => onSaveCloud({ configJson: cfgText, syncKey })}
            className="w-full py-2 rounded-xl bg-zinc-900 text-white text-xs font-medium hover:bg-zinc-800 transition"
          >
            Connect & Sync Cloud
          </button>

          {cloudStatus === 'error' && cloudErrorMsg && (
            <p className="text-[11px] text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              Error: {cloudErrorMsg}
            </p>
          )}
        </div>

        <div>
          <label className="text-xs font-medium text-zinc-500 block mb-1">
            Bike & Fuel Cap (THB)
          </label>
          <input
            type="number"
            value={cap}
            onChange={(e) => setCap(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-semibold"
          />
        </div>

        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <label className="text-xs font-medium text-zinc-500">Pocket Allocation (%)</label>
            <span
              className={`text-xs font-semibold ${
                totalPercent === 100 ? 'text-zinc-900' : 'text-zinc-500'
              }`}
            >
              Total {totalPercent}% {totalPercent === 100 ? '✓' : '(Must equal 100%)'}
            </span>
          </div>
          {POCKET_ORDER.map((pid) => (
            <div key={pid} className="flex items-center justify-between bg-zinc-50 px-3 py-2 rounded-xl">
              <span className="text-xs font-medium text-zinc-700">{data.pockets[pid].name}</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  value={percents[pid]}
                  onChange={(e) =>
                    setPercents((prev) => ({ ...prev, [pid]: Number(e.target.value) || 0 }))
                  }
                  className="w-16 px-2 py-1 text-right bg-white border border-zinc-200 rounded-lg text-xs font-semibold"
                />
                <span className="text-xs text-zinc-400">%</span>
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={() => onSave(Number(cap) || 3000, percents)}
          disabled={totalPercent !== 100}
          className="w-full py-3 rounded-2xl bg-zinc-900 disabled:opacity-40 text-white font-medium text-sm flex items-center justify-center gap-1.5"
        >
          <Check className="w-4 h-4" /> Save Preferences
        </button>

        <div className="pt-2 border-t border-zinc-100">
          <button
            onClick={onReset}
            className="w-full py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-600 text-xs font-medium flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset to Default Data
          </button>
        </div>
      </div>
    </div>
  );
}
