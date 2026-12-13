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
  Sparkles,
  Bell,
  BellRing,
  X,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Calendar,
  Flame,
  Archive,
  RotateCcw,
  AlertTriangle,
  Edit3,
  BarChart3,
  Cloud,
  CloudOff,
  RefreshCw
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
      dueDate: getLocalDateStr(2),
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
      title: 'Weekend pre-shift bike inspection',
      status: 'in_progress',
      dueDate: getLocalDateStr(0),
      remindTime: '20:30',
      remindEnabled: true,
      note: 'Ensure smooth rides before peak hours',
      subtasks: [
        { id: 'st5', text: 'Lubricate drive chain', done: true },
        { id: 'st6', text: 'Top up tire pressure (29 / 33 PSI)', done: false }
      ]
    },
    {
      id: 'td3',
      title: 'Review study notes & practice coding',
      status: 'not_started',
      dueDate: getLocalDateStr(1),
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
        const isNotDone = todo.status !== 'completed';
        const isDueTodayOrUnset = !todo.dueDate || todo.dueDate === todayStr;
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
  // 3. ฟังก์ชันจัดการธุรกรรมและการเงิน
  // ==========================================
  const handleAddExpense = (pocketId, amount, note) => {
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) return;

    const newTx = {
      id: 'tx_' + Date.now(),
      type: 'expense',
      pocketId,
      amount: numAmount,
      note: note.trim() || `Spent from ${data.pockets[pocketId].name}`,
      date: new Date().toISOString()
    };

    setData((prev) => ({
      ...prev,
      pockets: {
        ...prev.pockets,
        [pocketId]: {
          ...prev.pockets[pocketId],
          balance: Math.max(0, prev.pockets[pocketId].balance - numAmount)
        }
      },
      transactions: [newTx, ...prev.transactions].slice(0, 100)
    }));

    setExpenseModalOpen(false);
    triggerToast(`Deducted ฿${formatBaht(numAmount)} from ${data.pockets[pocketId].name}`);
  };

  const handleTransferDailyToTreats = () => {
    const leftover = data.pockets.daily.balance;
    if (leftover <= 0) {
      triggerToast('No remaining balance in Daily Essentials', 'warn');
      return;
    }

    const newTx = {
      id: 'tx_' + Date.now(),
      type: 'transfer',
      fromPocketId: 'daily',
      toPocketId: 'treats',
      amount: leftover,
      note: 'Moved leftover daily budget to Treats',
      date: new Date().toISOString()
    };

    setData((prev) => ({
      ...prev,
      pockets: {
        ...prev.pockets,
        daily: { ...prev.pockets.daily, balance: 0 },
        treats: { ...prev.pockets.treats, balance: prev.pockets.treats.balance + leftover }
      },
      transactions: [newTx, ...prev.transactions].slice(0, 100)
    }));

    triggerToast(`Moved ฿${formatBaht(leftover)} to Treats & Dining`);
  };

  const handleUndoTransaction = (tx) => {
    setData((prev) => {
      const updatedPockets = { ...prev.pockets };

      if (tx.type === 'expense' || tx.type === 'maintenance') {
        if (updatedPockets[tx.pocketId]) {
          updatedPockets[tx.pocketId] = {
            ...updatedPockets[tx.pocketId],
            balance: updatedPockets[tx.pocketId].balance + tx.amount
          };
        }
      } else if (tx.type === 'transfer') {
        if (updatedPockets[tx.fromPocketId] && updatedPockets[tx.toPocketId]) {
          updatedPockets[tx.fromPocketId] = {
            ...updatedPockets[tx.fromPocketId],
            balance: updatedPockets[tx.fromPocketId].balance + tx.amount
          };
          updatedPockets[tx.toPocketId] = {
            ...updatedPockets[tx.toPocketId],
            balance: Math.max(0, updatedPockets[tx.toPocketId].balance - tx.amount)
          };
        }
      } else if (tx.type === 'shift' && tx.splits) {
        Object.entries(tx.splits).forEach(([pid, amt]) => {
          if (updatedPockets[pid]) {
            updatedPockets[pid] = {
              ...updatedPockets[pid],
              balance: Math.max(0, updatedPockets[pid].balance - amt)
            };
          }
        });
      }

      return {
        ...prev,
        pockets: updatedPockets,
        transactions: prev.transactions.filter((item) => item.id !== tx.id)
      };
    });

    triggerToast('Entry undone and balance restored');
  };

  const handleCloseShift = (income, newMileage, splits) => {
    const numIncome = Number(income);
    const numMileage = Number(newMileage);

    const newFuelBalance = data.pockets.fuel.balance + (splits.fuel || 0);
    const excess = newFuelBalance - data.fuelCap;

    const newTx = {
      id: 'tx_' + Date.now(),
      type: 'shift',
      amount: numIncome,
      splits,
      note: `Shift closed (+฿${formatBaht(numIncome)})`,
      date: new Date().toISOString()
    };

    setData((prev) => {
      const nextPockets = { ...prev.pockets };
      Object.entries(splits).forEach(([pid, amt]) => {
        nextPockets[pid] = {
          ...nextPockets[pid],
          balance: nextPockets[pid].balance + amt
        };
      });

      return {
        ...prev,
        mileage: numMileage >= prev.mileage ? numMileage : prev.mileage,
        pockets: nextPockets,
        transactions: [newTx, ...prev.transactions].slice(0, 100)
      };
    });

    triggerToast(`Shift closed — ฿${formatBaht(numIncome)} allocated`);

    if (excess > 0) {
      setCapOverflowModal({ excess });
    } else {
      setActiveTab('home');
    }
  };

  const handleResolveCapOverflow = (mode) => {
    if (!capOverflowModal) return;
    const { excess } = capOverflowModal;

    if (mode === 'keep') {
      setCapOverflowModal(null);
      setActiveTab('home');
      triggerToast('Kept surplus in Bike & Fuel pocket');
      return;
    }

    if (mode === 'all_emergency') {
      const newTx = {
        id: 'tx_' + Date.now(),
        type: 'transfer',
        fromPocketId: 'fuel',
        toPocketId: 'emergency',
        amount: excess,
        note: 'Moved bike fund surplus to Emergency Reserve',
        date: new Date().toISOString()
      };

      setData((prev) => ({
        ...prev,
        pockets: {
          ...prev.pockets,
          fuel: { ...prev.pockets.fuel, balance: prev.pockets.fuel.balance - excess },
          emergency: { ...prev.pockets.emergency, balance: prev.pockets.emergency.balance + excess }
        },
        transactions: [newTx, ...prev.transactions].slice(0, 100)
      }));
      triggerToast(`Transferred ฿${formatBaht(excess)} to Emergency Reserve`);
    } else if (mode === 'split_50_50') {
      const halfEmergency = Math.ceil(excess / 2);
      const halfTreats = excess - halfEmergency;

      const tx1 = {
        id: 'tx_' + Date.now() + '_1',
        type: 'transfer',
        fromPocketId: 'fuel',
        toPocketId: 'emergency',
        amount: halfEmergency,
        note: 'Bike surplus split (50% Emergency)',
        date: new Date().toISOString()
      };
      const tx2 = {
        id: 'tx_' + Date.now() + '_2',
        type: 'transfer',
        fromPocketId: 'fuel',
        toPocketId: 'treats',
        amount: halfTreats,
        note: 'Bike surplus split (50% Treats)',
        date: new Date().toISOString()
      };

      setData((prev) => ({
        ...prev,
        pockets: {
          ...prev.pockets,
          fuel: { ...prev.pockets.fuel, balance: prev.pockets.fuel.balance - excess },
          emergency: { ...prev.pockets.emergency, balance: prev.pockets.emergency.balance + halfEmergency },
          treats: { ...prev.pockets.treats, balance: prev.pockets.treats.balance + halfTreats }
        },
        transactions: [tx2, tx1, ...prev.transactions].slice(0, 100)
      }));
      triggerToast(`Split surplus: ฿${formatBaht(halfEmergency)} saved, ฿${formatBaht(halfTreats)} to Treats`);
    }

    setCapOverflowModal(null);
    setActiveTab('home');
  };

  // ==========================================
  // 4. ฟังก์ชันจัดการอู่รถและอะไหล่
  // ==========================================
  const handleReplacePart = (part, replacedMileage, cost) => {
    const numMileage = Number(replacedMileage) || data.mileage;
    const numCost = Number(cost) || 0;

    setData((prev) => {
      const updatedParts = prev.parts.map((p) =>
        p.id === part.id ? { ...p, lastMileage: numMileage } : p
      );

      let updatedPockets = prev.pockets;
      let updatedTxs = prev.transactions;

      if (numCost > 0) {
        updatedPockets = {
          ...prev.pockets,
          fuel: {
            ...prev.pockets.fuel,
            balance: Math.max(0, prev.pockets.fuel.balance - numCost)
          }
        };
        updatedTxs = [
          {
            id: 'tx_' + Date.now(),
            type: 'maintenance',
            pocketId: 'fuel',
            amount: numCost,
            note: `Serviced ${part.name} (${formatBaht(numMileage)} km)`,
            date: new Date().toISOString()
          },
          ...prev.transactions
        ].slice(0, 100);
      }

      return {
        ...prev,
        mileage: Math.max(prev.mileage, numMileage),
        parts: updatedParts,
        pockets: updatedPockets,
        transactions: updatedTxs
      };
    });

    setReplacePartModal(null);
    triggerToast(`Updated service cycle for ${part.name}`);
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
    triggerToast('Maintenance item removed');
  };

  const handleToggleWeekly = (id) => {
    setData((prev) => ({
      ...prev,
      weeklyChecks: prev.weeklyChecks.map((w) =>
        w.id === id ? { ...w, done: !w.done } : w
      )
    }));
  };

  const handleResetWeekly = () => {
    setData((prev) => ({
      ...prev,
      weeklyChecks: prev.weeklyChecks.map((w) => ({ ...w, done: false }))
    }));
    triggerToast('Weekly checklist reset');
  };

  // ==========================================
  // 4.5 ฟังก์ชันจัดการ To-Do List (สถานะ + Sub-tasks) & Habits
  // ==========================================
  const handleAddTodo = (newTodo) => {
    setData((prev) => ({
      ...prev,
      todos: [
        {
          id: 'td_' + Date.now(),
          ...newTodo
        },
        ...prev.todos
      ]
    }));
    setTodoModalOpen(false);
    triggerToast(`Added "${newTodo.title}"`);
  };

  const handleChangeTodoStatus = (id, nextStatus) => {
    setData((prev) => ({
      ...prev,
      todos: prev.todos.map((t) => {
        if (t.id !== id) return t;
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
      triggerToast('Completed and archived');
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
              onOpenAddTodo={() => setTodoModalOpen(true)}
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
            {data.todos.some((t) => t.status !== 'completed') && (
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
          <AddTodoModal
            onClose={() => setTodoModalOpen(false)}
            onAdd={handleAddTodo}
          />
        )}
      </div>
    </div>
  );
}

// ==========================================
// 5. แท็บ 1: Today (Minimal White & Gray Layout)
//    ลำดับ: 1. ยอดเงินที่ใช้ได้วันนี้ (ไม่รวมงบฟุ่มเฟือย)
//          2. ปุ่มลัด
//          3. งานที่ต้องทำ
//          4. แจ้งเตือนเปลี่ยนอะไหล่ (แสดงเฉพาะเมื่อถึงเวลาเปลี่ยน)
//          5. กระเป๋าเงินและประวัติ (พับเก็บเพื่อความคลีน)
// ==========================================
function HomeTab({
  data,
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
  const activeTodos = data.todos.filter((t) => t.status !== 'completed');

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

              return (
                <div
                  key={todo.id}
                  className="p-3 rounded-2xl bg-zinc-50/80 border border-zinc-100 flex items-center justify-between gap-2.5"
                >
                  <button
                    onClick={() => onChangeTodoStatus(todo.id, 'completed')}
                    className="flex items-center gap-3 min-w-0 text-left flex-1 group"
                    title="Mark complete"
                  >
                    <Circle className="w-4 h-4 text-zinc-300 group-hover:text-zinc-900 shrink-0 transition" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-zinc-800 truncate">{todo.title}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] text-zinc-500">
                          {todo.status === 'in_progress' ? 'In Progress' : 'Not Started'}
                        </span>
                        {todo.dueDate && (
                          <span
                            className={`text-[10px] flex items-center gap-0.5 ${
                              isOverdueDate(todo.dueDate)
                                ? 'text-zinc-900 font-semibold'
                                : 'text-zinc-400'
                            }`}
                          >
                            • {formatDueDate(todo.dueDate)}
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
// 5.5 แท็บกราฟแท่งสรุปการใช้เงินรายเดือน (StatsTab)
// ==========================================
function StatsTab({ transactions, pockets, onOpenExpense }) {
  const [monthOffset, setMonthOffset] = useState(0); // 0 = เดือนปัจจุบัน, 1 = เดือนที่แล้ว

  // คำนวณเดือนและปีที่เลือก
  const targetDate = useMemo(() => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - monthOffset);
    return d;
  }, [monthOffset]);

  const monthLabel = targetDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric'
  });

  // กรองรายการเฉพาะเดือนที่เลือก และสรุปยอดรายรับ-รายจ่ายแยกตามกระเป๋า
  const summary = useMemo(() => {
    const targetYear = targetDate.getFullYear();
    const targetMonth = targetDate.getMonth();

    const byPocket = {
      daily: 0,
      fuel: 0,
      treats: 0,
      bills: 0,
      emergency: 0
    };

    let totalSpent = 0;
    let totalEarned = 0;
    const monthExpenses = [];

    transactions.forEach((tx) => {
      const txDate = new Date(tx.date);
      if (txDate.getFullYear() !== targetYear || txDate.getMonth() !== targetMonth) return;

      if (tx.type === 'expense' || tx.type === 'maintenance') {
        const pid = tx.pocketId || 'daily';
        byPocket[pid] = (byPocket[pid] || 0) + Number(tx.amount || 0);
        totalSpent += Number(tx.amount || 0);
        monthExpenses.push(tx);
      } else if (tx.type === 'shift') {
        totalEarned += Number(tx.amount || 0);
      }
    });

    // จัดเรียงหมวดหมู่จากใช้จ่ายมากไปน้อย
    const categories = POCKET_ORDER.map((pid) => ({
      id: pid,
      name: pockets[pid].name,
      amount: byPocket[pid] || 0,
      percent: totalSpent > 0 ? Math.round(((byPocket[pid] || 0) / totalSpent) * 100) : 0
    })).sort((a, b) => b.amount - a.amount);

    const maxAmount = Math.max(...categories.map((c) => c.amount), 1);

    return {
      totalSpent,
      totalEarned,
      netFlow: totalEarned - totalSpent,
      categories,
      maxAmount,
      monthExpenses
    };
  }, [transactions, pockets, targetDate]);

  // เฉดสีเทา-ดำไล่ระดับสำหรับกราฟแท่ง Minimal
  const barShades = ['bg-zinc-900', 'bg-zinc-700', 'bg-zinc-500', 'bg-zinc-400', 'bg-zinc-300'];

  return (
    <div className="p-5 space-y-5">
      {/* Header + ตัวเลือกเดือน */}
      <div className="flex items-center justify-between pt-1">
        <div>
          <p className="text-[11px] uppercase tracking-widest text-zinc-400 font-medium">
            Analytics
          </p>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Monthly Spending</h1>
        </div>

        <div className="flex items-center gap-1 bg-white border border-zinc-200/80 rounded-full px-2 py-1">
          <button
            onClick={() => setMonthOffset((m) => m + 1)}
            className="p-1 text-zinc-500 hover:text-zinc-900 rounded-full"
            title="Previous month"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs font-medium text-zinc-800 px-1.5 min-w-[96px] text-center">
            {monthLabel}
          </span>
          <button
            onClick={() => setMonthOffset((m) => Math.max(0, m - 1))}
            disabled={monthOffset === 0}
            className="p-1 text-zinc-500 hover:text-zinc-900 disabled:opacity-30 rounded-full"
            title="Next month"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* การ์ดสรุปยอดใช้จ่ายรวม & รายรับประจำเดือน */}
      <div className="bg-white rounded-3xl p-5 border border-zinc-200/80 space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-zinc-500">Total Spent in {monthLabel}</p>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="text-lg text-zinc-400">฿</span>
              <span className="text-3xl font-semibold tracking-tight text-zinc-900">
                {formatBaht(summary.totalSpent)}
              </span>
            </div>
          </div>
          <button
            onClick={onOpenExpense}
            className="px-3 py-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-medium flex items-center gap-1 transition"
          >
            <Plus className="w-3.5 h-3.5" /> Expense
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-zinc-100 text-xs">
          <div>
            <span className="text-zinc-400 block text-[11px]">Shift Income</span>
            <span className="font-semibold text-zinc-900 mt-0.5 block">
              +฿{formatBaht(summary.totalEarned)}
            </span>
          </div>
          <div>
            <span className="text-zinc-400 block text-[11px]">Net Saved</span>
            <span
              className={`font-semibold mt-0.5 block ${
                summary.netFlow >= 0 ? 'text-zinc-900' : 'text-zinc-500'
              }`}
            >
              {summary.netFlow >= 0
                ? `+฿${formatBaht(summary.netFlow)}`
                : `-฿${formatBaht(Math.abs(summary.netFlow))}`}
            </span>
          </div>
        </div>
      </div>

      {/* กราฟแท่งแนวตั้ง (Vertical Bar Chart) เปรียบเทียบทุกหมวดหมู่ */}
      <div className="bg-white rounded-3xl p-5 border border-zinc-200/80 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Spending by Category</h2>
            <p className="text-[11px] text-zinc-400">Breakdown across MAKE Cloud Pockets</p>
          </div>
        </div>

        {summary.totalSpent === 0 ? (
          <div className="py-10 text-center space-y-1">
            <p className="text-xs font-medium text-zinc-500">No expenses logged this month</p>
            <p className="text-[11px] text-zinc-400">Record daily expenses to visualize your breakdown</p>
          </div>
        ) : (
          <>
            {/* กราฟแท่ง 5 คอลัมน์ */}
            <div className="pt-4 pb-2 px-1 border-b border-zinc-100">
              <div className="grid grid-cols-5 gap-2.5 items-end h-40">
                {summary.categories.map((cat, idx) => {
                  const heightPct =
                    cat.amount > 0 ? Math.max(12, Math.round((cat.amount / summary.maxAmount) * 100)) : 4;
                  const shortLabel = cat.name.split(' ')[0];

                  return (
                    <div key={cat.id} className="flex flex-col items-center h-full justify-end">
                      <span className="text-[10px] font-semibold text-zinc-700 mb-1.5">
                        {cat.amount > 0 ? `฿${formatBaht(cat.amount)}` : '฿0'}
                      </span>
                      <div className="w-full max-w-[36px] bg-zinc-100 rounded-t-xl h-28 flex items-end overflow-hidden">
                        <div
                          className={`w-full rounded-t-xl transition-all duration-500 ${
                            cat.amount > 0 ? barShades[idx % barShades.length] : 'bg-zinc-200'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-medium text-zinc-500 mt-2 truncate w-full text-center">
                        {shortLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* รายละเอียดตัวเลขและสัดส่วน % ของแต่ละหมวด */}
            <div className="space-y-3 pt-1">
              {summary.categories.map((cat, idx) => (
                <div key={cat.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          cat.amount > 0 ? barShades[idx % barShades.length] : 'bg-zinc-200'
                        }`}
                      />
                      <span className="font-medium text-zinc-800">{cat.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-zinc-400">{cat.percent}%</span>
                      <span className="font-semibold text-zinc-900 min-w-[60px] text-right">
                        ฿{formatBaht(cat.amount)}
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        barShades[idx % barShades.length]
                      }`}
                      style={{ width: `${cat.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* รายการจ่ายของเดือนที่เลือก */}
      {summary.monthExpenses.length > 0 && (
        <div className="bg-white rounded-3xl p-5 border border-zinc-200/80 space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Expense Log ({summary.monthExpenses.length})
          </h3>
          <div className="space-y-2">
            {summary.monthExpenses.slice(0, 8).map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between py-1.5 border-b border-zinc-50 last:border-none"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-zinc-800 truncate">{tx.note}</p>
                  <p className="text-[10px] text-zinc-400">
                    {pockets[tx.pocketId]?.name || 'General'} • {formatTime(tx.date)}
                  </p>
                </div>
                <span className="text-xs font-semibold text-zinc-900 shrink-0 ml-2">
                  -฿{formatBaht(tx.amount)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// 6. แท็บ 2: Shift Closer (โทนขาว-เทา Minimal)
// ==========================================
function ShiftTab({ data, onCloseShift, onOpenSettings }) {
  const [income, setIncome] = useState('800');
  const [newMileage, setNewMileage] = useState(String(data.mileage + 85));
  const [checkedPockets, setCheckedPockets] = useState({
    fuel: false,
    daily: false,
    emergency: false,
    treats: false,
    bills: false
  });

  const numIncome = Math.max(0, Number(income) || 0);
  const numMileage = Number(newMileage) || data.mileage;
  const tripDistance = Math.max(0, numMileage - data.mileage);

  const splits = useMemo(() => {
    const res = {};
    let allocated = 0;
    POCKET_ORDER.forEach((pid) => {
      if (pid === 'emergency') return;
      const amt = Math.floor((numIncome * data.pockets[pid].percent) / 100);
      res[pid] = amt;
      allocated += amt;
    });
    res.emergency = Math.max(0, numIncome - allocated);
    return res;
  }, [numIncome, data.pockets]);

  const togglePocketCheck = (pid) => {
    setCheckedPockets((prev) => ({ ...prev, [pid]: !prev[pid] }));
  };

  const allChecked = POCKET_ORDER.every((pid) => checkedPockets[pid]);
  const projectedFuel = data.pockets.fuel.balance + (splits.fuel || 0);
  const willExceedCap = projectedFuel > data.fuelCap;

  return (
    <div className="p-5 space-y-5">
      <div className="flex items-center justify-between pt-1">
        <div>
          <p className="text-[11px] uppercase tracking-widest text-zinc-400 font-medium">
            End of Day
          </p>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Close Shift</h1>
        </div>
        <button
          onClick={onOpenSettings}
          className="text-xs font-medium text-zinc-600 bg-white px-3 py-1.5 rounded-full border border-zinc-200 hover:text-zinc-900 transition"
        >
          Edit Splits
        </button>
      </div>

      {/* กรอกรายได้และเลขไมล์ */}
      <div className="bg-white rounded-3xl p-5 border border-zinc-200/80 space-y-4">
        <div>
          <label className="text-xs font-medium text-zinc-500 block mb-1.5">
            Shift Earnings (THB)
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-normal text-zinc-400">
              ฿
            </span>
            <input
              type="number"
              value={income}
              onChange={(e) => setIncome(e.target.value)}
              placeholder="0"
              className="w-full pl-9 pr-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl text-xl font-semibold text-zinc-900 focus:outline-none focus:border-zinc-900"
            />
          </div>
          <div className="flex gap-1.5 mt-2.5">
            {[400, 600, 800, 1000, 1200].map((preset) => (
              <button
                key={preset}
                onClick={() => setIncome(String(preset))}
                className="flex-1 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-medium text-zinc-600 transition"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-zinc-100">
          <div className="flex justify-between items-center mb-1.5">
            <label className="text-xs font-medium text-zinc-500">Current Odometer (km)</label>
            <span className="text-[11px] text-zinc-400">
              Previous {formatBaht(data.mileage)} km
            </span>
          </div>
          <input
            type="number"
            value={newMileage}
            onChange={(e) => setNewMileage(e.target.value)}
            className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-2xl text-base font-semibold text-zinc-900 focus:outline-none focus:border-zinc-900"
          />
          {tripDistance > 0 && (
            <p className="text-[11px] text-zinc-500 mt-1.5">
              Distance covered today: +{formatBaht(tripDistance)} km
            </p>
          )}
        </div>
      </div>

      {/* โพยโอนเข้า 5 Cloud Pockets */}
      <div className="bg-white rounded-3xl p-5 border border-zinc-200/80 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">MAKE Allocation Checklist</h2>
            <p className="text-[11px] text-zinc-400">Check off as you move funds into each pocket</p>
          </div>
          <button
            onClick={() => {
              const target = !allChecked;
              const next = {};
              POCKET_ORDER.forEach((pid) => (next[pid] = target));
              setCheckedPockets(next);
            }}
            className="text-[11px] font-medium text-zinc-500 hover:text-zinc-900"
          >
            {allChecked ? 'Clear' : 'Check all'}
          </button>
        </div>

        <div className="space-y-2">
          {POCKET_ORDER.map((pid) => {
            const p = data.pockets[pid];
            const amt = splits[pid] || 0;
            const isChecked = checkedPockets[pid];

            return (
              <button
                key={pid}
                onClick={() => togglePocketCheck(pid)}
                className={`w-full p-3 rounded-2xl border flex items-center justify-between transition text-left ${
                  isChecked
                    ? 'bg-zinc-100/80 border-zinc-300'
                    : 'bg-zinc-50/70 border-zinc-100 hover:border-zinc-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-5 h-5 rounded-md flex items-center justify-center border transition ${
                      isChecked
                        ? 'bg-zinc-900 border-zinc-900 text-white'
                        : 'bg-white border-zinc-300'
                    }`}
                  >
                    {isChecked && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                  </div>
                  <div>
                    <p
                      className={`text-xs font-medium ${
                        isChecked ? 'line-through text-zinc-400' : 'text-zinc-800'
                      }`}
                    >
                      {p.name}
                    </p>
                    <p className="text-[10px] text-zinc-400">{p.percent}% share</p>
                  </div>
                </div>
                <span
                  className={`text-sm font-semibold ${
                    isChecked ? 'text-zinc-400' : 'text-zinc-900'
                  }`}
                >
                  +฿{formatBaht(amt)}
                </span>
              </button>
            );
          })}
        </div>

        {/* แจ้งเตือนล่วงหน้าหากกระเป๋ารถจะทะลุเพดาน Cap */}
        {willExceedCap && numIncome > 0 && (
          <div className="p-3.5 rounded-2xl bg-zinc-100 border border-zinc-200 text-xs text-zinc-700">
            <p className="font-semibold text-zinc-900">Bike & Fuel Cap Reached</p>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              New balance ฿{formatBaht(projectedFuel)} exceeds your ฿{formatBaht(data.fuelCap)} cap by{' '}
              <span className="font-semibold text-zinc-900">
                ฿{formatBaht(projectedFuel - data.fuelCap)}
              </span>
              . Confirm shift to allocate this surplus.
            </p>
          </div>
        )}
      </div>

      {/* ปุ่มยืนยันปิดกะ */}
      <button
        onClick={() => onCloseShift(numIncome, numMileage, splits)}
        disabled={numIncome <= 0}
        className="w-full py-4 rounded-2xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white font-medium text-sm flex items-center justify-center gap-2 active:scale-[0.99] transition"
      >
        <CheckCircle2 className="w-4 h-4" />
        Confirm & Record Shift
      </button>
    </div>
  );
}

// ==========================================
// 7. แท็บ 4: Garage (โทนขาว-เทา Minimal)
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
            Bike Care
          </p>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Garage</h1>
        </div>
        <button
          onClick={onOpenAddPart}
          className="flex items-center gap-1 text-xs font-medium bg-zinc-900 text-white px-3.5 py-2 rounded-full active:scale-95 transition"
        >
          <Plus className="w-3.5 h-3.5" /> Add Part
        </button>
      </div>

      {/* การ์ดเลขไมล์ปัจจุบัน & งบซ่อมรถ */}
      <div className="bg-zinc-900 text-white rounded-3xl p-5 flex items-center justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-zinc-400">Current Odometer</p>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-2xl font-semibold tracking-tight">{formatBaht(data.mileage)}</span>
            <span className="text-xs text-zinc-400">km</span>
          </div>
          <p className="text-[11px] text-zinc-300 mt-1.5">
            Maintenance reserve: ฿{formatBaht(data.pockets.fuel.balance)}
          </p>
        </div>
        <button
          onClick={onOpenEditMileage}
          className="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-medium flex items-center gap-1.5 transition"
        >
          <Edit3 className="w-3.5 h-3.5" /> Update
        </button>
      </div>

      {/* แบนเนอร์แจ้งเตือนรายวันเมื่อมีอะไหล่ถึงรอบเปลี่ยน */}
      {duePartsCount > 0 && (
        <div className="p-3.5 rounded-2xl bg-zinc-100 border border-zinc-200 flex items-center gap-2.5 text-xs text-zinc-700">
          <BellRing className="w-4 h-4 text-zinc-900 shrink-0" />
          <span>
            <strong className="font-semibold text-zinc-900">{duePartsCount} item(s)</strong> require
            attention. Daily reminders stay active until logged as serviced.
          </span>
        </div>
      )}

      {/* เช็กลิสต์ดูแลรถรายสัปดาห์ */}
      <div className="bg-white rounded-3xl p-5 border border-zinc-200/80 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900">Weekly Routine</h2>
          <button
            onClick={onResetWeekly}
            className="text-[11px] text-zinc-400 hover:text-zinc-900 font-medium"
          >
            Reset
          </button>
        </div>
        <div className="space-y-1">
          {data.weeklyChecks.map((item) => (
            <button
              key={item.id}
              onClick={() => onToggleWeekly(item.id)}
              className="w-full flex items-center gap-2.5 py-2 px-2 rounded-xl hover:bg-zinc-50 text-left transition"
            >
              {item.done ? (
                <CheckCircle2 className="w-4 h-4 text-zinc-900 shrink-0" />
              ) : (
                <Circle className="w-4 h-4 text-zinc-300 shrink-0" />
              )}
              <span
                className={`text-xs ${
                  item.done ? 'line-through text-zinc-400' : 'text-zinc-700 font-medium'
                }`}
              >
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* รายการอะไหล่ตามเลขไมล์ */}
      <div className="space-y-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 px-1">
          Service Intervals
        </h2>
        {data.parts.map((part) => {
          const meta = getPartStatus(part, data.mileage);
          return (
            <div
              key={part.id}
              className="bg-white rounded-3xl p-4 border border-zinc-200/80 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-zinc-900">{part.name}</span>
                    <span
                      className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-1">
                    Last {formatBaht(part.lastMileage)} km • Next at{' '}
                    <span className="text-zinc-700 font-medium">
                      {formatBaht(meta.nextMileage)} km
                    </span>
                  </p>
                </div>

                <button
                  onClick={() => onOpenEditPart(part)}
                  className="p-1.5 text-zinc-300 hover:text-zinc-700 rounded-lg"
                  title="Edit part"
                >
                  <Settings className="w-4 h-4" />
                </button>
              </div>

              {/* แถบ Progress ระยะทาง */}
              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-zinc-400">Every {formatBaht(part.intervalKm)} km</span>
                  <span
                    className={`font-medium ${
                      meta.status === 'ok' ? 'text-zinc-500' : 'text-zinc-900 font-semibold'
                    }`}
                  >
                    {meta.remaining <= 0
                      ? `Overdue ${formatBaht(Math.abs(meta.remaining))} km`
                      : `${formatBaht(meta.remaining)} km left`}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${meta.barClass}`}
                    style={{ width: `${meta.progress}%` }}
                  />
                </div>
              </div>

              <button
                onClick={() => onOpenReplacePart(part)}
                className="w-full py-2.5 rounded-xl bg-zinc-50 hover:bg-zinc-900 text-zinc-700 hover:text-white border border-zinc-200/80 hover:border-zinc-900 text-xs font-medium transition"
              >
                Mark as Serviced
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ==========================================
// 7.5 แท็บ: Tasks & Weekly Habits (โทนขาว-เทา Minimal)
// ==========================================
function TasksTab({
  todos,
  habits,
  notifPermission,
  onRequestNotif,
  onTestAlert,
  onOpenAddTodo,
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

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const activeTodos = useMemo(() => {
    const notDone = todos.filter((t) => t.status !== 'completed');
    if (statusFilter === 'all') return notDone;
    return notDone.filter((t) => t.status === statusFilter);
  }, [todos, statusFilter]);

  const completedTodos = useMemo(() => {
    return todos.filter((t) => t.status === 'completed');
  }, [todos]);

  const counts = useMemo(() => {
    return {
      in_progress: todos.filter((t) => t.status === 'in_progress').length,
      not_started: todos.filter((t) => t.status === 'not_started').length,
      completed: completedTodos.length
    };
  }, [todos, completedTodos]);

  return (
    <div className="p-5 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between pt-1">
        <div>
          <p className="text-[11px] uppercase tracking-widest text-zinc-400 font-medium">
            Workflow
          </p>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Tasks & Habits</h1>
        </div>
        <button
          onClick={onOpenAddTodo}
          className="flex items-center gap-1 text-xs font-medium bg-zinc-900 text-white px-3.5 py-2 rounded-full active:scale-95 transition"
        >
          <Plus className="w-3.5 h-3.5" /> New Task
        </button>
      </div>

      {/* ส่วนที่ 1: Weekly Habits (เรียงย้อนหลังไปทางซ้าย) */}
      <div className="bg-white rounded-3xl p-5 border border-zinc-200/80 space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Weekly Habits</h2>
            <p className="text-[10px] text-zinc-400">
              {weekOffset === 0 ? 'Past 7 days (oldest to newest)' : `${weekOffset} week(s) ago`}
            </p>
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
              className="ml-1 px-2.5 py-1 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-[11px] font-medium"
            >
              + Habit
            </button>
          </div>
        </div>

        {/* ฟอร์มเพิ่ม Habit ใหม่ */}
        {addingHabit && (
          <div className="p-2.5 rounded-2xl bg-zinc-50 border border-zinc-200 flex items-center gap-2">
            <input
              type="text"
              value={newHabitTitle}
              onChange={(e) => setNewHabitTitle(e.target.value)}
              placeholder="e.g., Save daily, Drink 2L water"
              className="flex-1 bg-white border border-zinc-200 rounded-xl px-3 py-1.5 text-xs focus:outline-none focus:border-zinc-900"
            />
            <button
              onClick={() => {
                if (newHabitTitle.trim()) {
                  onAddHabit(newHabitTitle, '•');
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

        {/* ตารางวันที่ 7 ช่อง */}
        <div className="space-y-2">
          <div className="grid grid-cols-[1fr_repeat(7,26px)] gap-1 items-center text-center">
            <span className="text-left text-[10px] font-medium text-zinc-400">Routine</span>
            {weekDays.map((d) => (
              <div key={d.dateStr} className="flex flex-col items-center">
                <span
                  className={`text-[9px] font-medium ${
                    d.isToday ? 'text-zinc-900 font-semibold' : 'text-zinc-400'
                  }`}
                >
                  {d.dayShort}
                </span>
                <span
                  className={`text-[10px] font-medium w-5 h-5 rounded-full flex items-center justify-center mt-0.5 ${
                    d.isToday ? 'bg-zinc-900 text-white' : 'text-zinc-500'
                  }`}
                >
                  {d.dayNum}
                </span>
              </div>
            ))}
          </div>

          {habits.length === 0 ? (
            <p className="text-xs text-zinc-400 text-center py-3">No habits tracked yet</p>
          ) : (
            habits.map((hb) => (
              <div
                key={hb.id}
                className="grid grid-cols-[1fr_repeat(7,26px)] gap-1 items-center py-1.5 border-t border-zinc-100"
              >
                <div className="flex items-center gap-1.5 min-w-0 pr-1 group">
                  <span className="text-xs font-medium text-zinc-700 truncate">{hb.title}</span>
                  <button
                    onClick={() => onDeleteHabit(hb.id)}
                    className="opacity-0 group-hover:opacity-100 text-zinc-300 hover:text-zinc-800 p-0.5 transition shrink-0"
                    title="Delete habit"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>

                {weekDays.map((d) => {
                  const isDone = hb.completedDates.includes(d.dateStr);
                  return (
                    <button
                      key={d.dateStr}
                      onClick={() => onToggleHabitDate(hb.id, d.dateStr)}
                      title={`${hb.title} (${d.dayShort} ${d.dayNum})`}
                      className={`w-[26px] h-[26px] rounded-lg flex items-center justify-center transition active:scale-90 ${
                        isDone
                          ? 'bg-zinc-900 text-white'
                          : d.isToday
                          ? 'bg-zinc-50 border border-dashed border-zinc-400 hover:bg-zinc-100'
                          : 'bg-zinc-100 hover:bg-zinc-200'
                      }`}
                    >
                      {isDone && <Check className="w-3 h-3 stroke-[2.5]" />}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </div>

      {/* ส่วนที่ 2: ตัวกรองสถานะงาน */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-medium shrink-0 transition ${
              statusFilter === 'all'
                ? 'bg-zinc-900 text-white'
                : 'bg-white text-zinc-600 border border-zinc-200'
            }`}
          >
            All ({counts.in_progress + counts.not_started})
          </button>
          <button
            onClick={() => setStatusFilter('in_progress')}
            className={`px-3 py-1.5 rounded-full text-xs font-medium shrink-0 transition ${
              statusFilter === 'in_progress'
                ? 'bg-zinc-900 text-white'
                : 'bg-white text-zinc-600 border border-zinc-200'
            }`}
          >
            In Progress ({counts.in_progress})
          </button>
          <button
            onClick={() => setStatusFilter('not_started')}
            className={`px-3 py-1.5 rounded-full text-xs font-medium shrink-0 transition ${
              statusFilter === 'not_started'
                ? 'bg-zinc-900 text-white'
                : 'bg-white text-zinc-600 border border-zinc-200'
            }`}
          >
            Not Started ({counts.not_started})
          </button>
        </div>

        <button
          onClick={notifPermission === 'granted' ? onTestAlert : onRequestNotif}
          className="p-2 rounded-full bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900 shrink-0"
          title={notifPermission === 'granted' ? 'Test alert' : 'Enable notifications'}
        >
          <BellRing className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* ส่วนที่ 3: รายการงานที่ยังไม่เสร็จ + Sub-tasks */}
      {activeTodos.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 text-center border border-zinc-200/80">
          <p className="text-xs font-medium text-zinc-500">No active tasks in this view</p>
          <p className="text-[11px] text-zinc-400 mt-1">Tap "+ New Task" above to add one</p>
        </div>
      ) : (
        <div className="space-y-3">
          {activeTodos.map((todo) => {
            const subs = todo.subtasks || [];
            const doneCount = subs.filter((s) => s.done).length;
            const progressPct = subs.length > 0 ? Math.round((doneCount / subs.length) * 100) : 0;
            const isExpanded = !!expandedIds[todo.id];
            const overdue = isOverdueDate(todo.dueDate);

            return (
              <div
                key={todo.id}
                className="bg-white rounded-3xl p-4 border border-zinc-200/80 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <button
                      onClick={() => onChangeStatus(todo.id, 'completed')}
                      className="mt-0.5 text-zinc-300 hover:text-zinc-900 transition shrink-0"
                      title="Complete & hide"
                    >
                      <Circle className="w-4 h-4" />
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                        <button
                          onClick={() =>
                            onChangeStatus(
                              todo.id,
                              todo.status === 'in_progress' ? 'not_started' : 'in_progress'
                            )
                          }
                          className={`text-[10px] font-medium px-2 py-0.5 rounded-full border transition ${
                            todo.status === 'in_progress'
                              ? 'bg-zinc-900 text-white border-zinc-900'
                              : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                          }`}
                          title="Tap to switch status"
                        >
                          {todo.status === 'in_progress' ? 'In Progress' : 'Not Started'}
                        </button>

                        {todo.dueDate && (
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1 ${
                              overdue
                                ? 'bg-zinc-200 text-zinc-900 font-semibold'
                                : 'bg-zinc-50 text-zinc-500 border border-zinc-200/70'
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
                            {todo.remindTime}
                          </button>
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
                      onClick={() => toggleExpand(todo.id)}
                      className="px-2.5 py-1 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-600 text-[10px] font-medium flex items-center gap-1"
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
              Completed Tasks ({completedTodos.length})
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
                    onClick={() => onChangeStatus(todo.id, 'in_progress')}
                    className="flex items-start gap-2.5 text-left flex-1 min-w-0"
                    title="Tap to restore"
                  >
                    <CheckCircle2 className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium line-through text-zinc-400 truncate">
                        {todo.title}
                      </p>
                      <p className="text-[10px] text-zinc-400">
                        Due {formatDueDate(todo.dueDate)} • Tap to restore
                      </p>
                    </div>
                  </button>
                  <button
                    onClick={() => onDeleteTodo(todo.id)}
                    className="p-1.5 text-zinc-300 hover:text-zinc-800 rounded-lg"
                    title="Delete permanently"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ==========================================
// 8. Modals ทั้งหมด (โทนขาว-เทา Minimal & ภาษาอังกฤษสละสลวย)
// ==========================================

function ExpenseModal({ pockets, onClose, onSubmit }) {
  const [selectedPocket, setSelectedPocket] = useState('daily');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [unlockConfirmed, setUnlockConfirmed] = useState(false);

  const pocket = pockets[selectedPocket];
  const isLockedWarning = pocket.isLocked && !unlockConfirmed;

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
          <label className="text-xs font-medium text-zinc-500 block mb-2">Select Pocket</label>
          <div className="grid grid-cols-2 gap-2">
            {POCKET_ORDER.map((pid) => {
              const p = pockets[pid];
              const active = selectedPocket === pid;
              return (
                <button
                  key={pid}
                  onClick={() => {
                    setSelectedPocket(pid);
                    setUnlockConfirmed(false);
                  }}
                  className={`p-3 rounded-2xl border text-left transition ${
                    active
                      ? 'border-zinc-900 bg-zinc-50'
                      : 'border-zinc-200 hover:border-zinc-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-zinc-900 truncate">{p.name}</p>
                    {p.isLocked && <Lock className="w-3 h-3 text-zinc-400 shrink-0" />}
                  </div>
                  <p className="text-[11px] text-zinc-500 mt-1">฿{formatBaht(p.balance)}</p>
                </button>
              );
            })}
          </div>
        </div>

        {isLockedWarning && (
          <div className="p-3.5 rounded-2xl bg-zinc-100 border border-zinc-200 space-y-2">
            <div className="flex items-center gap-2 text-zinc-900 text-xs font-semibold">
              <AlertTriangle className="w-4 h-4 text-zinc-700 shrink-0" />
              This pocket is locked
            </div>
            <p className="text-[11px] text-zinc-500">
              Confirm that this is a genuine emergency before unlocking.
            </p>
            <button
              onClick={() => setUnlockConfirmed(true)}
              className="w-full py-2 rounded-xl bg-zinc-900 text-white text-xs font-medium"
            >
              Unlock Temporarily
            </button>
          </div>
        )}

        {!isLockedWarning && (
          <>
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
              <label className="text-xs font-medium text-zinc-500 block mb-1">Note</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Lunch, Fuel refill, Coffee"
                className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-2xl text-sm focus:outline-none focus:border-zinc-900"
              />
            </div>

            <button
              onClick={() => onSubmit(selectedPocket, amount, note)}
              disabled={!amount || Number(amount) <= 0}
              className="w-full py-3.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white font-medium text-sm transition"
            >
              Confirm Expense ฿{formatBaht(amount || 0)}
            </button>
          </>
        )}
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
          Save Item
        </button>

        {part && (
          <button
            onClick={() => onDelete(part.id)}
            className="w-full py-2 text-xs font-medium text-zinc-400 hover:text-zinc-900"
          >
            Remove this item
          </button>
        )}
      </div>
    </div>
  );
}

function EditMileageModal({ currentMileage, onClose, onSave }) {
  const [val, setVal] = useState(String(currentMileage));

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-sm rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-zinc-900">Update Odometer</h3>
          <button onClick={onClose} className="p-1.5 rounded-full bg-zinc-100 text-zinc-500">
            <X className="w-4 h-4" />
          </button>
        </div>
        <input
          type="number"
          value={val}
          onChange={(e) => setVal(e.target.value)}
          className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl text-xl font-semibold text-center"
          autoFocus
        />
        <button
          onClick={() => onSave(Math.max(0, Number(val) || currentMileage))}
          className="w-full py-3 rounded-2xl bg-zinc-900 text-white font-medium text-sm"
        >
          Save Odometer
        </button>
      </div>
    </div>
  );
}

function AddTodoModal({ onClose, onAdd }) {
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState('in_progress');
  const [dueDate, setDueDate] = useState(getLocalDateStr(0));
  const [remindTime, setRemindTime] = useState('21:00');
  const [remindEnabled, setRemindEnabled] = useState(true);
  const [note, setNote] = useState('');
  const [subtaskInput, setSubtaskInput] = useState('');
  const [subtasks, setSubtasks] = useState([]);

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
    onAdd({
      title: title.trim(),
      status,
      dueDate,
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
          <h3 className="text-base font-semibold text-zinc-900">New Task</h3>
          <button onClick={onClose} className="p-1.5 rounded-full bg-zinc-100 text-zinc-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <label className="text-xs font-medium text-zinc-500 block mb-1">Task Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Weekend bike check, Review notes"
            className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-medium focus:outline-none focus:border-zinc-900"
            autoFocus
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="text-xs font-medium text-zinc-500 block mb-1">Status</label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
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
            <label className="text-xs font-medium text-zinc-500 block mb-1">Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-medium text-zinc-800"
            />
          </div>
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
          onClick={handleSubmit}
          disabled={!title.trim()}
          className="w-full py-3.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white font-medium text-sm"
        >
          Create Task
        </button>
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