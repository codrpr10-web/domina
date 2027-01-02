// États React partagés entre les différentes fonctions de l'application.
function useAppState() {
  const { useState, useEffect, useRef } = window.React;

      // [ETATS PRINCIPAUX]
      const [loading, setLoading] = useState(true);
      const [refreshing, setRefreshing] = useState(false);
      const [authBusy, setAuthBusy] = useState(false);
      const authBusyRef = useRef(false);
      const [currentUser, setCurrentUser] = useState(null);
      const [linkedGoddess, setLinkedGoddess] = useState(null);
      const [myDogs, setMyDogs] = useState([]);
      const [paymentLinks, setPaymentLinks] = useState([]);
      const [wishlist, setWishlist] = useState([]);
      const [taskTemplates, setTaskTemplates] = useState([]);
      const [taskInstances, setTaskInstances] = useState([]);
      const [randomTaskRules, setRandomTaskRules] = useState([]);
      const [randomTaskInstances, setRandomTaskInstances] = useState([]);
      const [randomRuleForm, setRandomRuleForm] = useState({
        dog_id: '',
        title: '',
        description: '',
        window_start: '09:00',
        window_end: '21:00',
        duration_minutes: 30,
        points_reward: 10,
        require_proof: false,
        frequency: 'daily',
        daysOfWeek: [1, 3, 5],
        intervalDays: 3,
        dayOfMonth: 18,
      });
      const [randomProofUploading, setRandomProofUploading] = useState(null);

      // [ANTI-DOUBLON] Verrous locaux pour ordres surprises et sanctions (reset via try / finally)
      const [busyRandomActionId, setBusyRandomActionId] = useState(null);
      const [evaluatingRandom, setEvaluatingRandom] = useState(false);
      const [creatingRandomRule, setCreatingRandomRule] = useState(false);
      const [penaltyBusy, setPenaltyBusy] = useState(false);

      const [nowMs, setNowMs] = useState(() => Date.now());
      const [historyOpen, setHistoryOpen] = useState({
        goddessTasks: false,
        dogTasks: false,
        goddessRedemptions: false,
        dogRedemptions: false,
        goddessPunishments: false,
        accountingPayments: false,
        dogPayments: false,
      });
      const toggleHistory = (key) => setHistoryOpen((prev) => ({ ...prev, [key]: !prev[key] }));
      const [draftProofs, setDraftProofs] = useState({});
      const [taskBusyMap, setTaskBusyMap] = useState({});
      const [taskErrorMap, setTaskErrorMap] = useState({});

      // [MODIF VERDICT] Garde brièvement visible le verdict + titre d'une tâche avant retrait
      const [recentTaskVerdicts, setRecentTaskVerdicts] = useState({});
      const recentVerdictTimersRef = useRef({});

      const flashTaskVerdict = (taskId, verdict, durationMs = 1800, title = '') => {
        if (!taskId) return;
        const entry = { verdict, title: title || '' };
        setRecentTaskVerdicts((prev) => ({ ...prev, [taskId]: entry }));
        if (recentVerdictTimersRef.current[taskId]) {
          clearTimeout(recentVerdictTimersRef.current[taskId]);
        }
        recentVerdictTimersRef.current[taskId] = setTimeout(() => {
          setRecentTaskVerdicts((prev) => {
            const next = { ...prev };
            delete next[taskId];
            return next;
          });
          delete recentVerdictTimersRef.current[taskId];
        }, durationMs);
      };

      useEffect(() => {
        return () => {
          Object.values(recentVerdictTimersRef.current).forEach((t) => clearTimeout(t));
          recentVerdictTimersRef.current = {};
        };
      }, []);

      const [resolvedTaskIds, setResolvedTaskIds] = useState(() => {
        try {
          return JSON.parse(localStorage.getItem('regence_resolved_missed_v1') || '[]');
        } catch {
          return [];
        }
      });
      const [offlineQueue, setOfflineQueue] = useState(() => loadOfflineQueue());
      const [isFlushingQueue, setIsFlushingQueue] = useState(false);
      const flushingQueueRef = useRef(false);
      const [rewards, setRewards] = useState([]);
      const [redemptions, setRedemptions] = useState([]);
      const [wheels, setWheels] = useState([]);
      const [punishmentPresets, setPunishmentPresets] = useState([]);
      const [newPresetLabel, setNewPresetLabel] = useState('');
      const [pendingSpins, setPendingSpins] = useState([]);
      const [punishmentLogs, setPunishmentLogs] = useState([]);
      const [importantDates, setImportantDates] = useState([]);
      const [payments, setPayments] = useState([]);
      const [csvDogFilter, setCsvDogFilter] = useState('all');
      const [csvFromDate, setCsvFromDate] = useState('');
      const [csvToDate, setCsvToDate] = useState('');
      const [sanctionDogFilter, setSanctionDogFilter] = useState('all');
      const [sanctionPeriod, setSanctionPeriod] = useState('30d');
      const [journalPeriod, setJournalPeriod] = useState('30d');
      const [journalModalOpen, setJournalModalOpen] = useState(false);
      const [taskDogFilter, setTaskDogFilter] = useState('all');
      const [taskStatusFilter, setTaskStatusFilter] = useState('all');
      const [priorityTypeFilter, setPriorityTypeFilter] = useState('all');
      const [priorityDogFilter, setPriorityDogFilter] = useState('all');
      const [dogToRemove, setDogToRemove] = useState(null);
      const [removingDog, setRemovingDog] = useState(false);
      const [unlinkError, setUnlinkError] = useState('');
      const [notifications, setNotifications] = useState([]);
      const [isArchivingNotifs, setIsArchivingNotifs] = useState(false);
      const [pushEnabled, setPushEnabled] = useState(false);
      const [pushBusy, setPushBusy] = useState(false);
      const [activeTab, setActiveTab] = useState('home');
      const [goddessSubTab, setGoddessSubTab] = useState('payments');
      const [toast, setToast] = useState(null);
      const [notifOpen, setNotifOpen] = useState(false);
      const [notifSettingsOpen, setNotifSettingsOpen] = useState(false);
      const [notifPrefs, setNotifPrefs] = useState(() => {
        try {
          return {
            ...DEFAULT_NOTIF_PREFS,
            ...JSON.parse(localStorage.getItem(NOTIF_PREFS_KEY) || '{}'),
          };
        } catch {
          return { ...DEFAULT_NOTIF_PREFS };
        }
      });
      const [authTab, setAuthTab] = useState('login');
      const [authError, setAuthError] = useState('');
      const [authSuccess, setAuthSuccess] = useState('');
      const [showPassword, setShowPassword] = useState(false);
      const [loginEmail, setLoginEmail] = useState('');
      const [loginPassword, setLoginPassword] = useState('');
      const [regEmail, setRegEmail] = useState('');
      const [regUsername, setRegUsername] = useState('');
      const [regPassword, setRegPassword] = useState('');
      const [regRole, setRegRole] = useState('dog');
      const [inviteInput, setInviteInput] = useState('');
      const [newLink, setNewLink] = useState({ platform: '', url: '' });
      const [newWish, setNewWish] = useState({ title: '', price: '', url: '', priority: 'normal', isCagnotte: false });
      const [newTask, setNewTask] = useState({
        title: '',
        description: '',
        deadlineTime: '18:00',
        pointsReward: 25,
        assignedDogIds: [],
        frequency: 'daily',
        daysOfWeek: [1, 3, 5],
        intervalDays: 3,
        dayOfMonth: 18,
      });
      const [penaltyModal, setPenaltyModal] = useState(null);
      const [lightboxUrl, setLightboxUrl] = useState(null);
      const [newReward, setNewReward] = useState({ title: '', cost: 100, description: '' });
      const [newDate, setNewDate] = useState({ title: '', date: '', note: '', recurrence: 'none' });
      const [newPayment, setNewPayment] = useState({ dogId: '', externalName: '', amount: '', method: '', note: '', wishlistItemId: '' });
      const [pointsAdjust, setPointsAdjust] = useState({ dogId: '', amount: '', reason: '' });
      const [selectedWheelId, setSelectedWheelId] = useState('');
      const selectedWheelIdRef = useRef('');
      const [wheelTargetDogId, setWheelTargetDogId] = useState('');
      const [newWheelName, setNewWheelName] = useState('');
      const [newSegment, setNewSegment] = useState({ label: '', color: '#d4af37' });
      const syncLock = useRef(false);
      const loadInFlightRef = useRef(false);
      const loadQueuedRef = useRef(false);
      const pendingDeepLinkRef = useRef(null);
      const signedUrlCacheRef = useRef(new Map());

  return { loading, setLoading, refreshing, setRefreshing, authBusy, setAuthBusy, currentUser, setCurrentUser, linkedGoddess, setLinkedGoddess, myDogs, setMyDogs, paymentLinks, setPaymentLinks, wishlist, setWishlist, taskTemplates, setTaskTemplates, taskInstances, setTaskInstances, randomTaskRules, setRandomTaskRules, randomTaskInstances, setRandomTaskInstances, randomRuleForm, setRandomRuleForm, randomProofUploading, setRandomProofUploading, busyRandomActionId, setBusyRandomActionId, evaluatingRandom, setEvaluatingRandom, creatingRandomRule, setCreatingRandomRule, penaltyBusy, setPenaltyBusy, nowMs, setNowMs, historyOpen, setHistoryOpen, draftProofs, setDraftProofs, taskBusyMap, setTaskBusyMap, taskErrorMap, setTaskErrorMap, recentTaskVerdicts, setRecentTaskVerdicts, resolvedTaskIds, setResolvedTaskIds, offlineQueue, setOfflineQueue, isFlushingQueue, setIsFlushingQueue, rewards, setRewards, redemptions, setRedemptions, wheels, setWheels, punishmentPresets, setPunishmentPresets, newPresetLabel, setNewPresetLabel, pendingSpins, setPendingSpins, punishmentLogs, setPunishmentLogs, importantDates, setImportantDates, payments, setPayments, csvDogFilter, setCsvDogFilter, csvFromDate, setCsvFromDate, csvToDate, setCsvToDate, sanctionDogFilter, setSanctionDogFilter, sanctionPeriod, setSanctionPeriod, journalPeriod, setJournalPeriod, journalModalOpen, setJournalModalOpen, taskDogFilter, setTaskDogFilter, taskStatusFilter, setTaskStatusFilter, priorityTypeFilter, setPriorityTypeFilter, priorityDogFilter, setPriorityDogFilter, dogToRemove, setDogToRemove, removingDog, setRemovingDog, unlinkError, setUnlinkError, notifications, setNotifications, isArchivingNotifs, setIsArchivingNotifs, pushEnabled, setPushEnabled, pushBusy, setPushBusy, activeTab, setActiveTab, goddessSubTab, setGoddessSubTab, toast, setToast, notifOpen, setNotifOpen, notifSettingsOpen, setNotifSettingsOpen, notifPrefs, setNotifPrefs, authTab, setAuthTab, authError, setAuthError, authSuccess, setAuthSuccess, showPassword, setShowPassword, loginEmail, setLoginEmail, loginPassword, setLoginPassword, regEmail, setRegEmail, regUsername, setRegUsername, regPassword, setRegPassword, regRole, setRegRole, inviteInput, setInviteInput, newLink, setNewLink, newWish, setNewWish, newTask, setNewTask, penaltyModal, setPenaltyModal, lightboxUrl, setLightboxUrl, newReward, setNewReward, newDate, setNewDate, newPayment, setNewPayment, pointsAdjust, setPointsAdjust, selectedWheelId, setSelectedWheelId, wheelTargetDogId, setWheelTargetDogId, newWheelName, setNewWheelName, newSegment, setNewSegment, authBusyRef, recentVerdictTimersRef, flushingQueueRef, selectedWheelIdRef, syncLock, loadInFlightRef, loadQueuedRef, pendingDeepLinkRef, signedUrlCacheRef, toggleHistory, flashTaskVerdict };
}
window.useAppState = useAppState;
