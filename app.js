/* =====================================================================
   Smart Road Care – Road Damage Reporting & Maintenance Management System
   Dual-mode Frontend Logic: SQLite REST API (server.py) + IndexedDB Fallback
   ===================================================================== */

(function () {
  'use strict';

  const STATUSES = [
    'Submitted',
    'Under Review',
    'Assigned to Maintenance Team',
    'Repair in Progress',
    'Completed'
  ];

  const DAMAGE_TYPES = ['Pothole', 'Road Crack', 'Broken Road', 'Waterlogging', 'Other'];

  // Geographic bounding box for interactive Bengaluru road map
  const MAP_BOUNDS = {
    minLat: 12.835,
    maxLat: 13.065,
    minLng: 77.515,
    maxLng: 77.770
  };

  function resolveImg(key) {
    if (window.SRC_EMBED_IMAGES && window.SRC_EMBED_IMAGES[key]) {
      return window.SRC_EMBED_IMAGES[key];
    }
    return `assets/${key}.jpg`;
  }

  function makeSeedTeams() {
    return [
      {
        id: 'team-alpha',
        name: 'Team Alpha – Rapid Pothole Squad',
        lead: 'Rajesh Kumar',
        phone: '+91 98450 11201',
        zone: 'Central & East Zone',
        specialty: 'Cold/Hot Mix Asphalt Patching',
        capacity: 5
      },
      {
        id: 'team-beta',
        name: 'Team Beta – Surface Resurfacing Unit',
        lead: 'Priya Nair',
        phone: '+91 98450 22304',
        zone: 'East & West Zone',
        specialty: 'Crack Sealing & Micro-Surfacing',
        capacity: 5
      },
      {
        id: 'team-gamma',
        name: 'Team Gamma – Drainage & Storm Water',
        lead: 'Suresh Gowda',
        phone: '+91 98450 33409',
        zone: 'South-East & ORR Zone',
        specialty: 'Desilting & Waterlogging Mitigation',
        capacity: 4
      },
      {
        id: 'team-delta',
        name: 'Team Delta – Heavy Road Works',
        lead: 'Anil Deshmukh',
        phone: '+91 98450 44512',
        zone: 'South & Electronic City',
        specialty: 'Curb, Concrete & Edge Restoration',
        capacity: 4
      }
    ];
  }

  function makeSeedComplaints() {
    return [
      {
        id: 'SRC-2026-1001',
        userName: 'Rohan Mehta',
        mobile: '9845123401',
        email: 'rohan.mehta@example.com',
        location: 'MG Road near Trinity Metro Pillar 42',
        city: 'Bengaluru',
        area: 'MG Road',
        type: 'Pothole',
        severity: 'Critical',
        description: 'Deep 1.5 ft pothole in the middle lane causing sudden braking by two-wheelers and peak-hour congestion.',
        lat: 12.9732,
        lng: 77.6170,
        photo: resolveImg('pothole'),
        status: 'Repair in Progress',
        assignedTeamId: 'team-alpha',
        progress: 70,
        targetDate: '2026-12-27',
        completionDate: '',
        notes: 'Asphalt milled and base gravel compacted; final hot-mix laying scheduled tonight.',
        createdAt: '2026-12-21T09:15:00Z',
        history: [
          { status: 'Submitted', date: '2026-12-21', note: 'Complaint registered by citizen with photo evidence.' },
          { status: 'Under Review', date: '2026-12-22', note: 'Field engineer verified critical depth hazard.' },
          { status: 'Assigned to Maintenance Team', date: '2026-12-23', note: 'Assigned to Team Alpha – Rapid Pothole Squad.' },
          { status: 'Repair in Progress', date: '2026-12-25', note: 'Sub-base filling complete (70%). Final resurfacing pending.' }
        ]
      },
      {
        id: 'SRC-2026-1002',
        userName: 'Divya Krishnan',
        mobile: '9880234512',
        email: 'divya.k@example.com',
        location: 'Silk Board Junction Service Road',
        city: 'Bengaluru',
        area: 'Silk Board',
        type: 'Waterlogging',
        severity: 'High',
        description: 'Blocked storm drain causing knee-deep water accumulation after moderate rain, slowing bus and office commuter traffic.',
        lat: 12.9177,
        lng: 77.6238,
        photo: resolveImg('waterlogging'),
        status: 'Under Review',
        assignedTeamId: '',
        progress: 10,
        targetDate: '2026-12-30',
        completionDate: '',
        notes: 'Inspection drone & drain team assessment requested.',
        createdAt: '2026-12-23T14:40:00Z',
        history: [
          { status: 'Submitted', date: '2026-12-23', note: 'Complaint submitted with intersection waterlogging photo.' },
          { status: 'Under Review', date: '2026-12-24', note: 'Storm-water engineering desk reviewing drain layout.' }
        ]
      },
      {
        id: 'SRC-2026-1003',
        userName: 'Karthik Reddy',
        mobile: '9741345623',
        email: 'karthik.r@example.com',
        location: '100 Feet Road near 12th Main Signal',
        city: 'Bengaluru',
        area: 'Indiranagar',
        type: 'Road Crack',
        severity: 'Medium',
        description: 'Extensive alligator cracking stretching about 12 meters across the northbound lane risking rapid pothole formation.',
        lat: 12.9719,
        lng: 77.6412,
        photo: resolveImg('road_crack'),
        status: 'Assigned to Maintenance Team',
        assignedTeamId: 'team-beta',
        progress: 25,
        targetDate: '2026-12-29',
        completionDate: '',
        notes: 'Bitumen sealing material loaded; crew scheduled for early morning lane closure.',
        createdAt: '2026-12-22T11:20:00Z',
        history: [
          { status: 'Submitted', date: '2026-12-22', note: 'Citizen uploaded surface crack photographs.' },
          { status: 'Under Review', date: '2026-12-23', note: 'Categorized for preventive crack-sealing batch.' },
          { status: 'Assigned to Maintenance Team', date: '2026-12-24', note: 'Assigned to Team Beta – Surface Resurfacing Unit.' }
        ]
      },
      {
        id: 'SRC-2026-1004',
        userName: 'Meera Iyer',
        mobile: '9900456734',
        email: 'meera.iyer@example.com',
        location: '80 Feet Road near Sony World Signal',
        city: 'Bengaluru',
        area: 'Koramangala',
        type: 'Broken Road',
        severity: 'High',
        description: 'Broken tarmac and crumbling curb edge right next to the storm grate; loose stones scattering onto the turning lane.',
        lat: 12.9369,
        lng: 77.6269,
        photo: resolveImg('broken_road'),
        status: 'Submitted',
        assignedTeamId: '',
        progress: 0,
        targetDate: '',
        completionDate: '',
        notes: '',
        createdAt: '2026-12-25T16:10:00Z',
        history: [
          { status: 'Submitted', date: '2026-12-25', note: 'New report received via Smart Road Care portal.' }
        ]
      },
      {
        id: 'SRC-2026-1005',
        userName: 'Siddharth Rao',
        mobile: '9845567845',
        email: 'siddharth.rao@example.com',
        location: 'Whitefield Main Road near ITPL Gate 2',
        city: 'Bengaluru',
        area: 'Whitefield',
        type: 'Pothole',
        severity: 'High',
        description: 'Cluster of potholes outside the tech park bus bay repaired and re-laid with dense bituminous macadam.',
        lat: 12.9850,
        lng: 77.7366,
        photo: resolveImg('repaired_road'),
        status: 'Completed',
        assignedTeamId: 'team-alpha',
        progress: 100,
        targetDate: '2026-12-18',
        completionDate: '2026-12-18',
        notes: 'Full lane patched, rolled, and white markings restored. Quality check passed.',
        createdAt: '2026-12-12T08:30:00Z',
        history: [
          { status: 'Submitted', date: '2026-12-12', note: 'Reported by daily commuter.' },
          { status: 'Under Review', date: '2026-12-13', note: 'Verified high traffic priority.' },
          { status: 'Assigned to Maintenance Team', date: '2026-12-14', note: 'Dispatched Team Alpha.' },
          { status: 'Repair in Progress', date: '2026-12-16', note: 'Excavation and asphalt laying underway.' },
          { status: 'Completed', date: '2026-12-18', note: 'Repair verified complete and road reopened smoothly.' }
        ]
      },
      {
        id: 'SRC-2026-1006',
        userName: 'Neha Verma',
        mobile: '9611678956',
        email: 'neha.verma@example.com',
        location: 'Outer Ring Road Bellandur Underpass',
        city: 'Bengaluru',
        area: 'Bellandur',
        type: 'Waterlogging',
        severity: 'Critical',
        description: 'Drainage inlet choked with silt and plastic debris causing standing water across two lanes of the service road.',
        lat: 12.9279,
        lng: 77.6762,
        photo: resolveImg('waterlogging'),
        status: 'Repair in Progress',
        assignedTeamId: 'team-gamma',
        progress: 55,
        targetDate: '2026-12-28',
        completionDate: '',
        notes: 'Jetting machine cleared 60% of inlet line; grate replacement pending.',
        createdAt: '2026-12-20T18:05:00Z',
        history: [
          { status: 'Submitted', date: '2026-12-20', note: 'Waterlogging flagged during evening commute.' },
          { status: 'Under Review', date: '2026-12-21', note: 'Escalated to drainage squad.' },
          { status: 'Assigned to Maintenance Team', date: '2026-12-22', note: 'Assigned to Team Gamma.' },
          { status: 'Repair in Progress', date: '2026-12-24', note: 'De-silting and suction pumping in progress.' }
        ]
      },
      {
        id: 'SRC-2026-1007',
        userName: 'Vikram Joshi',
        mobile: '9945789067',
        email: 'vikram.joshi@example.com',
        location: '4th Block Market Approach Road',
        city: 'Bengaluru',
        area: 'Jayanagar',
        type: 'Broken Road',
        severity: 'Medium',
        description: 'Damaged roadside curb and eroded asphalt edge near the pedestrian crossing restored cleanly.',
        lat: 12.9250,
        lng: 77.5838,
        photo: resolveImg('repaired_road'),
        status: 'Completed',
        assignedTeamId: 'team-delta',
        progress: 100,
        targetDate: '2026-12-20',
        completionDate: '2026-12-20',
        notes: 'Replaced broken kerbstone slabs and leveled shoulder tarmac.',
        createdAt: '2026-12-10T10:15:00Z',
        history: [
          { status: 'Submitted', date: '2026-12-10', note: 'Report logged by local resident association.' },
          { status: 'Under Review', date: '2026-12-11', note: 'Approved for concrete edge repair.' },
          { status: 'Assigned to Maintenance Team', date: '2026-12-13', note: 'Assigned to Team Delta.' },
          { status: 'Repair in Progress', date: '2026-12-17', note: 'Concrete curing completed.' },
          { status: 'Completed', date: '2026-12-20', note: 'Asphalt edge sealed and inspected.' }
        ]
      },
      {
        id: 'SRC-2026-1008',
        userName: 'Arjun Menon',
        mobile: '9886890178',
        email: 'arjun.menon@example.com',
        location: 'Hebbal Flyover Southbound Ramp',
        city: 'Bengaluru',
        area: 'Hebbal',
        type: 'Pothole',
        severity: 'High',
        description: 'Wide pothole forming near the expansion joint on the flyover entry ramp affecting airport buses and cabs.',
        lat: 13.0358,
        lng: 77.5970,
        photo: resolveImg('pothole'),
        status: 'Submitted',
        assignedTeamId: '',
        progress: 0,
        targetDate: '',
        completionDate: '',
        notes: '',
        createdAt: '2026-12-25T07:50:00Z',
        history: [
          { status: 'Submitted', date: '2026-12-25', note: 'Citizen submitted urgent GPS-tagged report.' }
        ]
      },
      {
        id: 'SRC-2026-1009',
        userName: 'Kavita Rao',
        mobile: '9739901289',
        email: 'kavita.rao@example.com',
        location: 'Dr Rajkumar Road near Navrang Theatre',
        city: 'Bengaluru',
        area: 'Rajajinagar',
        type: 'Road Crack',
        severity: 'Medium',
        description: 'Longitudinal fatigue cracks sealed and resurfaced across a 40-meter arterial stretch.',
        lat: 12.9982,
        lng: 77.5530,
        photo: resolveImg('repaired_road'),
        status: 'Completed',
        assignedTeamId: 'team-beta',
        progress: 100,
        targetDate: '2026-12-15',
        completionDate: '2026-12-15',
        notes: 'Crack sealing and topcoat rolling finished ahead of schedule.',
        createdAt: '2026-12-06T12:00:00Z',
        history: [
          { status: 'Submitted', date: '2026-12-06', note: 'Reported during routine citizen drive.' },
          { status: 'Under Review', date: '2026-12-08', note: 'Scheduled into West Zone batch.' },
          { status: 'Assigned to Maintenance Team', date: '2026-12-10', note: 'Team Beta mobilized.' },
          { status: 'Repair in Progress', date: '2026-12-13', note: 'Surface milling and sealing completed.' },
          { status: 'Completed', date: '2026-12-15', note: 'Final QA sign-off completed.' }
        ]
      },
      {
        id: 'SRC-2026-1010',
        userName: 'Deepak Sharma',
        mobile: '9844012390',
        email: 'deepak.s@example.com',
        location: 'Electronic City Phase 1 Main Approach',
        city: 'Bengaluru',
        area: 'Electronic City',
        type: 'Pothole',
        severity: 'High',
        description: 'Series of two potholes right before the campus junction forcing sudden lane changes during shift hours.',
        lat: 12.8452,
        lng: 77.6602,
        photo: resolveImg('pothole'),
        status: 'Assigned to Maintenance Team',
        assignedTeamId: 'team-delta',
        progress: 15,
        targetDate: '2026-12-31',
        completionDate: '',
        notes: 'Traffic police clearance requested for night patch work.',
        createdAt: '2026-12-23T19:20:00Z',
        history: [
          { status: 'Submitted', date: '2026-12-23', note: 'Submitted with mobile photo.' },
          { status: 'Under Review', date: '2026-12-24', note: 'Validated by South Zone inspector.' },
          { status: 'Assigned to Maintenance Team', date: '2026-12-25', note: 'Assigned to Team Delta – Heavy Road Works.' }
        ]
      },
      {
        id: 'SRC-2026-1011',
        userName: 'Sneha Kulkarni',
        mobile: '9980123499',
        email: 'sneha.k@example.com',
        location: '8th Cross Bus Bay near Sampige Road',
        city: 'Bengaluru',
        area: 'Malleswaram',
        type: 'Other',
        severity: 'Low',
        description: 'Partially broken concrete drainage edge and chipped speed-breaker markings near pedestrian crossing.',
        lat: 13.0031,
        lng: 77.5712,
        photo: resolveImg('broken_road'),
        status: 'Under Review',
        assignedTeamId: '',
        progress: 10,
        targetDate: '2027-01-02',
        completionDate: '',
        notes: 'Included in upcoming pedestrian safety audit.',
        createdAt: '2026-12-24T13:10:00Z',
        history: [
          { status: 'Submitted', date: '2026-12-24', note: 'Reported under Other road hazard category.' },
          { status: 'Under Review', date: '2026-12-25', note: 'Area engineer inspecting speed-breaker geometry.' }
        ]
      },
      {
        id: 'SRC-2026-1012',
        userName: 'Ananya Bhat',
        mobile: '9845998877',
        email: 'ananya.bhat@example.com',
        location: '27th Main Road Sector 1',
        city: 'Bengaluru',
        area: 'HSR Layout',
        type: 'Road Crack',
        severity: 'Medium',
        description: 'Surface cracks near BDA complex successfully filled and leveled with polymer-modified bitumen.',
        lat: 12.9121,
        lng: 77.6446,
        photo: resolveImg('repaired_road'),
        status: 'Completed',
        assignedTeamId: 'team-gamma',
        progress: 100,
        targetDate: '2026-12-22',
        completionDate: '2026-12-22',
        notes: 'Resurfaced cleanly and cleared drain openings alongside the curb.',
        createdAt: '2026-12-14T15:30:00Z',
        history: [
          { status: 'Submitted', date: '2026-12-14', note: 'Photo uploaded by citizen.' },
          { status: 'Under Review', date: '2026-12-15', note: 'Confirmed medium priority crack sealing.' },
          { status: 'Assigned to Maintenance Team', date: '2026-12-17', note: 'Assigned to Team Gamma.' },
          { status: 'Repair in Progress', date: '2026-12-19', note: 'Cleaning and crack filling started.' },
          { status: 'Completed', date: '2026-12-22', note: 'Completed and verified by ward supervisor.' }
        ]
      }
    ];
  }

  function makeSeedFeedback() {
    return [
      {
        id: 'FB-101',
        name: 'Siddharth Rao',
        email: 'siddharth.rao@example.com',
        category: 'Appreciation',
        rating: 5,
        message: 'The pothole outside ITPL Gate 2 was patched within a week of my report. Tracking every stage online made a huge difference.',
        createdAt: '2026-12-19'
      },
      {
        id: 'FB-102',
        name: 'Ananya Bhat',
        email: 'ananya.bhat@example.com',
        category: 'Portal Suggestion',
        rating: 4,
        message: 'Very clean mobile interface and accurate GPS pin picker. SMS notifications on status changes would be a great future addition.',
        createdAt: '2026-12-23'
      }
    ];
  }

  function makeSeedUsers() {
    return [
      {
        id: 'usr-citizen',
        name: 'Aarav Sharma',
        email: 'citizen@smartroadcare.in',
        mobile: '9876543210',
        password: 'password123',
        role: 'citizen'
      },
      {
        id: 'usr-admin',
        name: 'Dr. Kavya Rao (Admin)',
        email: 'admin@smartroadcare.gov.in',
        mobile: '9999988888',
        password: 'admin123',
        role: 'admin'
      }
    ];
  }

  // Monthly baseline counts for rich 6-month trend visualization
  const MONTHLY_BASELINE = [
    { month: 'Jul', reported: 18, completed: 15 },
    { month: 'Aug', reported: 24, completed: 19 },
    { month: 'Sep', reported: 31, completed: 26 },
    { month: 'Oct', reported: 27, completed: 25 },
    { month: 'Nov', reported: 22, completed: 20 }
  ];

  // =====================================================================
  // Storage Abstraction (REST SQLite API <-> IndexedDB <-> localStorage)
  // =====================================================================
  const IDB_NAME = 'smart_road_care_db';
  const IDB_STORE = 'kv';
  const LS_KEY = 'smart_road_care_state_v1';

  const DB = {
    mode: 'idb', // 'api' | 'idb' | 'local'
    idb: null,

    openIdb() {
      return new Promise((resolve) => {
        if (!window.indexedDB) return resolve(null);
        try {
          const req = window.indexedDB.open(IDB_NAME, 1);
          req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(IDB_STORE)) {
              db.createObjectStore(IDB_STORE);
            }
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
        } catch (err) {
          resolve(null);
        }
      });
    },

    idbGet(key) {
      return new Promise((resolve) => {
        if (!this.idb) return resolve(null);
        try {
          const tx = this.idb.transaction(IDB_STORE, 'readonly');
          const req = tx.objectStore(IDB_STORE).get(key);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        } catch (e) {
          resolve(null);
        }
      });
    },

    idbSet(key, value) {
      return new Promise((resolve) => {
        if (!this.idb) return resolve(false);
        try {
          const tx = this.idb.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put(value, key);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch (e) {
          resolve(false);
        }
      });
    },

    async detectBackend() {
      if (
        window.location.protocol === 'file:' ||
        window.location.protocol === 'about:' ||
        window.location.hostname.endsWith('.github.io')
      ) {
        return false;
      }
      try {
        const res = await fetch('/api/health', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          return data && data.status === 'ok';
        }
      } catch (err) {
        return false;
      }
      return false;
    },

    async loadAll() {
      const hasApi = await this.detectBackend();
      if (hasApi) {
        try {
          const res = await fetch('/api/bootstrap', { cache: 'no-store' });
          if (res.ok) {
            const payload = await res.json();
            this.mode = 'api';
            return {
              complaints: payload.complaints || [],
              teams: payload.teams || makeSeedTeams(),
              feedback: payload.feedback || [],
              users: makeSeedUsers()
            };
          }
        } catch (err) {
          // Fall back to local IndexedDB
        }
      }

      this.idb = await this.openIdb();
      if (this.idb) {
        const saved = await this.idbGet('state');
        if (saved && Array.isArray(saved.complaints) && saved.complaints.length >= 0) {
          this.mode = 'idb';
          return saved;
        }
        const seed = {
          complaints: makeSeedComplaints(),
          teams: makeSeedTeams(),
          feedback: makeSeedFeedback(),
          users: makeSeedUsers()
        };
        await this.idbSet('state', seed);
        this.mode = 'idb';
        return seed;
      }

      this.mode = 'local';
      try {
        const raw = localStorage.getItem(LS_KEY);
        if (raw) return JSON.parse(raw);
      } catch (e) {}
      const seed = {
        complaints: makeSeedComplaints(),
        teams: makeSeedTeams(),
        feedback: makeSeedFeedback(),
        users: makeSeedUsers()
      };
      this.saveLocalState(seed);
      return seed;
    },

    async saveLocalState(snapshot) {
      if (this.mode === 'idb' && this.idb) {
        const ok = await this.idbSet('state', snapshot);
        if (ok) return;
      }
      try {
        localStorage.setItem(LS_KEY, JSON.stringify(snapshot));
      } catch (e) {
        // Storage quota reached (unlikely with compressed images)
      }
    }
  };

  // =====================================================================
  // App State
  // =====================================================================
  const state = {
    view: 'home',
    complaints: [],
    teams: [],
    feedback: [],
    users: [],
    currentUser: null,
    uploadedPhotoData: '',
    uploadedPhotoName: '',
    feedbackRating: 5,
    selectedMapId: 'SRC-2026-1001',
    mapStatusFilter: 'all',
    mapTypeFilter: 'all',
    mapZoom: 1,
    mapPanX: 0,
    mapPanY: 0,
    pendingDeleteId: null,
    lastTrackedId: 'SRC-2026-1001',
    lastCreatedId: ''
  };

  // =====================================================================
  // Helper Utilities
  // =====================================================================
  function $(id) {
    return document.getElementById(id);
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function todayISO() {
    return new Date().toISOString().slice(0, 10);
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr.length === 10 ? dateStr + 'T00:00:00' : dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function getStatusClass(status) {
    switch (status) {
      case 'Submitted': return 'badge-submitted';
      case 'Under Review': return 'badge-review';
      case 'Assigned to Maintenance Team': return 'badge-assigned';
      case 'Repair in Progress': return 'badge-progress';
      case 'Completed': return 'badge-completed';
      default: return 'badge-submitted';
    }
  }

  function getStatusShort(status) {
    if (status === 'Assigned to Maintenance Team') return 'Assigned';
    return status;
  }

  function getMarkerColor(status) {
    if (status === 'Completed') return '#059669';
    if (status === 'Repair in Progress' || status === 'Assigned to Maintenance Team') return '#1d4ed8';
    return '#dc2626';
  }

  function getSeverityClass(sev) {
    const s = String(sev || 'Medium').toLowerCase();
    if (s === 'critical' || s === 'high') return 'badge-high';
    if (s === 'low') return 'badge-low';
    return 'badge-medium';
  }

  function getTeamById(id) {
    return state.teams.find((t) => t.id === id) || null;
  }

  function maskPhone(phone) {
    const s = String(phone || '');
    if (state.currentUser && state.currentUser.role === 'admin') return s;
    if (s.length >= 10) return s.slice(0, 2) + '••••' + s.slice(-4);
    return s;
  }

  function toast(message, type = 'info') {
    const stack = $('toastStack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 3200);
  }

  function openModal(id) {
    const m = $(id);
    if (m) m.classList.add('open');
  }

  function closeModal(id) {
    const m = $(id);
    if (m) m.classList.remove('open');
  }

  function computeStats() {
    const total = state.complaints.length;
    const completed = state.complaints.filter((c) => c.status === 'Completed').length;
    const submitted = state.complaints.filter((c) => c.status === 'Submitted').length;
    const review = state.complaints.filter((c) => c.status === 'Under Review').length;
    const assigned = state.complaints.filter((c) => c.status === 'Assigned to Maintenance Team').length;
    const inProgress = state.complaints.filter((c) => c.status === 'Repair in Progress').length;
    const pending = total - completed;
    const rate = total ? Math.round((completed / total) * 100) : 0;
    return { total, pending, completed, submitted, review, assigned, inProgress, rate };
  }

  async function persistSnapshot() {
    if (DB.mode === 'api') return;
    await DB.saveLocalState({
      complaints: state.complaints,
      teams: state.teams,
      feedback: state.feedback,
      users: state.users
    });
  }

  function updateStorageBadge() {
    const el = $('storageBadgeText');
    if (!el) return;
    if (DB.mode === 'api') el.textContent = 'SQLite Connected';
    else if (DB.mode === 'idb') el.textContent = 'IndexedDB Ready';
    else el.textContent = 'Local Storage';
  }

  function generateNextId() {
    let maxNum = 1012;
    state.complaints.forEach((c) => {
      const m = String(c.id || '').match(/(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    });
    return `SRC-2026-${maxNum + 1}`;
  }

  // =====================================================================
  // Navigation
  // =====================================================================
  function switchView(viewName) {
    state.view = viewName;
    document.querySelectorAll('.view').forEach((v) => {
      v.classList.toggle('active', v.id === `view-${viewName}`);
    });
    document.querySelectorAll('.nav-btn[data-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    const drawer = $('mobileDrawer');
    if (drawer) drawer.classList.remove('open');
    const menuBtn = $('mobileMenuBtn');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');

    if (viewName === 'home') renderHome();
    else if (viewName === 'report') renderMiniPicker();
    else if (viewName === 'track') renderTrackView(state.lastTrackedId);
    else if (viewName === 'map') renderMainMap();
    else if (viewName === 'admin') renderAdminDashboard();
    else if (viewName === 'maintenance') renderMaintenanceView();
    else if (viewName === 'contact') renderFeedbackList();

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderAllViews() {
    renderHome();
    renderTrackQuickChips();
    if (state.view === 'track') renderTrackView(state.lastTrackedId);
    if (state.view === 'map') renderMainMap();
    if (state.view === 'admin') renderAdminDashboard();
    if (state.view === 'maintenance') renderMaintenanceView();
    if (state.view === 'contact') renderFeedbackList();
  }

  // =====================================================================
  // Auth Header & Session
  // =====================================================================
  function loadSession() {
    try {
      const raw = localStorage.getItem('src_user_session');
      if (raw) state.currentUser = JSON.parse(raw);
    } catch (e) {}
  }

  function saveSession(user) {
    state.currentUser = user;
    try {
      if (user) localStorage.setItem('src_user_session', JSON.stringify(user));
      else localStorage.removeItem('src_user_session');
    } catch (e) {}
    renderAuthHeader();
    autofillFromUser();
  }

  function autofillFromUser() {
    if (!state.currentUser) return;
    if ($('repName') && !$('repName').value) $('repName').value = state.currentUser.name || '';
    if ($('repMobile') && !$('repMobile').value) $('repMobile').value = state.currentUser.mobile || '';
    if ($('repEmail') && !$('repEmail').value) $('repEmail').value = state.currentUser.email || '';
    if ($('fbName') && !$('fbName').value) $('fbName').value = state.currentUser.name || '';
    if ($('fbEmail') && !$('fbEmail').value) $('fbEmail').value = state.currentUser.email || '';
  }

  function renderAuthHeader() {
    const slot = $('authHeaderSlot');
    if (!slot) return;
    if (state.currentUser) {
      const initials = state.currentUser.name
        .split(' ')
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
      slot.innerHTML = `
        <div class="user-chip">
          <span class="user-avatar">${esc(initials)}</span>
          <span class="user-meta">
            <strong>${esc(state.currentUser.name)}</strong>
            <span>${esc(state.currentUser.role)}</span>
          </span>
          <button class="btn btn-secondary btn-sm" id="logoutBtn" type="button" style="padding:4px 8px; font-size:11.5px;">Logout</button>
        </div>`;
      $('logoutBtn').addEventListener('click', () => {
        saveSession(null);
        toast('Signed out successfully.', 'info');
      });
    } else {
      slot.innerHTML = `<button class="btn btn-primary btn-sm" id="openAuthBtn" type="button">Login / Register</button>`;
      $('openAuthBtn').addEventListener('click', () => openModal('authModal'));
    }
  }

  // =====================================================================
  // 1. Home View
  // =====================================================================
  function renderHome() {
    const s = computeStats();
    const kpiGrid = $('homeKpiGrid');
    if (kpiGrid) {
      kpiGrid.innerHTML = `
        <div class="kpi-card">
          <div>
            <div class="kpi-label">Total Complaints</div>
            <div class="kpi-value">${s.total}</div>
            <div class="kpi-meta">${s.submitted} newly submitted today/week</div>
          </div>
          <span class="kpi-icon blue">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>
          </span>
        </div>
        <div class="kpi-card">
          <div>
            <div class="kpi-label">Pending Complaints</div>
            <div class="kpi-value">${s.pending}</div>
            <div class="kpi-meta">${s.review} under review &middot; ${s.assigned} assigned</div>
          </div>
          <span class="kpi-icon amber">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>
          </span>
        </div>
        <div class="kpi-card">
          <div>
            <div class="kpi-label">Repairs in Progress</div>
            <div class="kpi-value">${s.inProgress}</div>
            <div class="kpi-meta">${state.teams.length} active municipal road crews</div>
          </div>
          <span class="kpi-icon sky">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>
          </span>
        </div>
        <div class="kpi-card">
          <div>
            <div class="kpi-label">Completed Repairs</div>
            <div class="kpi-value">${s.completed}</div>
            <div class="kpi-meta">${s.rate}% resolution rate</div>
          </div>
          <span class="kpi-icon green">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          </span>
        </div>
      `;
    }

    const recentGrid = $('homeRecentGrid');
    if (recentGrid) {
      const sorted = [...state.complaints].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 6);
      recentGrid.innerHTML = sorted.map((c) => `
        <article class="report-card">
          <div class="report-card-img" data-lightbox="${esc(c.id)}">
            <img src="${esc(c.photo)}" alt="${esc(c.type)} at ${esc(c.location)}" loading="lazy" />
          </div>
          <div class="report-card-body">
            <div class="report-card-top">
              <span class="complaint-id">${esc(c.id)}</span>
              <span class="badge ${getStatusClass(c.status)}"><span class="badge-dot"></span>${esc(getStatusShort(c.status))}</span>
            </div>
            <h3 class="report-card-title">${esc(c.location)}</h3>
            <div class="report-card-meta">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
              <span>${esc(c.area)}, ${esc(c.city)}</span>
            </div>
            <div class="report-card-footer">
              <span class="badge badge-type">${esc(c.type)}</span>
              <button class="btn btn-secondary btn-sm" type="button" data-track-jump="${esc(c.id)}">Track Details</button>
            </div>
          </div>
        </article>
      `).join('');
    }
  }

  // =====================================================================
  // Interactive SVG Civic City Map Engine (Shared by Main Map & Mini Picker)
  // =====================================================================
  function latLngToXY(lat, lng, width = 820, height = 520) {
    const x = ((lng - MAP_BOUNDS.minLng) / (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng)) * width;
    const y = (1 - (lat - MAP_BOUNDS.minLat) / (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat)) * height;
    return { x, y };
  }

  function xyToLatLng(x, y, width = 820, height = 520) {
    const lng = MAP_BOUNDS.minLng + (x / width) * (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng);
    const lat = MAP_BOUNDS.maxLat - (y / height) * (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat);
    return {
      lat: Number(Math.max(MAP_BOUNDS.minLat, Math.min(MAP_BOUNDS.maxLat, lat)).toFixed(4)),
      lng: Number(Math.max(MAP_BOUNDS.minLng, Math.min(MAP_BOUNDS.maxLng, lng)).toFixed(4))
    };
  }

  function buildCityMapSvgMarkup(markersMarkup, showLabels = true) {
    const W = 820;
    const H = 520;
    const areas = [
      { label: 'Hebbal', lat: 13.038, lng: 77.597 },
      { label: 'Malleswaram', lat: 13.003, lng: 77.568 },
      { label: 'Rajajinagar', lat: 12.996, lng: 77.548 },
      { label: 'MG Road', lat: 12.976, lng: 77.606 },
      { label: 'Indiranagar', lat: 12.972, lng: 77.643 },
      { label: 'Whitefield', lat: 12.987, lng: 77.734 },
      { label: 'Koramangala', lat: 12.937, lng: 77.624 },
      { label: 'Jayanagar', lat: 12.926, lng: 77.581 },
      { label: 'Bellandur', lat: 12.927, lng: 77.676 },
      { label: 'HSR Layout', lat: 12.911, lng: 77.644 },
      { label: 'Silk Board', lat: 12.917, lng: 77.622 },
      { label: 'Electronic City', lat: 12.847, lng: 77.661 }
    ];

    const gridLines = [];
    for (let x = 60; x < W; x += 65) {
      gridLines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#d5e2ee" stroke-width="1"/>`);
    }
    for (let y = 50; y < H; y += 65) {
      gridLines.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#d5e2ee" stroke-width="1"/>`);
    }

    const labelNodes = showLabels
      ? areas.map((a) => {
          const p = latLngToXY(a.lat, a.lng, W, H);
          return `<text x="${p.x.toFixed(1)}" y="${(p.y + 19).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="#475569" style="pointer-events:none;" paint-order="stroke" stroke="#f4f8fb" stroke-width="3">${esc(a.label)}</text>`;
        }).join('')
      : '';

    return `
      <!-- Land Base -->
      <rect width="${W}" height="${H}" fill="#eef4f9"/>
      ${gridLines.join('')}

      <!-- Urban Neighborhood Blocks -->
      <rect x="115" y="135" width="160" height="105" rx="8" fill="#e2ebf3" opacity="0.65"/>
      <rect x="330" y="160" width="180" height="115" rx="8" fill="#e2ebf3" opacity="0.65"/>
      <rect x="570" y="125" width="175" height="125" rx="8" fill="#e2ebf3" opacity="0.65"/>
      <rect x="240" y="295" width="210" height="115" rx="8" fill="#e2ebf3" opacity="0.65"/>
      <rect x="495" y="305" width="190" height="125" rx="8" fill="#e2ebf3" opacity="0.65"/>

      <!-- Green Parks -->
      <ellipse cx="285" cy="205" rx="34" ry="22" fill="#cfe9dc" stroke="#a7d7bf" stroke-width="1.2"/>
      <text x="285" y="209" text-anchor="middle" font-size="9" font-weight="600" fill="#2f6f51">Cubbon Park</text>
      <ellipse cx="220" cy="312" rx="26" ry="18" fill="#cfe9dc" stroke="#a7d7bf" stroke-width="1.2"/>

      <!-- Water Bodies / Lakes -->
      <path d="M352 178 C372 164, 398 175, 392 195 C382 208, 355 202, 352 178Z" fill="#b8dcf7" stroke="#7fb9e8" stroke-width="1.2"/>
      <path d="M510 296 C548 282, 594 300, 582 326 C560 342, 514 328, 510 296Z" fill="#b8dcf7" stroke="#7fb9e8" stroke-width="1.2"/>
      <text x="546" y="316" text-anchor="middle" font-size="9" font-weight="600" fill="#1e5f91">Bellandur Lake</text>
      <ellipse cx="242" cy="84" rx="22" ry="11" fill="#b8dcf7" stroke="#7fb9e8" stroke-width="1"/>

      <!-- Arterial Highways & Ring Road (White casing + Blue/Slate stroke) -->
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        <!-- Outer Ring Road Loop -->
        <path d="M262 64 C395 55, 520 112, 540 220 C556 300, 505 362, 350 375 C210 385, 118 320, 128 195 C135 120, 195 72, 262 64Z" stroke="#94a3b8" stroke-width="11"/>
        <path d="M262 64 C395 55, 520 112, 540 220 C556 300, 505 362, 350 375 C210 385, 118 320, 128 195 C135 120, 195 72, 262 64Z" stroke="#ffffff" stroke-width="7.5"/>

        <!-- NH 44 North-South Corridor (Hebbal -> MG -> Silk Board -> E-City) -->
        <path d="M265 18 L272 195 L348 332 L468 498" stroke="#2563eb" stroke-width="8" opacity="0.28"/>
        <path d="M265 18 L272 195 L348 332 L468 498" stroke="#ffffff" stroke-width="4.5"/>

        <!-- East-West Corridor (Rajajinagar -> MG Rd -> Indiranagar -> Whitefield) -->
        <path d="M85 170 L272 195 L408 205 L575 190 L760 182" stroke="#64748b" stroke-width="7.5" opacity="0.32"/>
        <path d="M85 170 L272 195 L408 205 L575 190 L760 182" stroke="#ffffff" stroke-width="4.5"/>

        <!-- Secondary Arterials -->
        <path d="M162 125 L235 322 L348 332 L516 320 L690 285" stroke="#cbd5e1" stroke-width="5"/>
        <path d="M162 125 L235 322 L348 332 L516 320 L690 285" stroke="#ffffff" stroke-width="3"/>
        <path d="M408 205 L418 345 L468 498" stroke="#cbd5e1" stroke-width="4.5"/>
        <path d="M408 205 L418 345 L468 498" stroke="#ffffff" stroke-width="2.5"/>
      </g>

      <!-- Route Shields -->
      <rect x="249" y="25" width="34" height="16" rx="4" fill="#1d4ed8"/>
      <text x="266" y="36" text-anchor="middle" font-size="9" font-weight="700" fill="#fff">NH44</text>
      <rect x="655" y="160" width="38" height="16" rx="4" fill="#475569"/>
      <text x="674" y="171" text-anchor="middle" font-size="9" font-weight="700" fill="#fff">SH35</text>

      <!-- Compass Rose -->
      <g transform="translate(40,44)">
        <circle r="18" fill="rgba(255,255,255,0.9)" stroke="#cbd5e1" stroke-width="1"/>
        <polygon points="0,-12 4,2 0,-1 -4,2" fill="#1d4ed8"/>
        <polygon points="0,12 4,-2 0,1 -4,-2" fill="#94a3b8"/>
        <text y="-14" text-anchor="middle" font-size="7" font-weight="800" fill="#0f2942">N</text>
      </g>

      ${labelNodes}
      ${markersMarkup}
    `;
  }

  function renderMiniPicker() {
    const vp = $('miniPickerViewport');
    if (!vp) return;
    const lat = parseFloat($('repLat').value) || 12.9716;
    const lng = parseFloat($('repLng').value) || 77.5946;
    const p = latLngToXY(lat, lng, 820, 520);
    const pin = `
      <g transform="translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)})">
        <circle r="22" fill="rgba(29,78,216,0.18)"/>
        <path d="M0 -30 C-11 -30 -18 -21 -18 -11 C-18 2 0 18 0 18 C0 18 18 2 18 -11 C18 -21 11 -30 0 -30Z" fill="#1d4ed8" stroke="#fff" stroke-width="3"/>
        <circle cy="-11" r="6" fill="#fff"/>
      </g>
    `;
    vp.innerHTML = `<svg id="miniPickerSvg" viewBox="0 0 820 520" style="width:100%;height:100%;display:block;" preserveAspectRatio="xMidYMid slice">${buildCityMapSvgMarkup(pin, true)}</svg>`;
    $('miniPickerCoords').textContent = `Selected: ${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E`;

    const svg = $('miniPickerSvg');
    svg.addEventListener('click', (e) => {
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const ctm = svg.getScreenCTM();
      if (!ctm) return;
      const local = pt.matrixTransform(ctm.inverse());
      const ll = xyToLatLng(local.x, local.y, 820, 520);
      $('repLat').value = ll.lat.toFixed(4);
      $('repLng').value = ll.lng.toFixed(4);
      $('gpsStatusMsg').textContent = `Pinned custom map location: ${ll.lat.toFixed(4)}° N, ${ll.lng.toFixed(4)}° E.`;
      renderMiniPicker();
    });
  }

  function getFilteredMapComplaints() {
    return state.complaints.filter((c) => {
      if (state.mapTypeFilter !== 'all' && c.type !== state.mapTypeFilter) return false;
      if (state.mapStatusFilter === 'pending') {
        return c.status === 'Submitted' || c.status === 'Under Review';
      }
      if (state.mapStatusFilter === 'active') {
        return c.status === 'Assigned to Maintenance Team' || c.status === 'Repair in Progress';
      }
      if (state.mapStatusFilter === 'completed') {
        return c.status === 'Completed';
      }
      return true;
    });
  }

  function renderMainMap() {
    const vp = $('mainMapViewport');
    if (!vp) return;
    const filtered = getFilteredMapComplaints();
    $('mapCountBadge').textContent = `${filtered.length} ${filtered.length === 1 ? 'pin' : 'pins'}`;

    if (filtered.length && !filtered.some((c) => c.id === state.selectedMapId)) {
      state.selectedMapId = filtered[0].id;
    }

    const markers = filtered.map((c) => {
      const p = latLngToXY(Number(c.lat) || 12.9716, Number(c.lng) || 77.5946, 820, 520);
      const color = getMarkerColor(c.status);
      const selected = c.id === state.selectedMapId;
      const r = selected ? 14 : 10.5;
      const innerIcon = c.status === 'Completed'
        ? `<path d="M-4 0 L-1 3 L4.5 -3.5" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`
        : `<circle r="3.2" fill="#fff"/>`;
      return `
        <g class="map-marker" data-marker-id="${esc(c.id)}" transform="translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)})">
          <title>${esc(c.id)} – ${esc(c.type)} (${esc(c.status)})</title>
          ${selected ? `<circle r="24" fill="${color}" opacity="0.22"/>` : ''}
          <circle class="marker-circle" r="${r}" fill="${color}" stroke="#ffffff" stroke-width="2.5"/>
          ${innerIcon}
        </g>
      `;
    }).join('');

    let svgWrap = vp.querySelector('#mainMapSvg');
    if (!svgWrap) {
      svgWrap = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svgWrap.id = 'mainMapSvg';
      svgWrap.setAttribute('viewBox', '0 0 820 520');
      svgWrap.style.width = '100%';
      svgWrap.style.height = '100%';
      svgWrap.style.display = 'block';
      vp.prepend(svgWrap);
    }

    svgWrap.innerHTML = `<g id="mapTransformGroup" transform="translate(${state.mapPanX},${state.mapPanY}) scale(${state.mapZoom})">${buildCityMapSvgMarkup(markers, true)}</g>`;

    svgWrap.querySelectorAll('.map-marker').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        state.selectedMapId = el.dataset.markerId;
        renderMainMap();
      });
    });

    // Render selected panel
    const sel = filtered.find((c) => c.id === state.selectedMapId) || null;
    const panel = $('mapSelectedPanel');
    if (sel) {
      const team = getTeamById(sel.assignedTeamId);
      panel.innerHTML = `
        <div class="map-selected-card">
          <img src="${esc(sel.photo)}" alt="${esc(sel.location)}" data-lightbox="${esc(sel.id)}" style="cursor:pointer;" />
          <div style="padding:14px;">
            <div class="flex items-center justify-between gap-2 mb-2">
              <span class="complaint-id">${esc(sel.id)}</span>
              <span class="badge ${getStatusClass(sel.status)}"><span class="badge-dot"></span>${esc(getStatusShort(sel.status))}</span>
            </div>
            <div class="font-semibold" style="color:var(--blue-900); font-size:14px;">${esc(sel.location)}</div>
            <div class="text-xs text-muted mt-1">${esc(sel.area)}, ${esc(sel.city)} &middot; <span class="tabular">${Number(sel.lat).toFixed(4)}°N, ${Number(sel.lng).toFixed(4)}°E</span></div>
            <div class="flex flex-wrap gap-2 mt-2">
              <span class="badge badge-type">${esc(sel.type)}</span>
              <span class="badge ${getSeverityClass(sel.severity)}">${esc(sel.severity)} Priority</span>
            </div>
            <p class="text-sm text-muted mt-2" style="margin-bottom:10px;">${esc(sel.description)}</p>
            <div class="text-xs" style="color:var(--text-secondary); margin-bottom:10px;">
              <strong>Crew:</strong> ${team ? esc(team.name) : 'Not assigned yet'}
            </div>
            <div class="flex gap-2">
              <button class="btn btn-primary btn-sm" style="flex:1" type="button" data-track-jump="${esc(sel.id)}">Track Timeline</button>
              <button class="btn btn-secondary btn-sm" style="flex:1" type="button" data-goto="admin">Manage</button>
            </div>
          </div>
        </div>
      `;
    } else {
      panel.innerHTML = `<div class="empty-state">No complaints match the current map filter.</div>`;
    }

    // Side list
    const list = $('mapSideList');
    list.innerHTML = filtered.map((c) => `
      <button type="button" class="map-list-item ${c.id === state.selectedMapId ? 'selected' : ''}" data-select-map="${esc(c.id)}">
        <div style="min-width:0;">
          <div class="flex items-center gap-2">
            <span class="legend-dot" style="background:${getMarkerColor(c.status)}; flex-shrink:0;"></span>
            <strong style="font-size:12.5px; color:var(--blue-900); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; display:block;">${esc(c.area)}</strong>
          </div>
          <div class="text-xs text-muted" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(c.id)} &middot; ${esc(c.type)}</div>
        </div>
        <span class="badge ${getStatusClass(c.status)}" style="font-size:10px; padding:2px 7px;">${esc(c.status === 'Completed' ? 'Done' : c.status === 'Repair in Progress' ? 'Repairing' : c.status === 'Assigned to Maintenance Team' ? 'Assigned' : 'Pending')}</span>
      </button>
    `).join('');

    list.querySelectorAll('[data-select-map]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedMapId = btn.dataset.selectMap;
        renderMainMap();
      });
    });
  }

  function setupMapInteractions() {
    const vp = $('mainMapViewport');
    if (!vp) return;
    let dragging = false;
    let startX = 0;
    let startY = 0;

    vp.addEventListener('mousedown', (e) => {
      if (e.target.closest('.map-marker') || e.target.closest('.map-controls')) return;
      dragging = true;
      startX = e.clientX - state.mapPanX;
      startY = e.clientY - state.mapPanY;
    });
    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      state.mapPanX = e.clientX - startX;
      state.mapPanY = e.clientY - startY;
      const g = document.getElementById('mapTransformGroup');
      if (g) g.setAttribute('transform', `translate(${state.mapPanX},${state.mapPanY}) scale(${state.mapZoom})`);
    });
    window.addEventListener('mouseup', () => { dragging = false; });

    $('mapZoomIn').addEventListener('click', () => {
      state.mapZoom = Math.min(2.4, Number((state.mapZoom + 0.25).toFixed(2)));
      renderMainMap();
    });
    $('mapZoomOut').addEventListener('click', () => {
      state.mapZoom = Math.max(0.85, Number((state.mapZoom - 0.25).toFixed(2)));
      renderMainMap();
    });
    $('mapZoomReset').addEventListener('click', () => {
      state.mapZoom = 1;
      state.mapPanX = 0;
      state.mapPanY = 0;
      renderMainMap();
    });

    $('mapStatusFilters').querySelectorAll('.pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.mapStatusFilter = btn.dataset.mapStatus;
        $('mapStatusFilters').querySelectorAll('.pill-btn').forEach((b) => b.classList.toggle('active', b === btn));
        renderMainMap();
      });
    });

    $('mapTypeFilter').addEventListener('change', (e) => {
      state.mapTypeFilter = e.target.value;
      renderMainMap();
    });
  }

  // =====================================================================
  // 2. Report Damage Form & Image Upload
  // =====================================================================
  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxW = 720;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.76));
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function handleSelectedFile(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('Please upload a valid JPG, PNG, or WebP image.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast('Image exceeds 5 MB limit. Please pick a smaller photo.', 'error');
      return;
    }
    compressImage(file)
      .then((dataUrl) => {
        state.uploadedPhotoData = dataUrl;
        state.uploadedPhotoName = file.name;
        $('photoPreviewImg').src = dataUrl;
        $('photoPreviewName').textContent = `${file.name} (ready to upload)`;
        $('photoPreviewWrap').style.display = 'block';
        $('err-repPhoto').classList.remove('visible');
        toast('Photo attached successfully.', 'success');
      })
      .catch(() => toast('Could not process selected image.', 'error'));
  }

  function setupReportForm() {
    // Damage type selector cards
    const picker = $('damageTypePicker');
    picker.querySelectorAll('.damage-option').forEach((btn) => {
      btn.addEventListener('click', () => {
        picker.querySelectorAll('.damage-option').forEach((b) => {
          b.classList.remove('selected');
          b.setAttribute('aria-checked', 'false');
        });
        btn.classList.add('selected');
        btn.setAttribute('aria-checked', 'true');
        $('repType').value = btn.dataset.type;
      });
    });

    // Dropzone & file input
    const dz = $('photoDropzone');
    const fileInput = $('repPhotoInput');
    dz.addEventListener('click', () => fileInput.click());
    dz.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
    fileInput.addEventListener('change', (e) => handleSelectedFile(e.target.files[0]));
    dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('dragover'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.classList.remove('dragover');
      handleSelectedFile(e.dataTransfer.files[0]);
    });

    $('removePhotoBtn').addEventListener('click', () => {
      state.uploadedPhotoData = '';
      state.uploadedPhotoName = '';
      fileInput.value = '';
      $('photoPreviewWrap').style.display = 'none';
    });

    // Char count
    $('repDesc').addEventListener('input', (e) => {
      $('descCharCount').textContent = `${e.target.value.length} / 600`;
    });

    // Coordinate input sync with mini map
    ['repLat', 'repLng'].forEach((id) => {
      $(id).addEventListener('change', renderMiniPicker);
    });

    // Use GPS button (with graceful demo fallback)
    $('useGpsBtn').addEventListener('click', () => {
      const msg = $('gpsStatusMsg');
      msg.textContent = 'Detecting coordinates...';
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            $('repLat').value = pos.coords.latitude.toFixed(4);
            $('repLng').value = pos.coords.longitude.toFixed(4);
            msg.textContent = `GPS captured (±${Math.round(pos.coords.accuracy)}m accuracy).`;
            renderMiniPicker();
            toast('GPS coordinates captured!', 'success');
          },
          () => {
            // Friendly simulated fallback inside Bengaluru road grid
            const lat = (12.905 + Math.random() * 0.11).toFixed(4);
            const lng = (77.565 + Math.random() * 0.14).toFixed(4);
            $('repLat').value = lat;
            $('repLng').value = lng;
            msg.textContent = `Browser GPS unavailable — populated demo road coordinate (${lat}°N, ${lng}°E).`;
            renderMiniPicker();
            toast('Demo GPS coordinate applied.', 'info');
          },
          { timeout: 3500 }
        );
      } else {
        $('repLat').value = '12.9716';
        $('repLng').value = '77.5946';
        msg.textContent = 'Geolocation unsupported — default city center coordinate set.';
        renderMiniPicker();
      }
    });

    // Submit complaint
    $('reportForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      let valid = true;

      const name = $('repName').value.trim();
      const mobile = $('repMobile').value.trim();
      const location = $('repLocation').value.trim();
      const city = $('repCity').value.trim();
      const area = $('repArea').value.trim();
      const type = $('repType').value;
      const severity = $('repSeverity').value;
      const email = $('repEmail').value.trim();
      const desc = $('repDesc').value.trim();
      const lat = parseFloat($('repLat').value);
      const lng = parseFloat($('repLng').value);

      const toggleErr = (inputId, errId, cond) => {
        if (inputId) $(inputId).classList.toggle('invalid', !cond);
        $(errId).classList.toggle('visible', !cond);
        if (!cond) valid = false;
      };

      toggleErr('repName', 'err-repName', name.length >= 2);
      toggleErr('repMobile', 'err-repMobile', /^\d{10}$/.test(mobile));
      toggleErr('repLocation', 'err-repLocation', location.length >= 5);
      toggleErr('repArea', 'err-repArea', area.length >= 2);
      toggleErr('repDesc', 'err-repDesc', desc.length >= 15);
      toggleErr(null, 'err-repPhoto', Boolean(state.uploadedPhotoData));

      if (!valid) {
        toast('Please fix the highlighted fields before submitting.', 'error');
        return;
      }

      const newId = generateNextId();
      const record = {
        id: newId,
        userName: name,
        mobile,
        email,
        location,
        city,
        area,
        type,
        severity,
        description: desc,
        lat: isNaN(lat) ? 12.9716 : lat,
        lng: isNaN(lng) ? 77.5946 : lng,
        photo: state.uploadedPhotoData,
        status: 'Submitted',
        assignedTeamId: '',
        progress: 0,
        targetDate: '',
        completionDate: '',
        notes: '',
        createdAt: new Date().toISOString(),
        history: [
          {
            status: 'Submitted',
            date: todayISO(),
            note: `Complaint reported by ${name} with photographic evidence.`
          }
        ]
      };

      if (DB.mode === 'api') {
        try {
          const res = await fetch('/api/complaints', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(record)
          });
          if (res.ok) {
            const saved = await res.json();
            state.complaints.unshift(saved.complaint || record);
          } else {
            throw new Error('Server error');
          }
        } catch (err) {
          toast('Failed to save to SQLite server; saving locally.', 'error');
          state.complaints.unshift(record);
          await persistSnapshot();
        }
      } else {
        state.complaints.unshift(record);
        await persistSnapshot();
      }

      state.lastCreatedId = record.id;
      state.lastTrackedId = record.id;
      state.selectedMapId = record.id;
      $('newComplaintId').textContent = record.id;
      openModal('successModal');

      // Reset form cleanly
      $('reportForm').reset();
      $('repLat').value = '12.9716';
      $('repLng').value = '77.5946';
      $('descCharCount').textContent = '0 / 600';
      state.uploadedPhotoData = '';
      state.uploadedPhotoName = '';
      $('photoPreviewWrap').style.display = 'none';
      picker.querySelectorAll('.damage-option').forEach((b, idx) => {
        b.classList.toggle('selected', idx === 0);
        b.setAttribute('aria-checked', idx === 0 ? 'true' : 'false');
      });
      $('repType').value = 'Pothole';
      autofillFromUser();
      renderMiniPicker();
      renderAllViews();
    });

    $('resetReportFormBtn').addEventListener('click', () => {
      state.uploadedPhotoData = '';
      state.uploadedPhotoName = '';
      $('photoPreviewWrap').style.display = 'none';
      $('descCharCount').textContent = '0 / 600';
      document.querySelectorAll('#reportForm .invalid').forEach((el) => el.classList.remove('invalid'));
      document.querySelectorAll('#reportForm .field-error').forEach((el) => el.classList.remove('visible'));
    });

    $('copyNewIdBtn').addEventListener('click', () => {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(state.lastCreatedId).catch(() => {});
      }
      toast(`Copied ${state.lastCreatedId}`, 'success');
    });

    $('trackNewIdBtn').addEventListener('click', () => {
      closeModal('successModal');
      switchView('track');
    });
  }

  // =====================================================================
  // 3. Track Complaint View
  // =====================================================================
  function renderTrackQuickChips() {
    const wrap = $('trackQuickChips');
    if (!wrap) return;
    const sample = state.complaints.slice(0, 5);
    wrap.innerHTML = '<span>Quick lookup:</span>' + sample.map((c) =>
      `<button type="button" class="quick-chip-dark" data-track-id="${esc(c.id)}">${esc(c.id)}</button>`
    ).join('');
  }

  function renderTrackView(idInput) {
    renderTrackQuickChips();
    const id = String(idInput || state.lastTrackedId || '').trim().toUpperCase();
    if ($('trackIdInput')) $('trackIdInput').value = id;

    const container = $('trackResultContainer');
    if (!container) return;

    const c = state.complaints.find((item) => item.id.toUpperCase() === id);
    if (!c) {
      container.innerHTML = `
        <div class="card">
          <div class="empty-state">
            <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin:0 auto 10px; opacity:0.55;"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
            <h3 style="margin:0 0 4px; color:var(--blue-900);">Complaint Not Found</h3>
            <p style="margin:0;">No record matches <strong>${esc(id || 'empty query')}</strong>. Try clicking one of the quick complaint IDs above.</p>
          </div>
        </div>
      `;
      return;
    }

    const currentIdx = STATUSES.indexOf(c.status);
    const team = getTeamById(c.assignedTeamId);

    const timelineHtml = STATUSES.map((st, idx) => {
      const cls = idx < currentIdx ? 'done' : idx === currentIdx ? (c.status === 'Completed' ? 'done' : 'current') : 'upcoming';
      const icon = idx < currentIdx || (idx === currentIdx && c.status === 'Completed')
        ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><polyline points="20 6 9 17 4 12"/></svg>`
        : `<span style="font-size:12px;font-weight:800;">${idx + 1}</span>`;
      const hist = (c.history || []).find((h) => h.status === st);
      return `
        <div class="timeline-step ${cls}">
          <div class="timeline-node">${icon}</div>
          <div>
            <div class="timeline-label">${esc(st)}</div>
            <div class="text-xs text-muted">${hist ? formatDate(hist.date) : (cls === 'upcoming' ? 'Pending' : '')}</div>
          </div>
        </div>
      `;
    }).join('');

    const historyItems = [...(c.history || [])].reverse().map((h) => `
      <li>
        <span class="history-dot" style="background:${getMarkerColor(h.status)}"></span>
        <div>
          <div class="font-semibold" style="color:var(--blue-900);">${esc(h.status)} <span class="text-xs text-muted" style="font-weight:500;">&middot; ${formatDate(h.date)}</span></div>
          <div class="text-sm text-muted">${esc(h.note || '')}</div>
        </div>
      </li>
    `).join('');

    container.innerHTML = `
      <div class="card mb-3">
        <div class="card-header">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <span class="complaint-id" style="font-size:15px;">${esc(c.id)}</span>
              <span class="badge ${getStatusClass(c.status)}"><span class="badge-dot"></span>${esc(c.status)}</span>
              <span class="badge ${getSeverityClass(c.severity)}">${esc(c.severity)} Priority</span>
            </div>
            <h3 style="margin-top:6px; font-size:18px;">${esc(c.location)}</h3>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-secondary btn-sm" type="button" data-map-jump="${esc(c.id)}">View on Map</button>
            <button class="btn btn-primary btn-sm" type="button" data-goto="maintenance">Update Progress</button>
          </div>
        </div>
        <div class="card-body">
          <div class="timeline">${timelineHtml}</div>
          <div class="mt-3">
            <div class="flex justify-between text-xs font-semibold mb-1" style="color:var(--blue-900);">
              <span>Overall Repair Progress</span>
              <span class="tabular">${Number(c.progress || 0)}%</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${c.status === 'Completed' ? 'done' : ''}" style="width:${Number(c.progress || 0)}%;"></div>
            </div>
          </div>
        </div>
      </div>

      <div class="track-detail-grid">
        <div class="card">
          <div class="card-header"><h3>Uploaded Photograph</h3></div>
          <div class="card-body">
            <div class="track-photo" data-lightbox="${esc(c.id)}">
              <img src="${esc(c.photo)}" alt="${esc(c.type)} at ${esc(c.location)}" />
            </div>
            <p class="text-xs text-muted mt-2" style="margin-bottom:0;">Click image to inspect full-resolution photo.</p>
          </div>
        </div>

        <div style="display:grid; gap:16px;">
          <div class="card">
            <div class="card-header"><h3>Complaint &amp; Repair Details</h3></div>
            <div class="card-body">
              <p style="margin:0; color:var(--grey-700);">${esc(c.description)}</p>
              <div class="detail-kv">
                <div class="kv-item"><span>Damage Type</span><strong>${esc(c.type)}</strong></div>
                <div class="kv-item"><span>City &amp; Area</span><strong>${esc(c.area)}, ${esc(c.city)}</strong></div>
                <div class="kv-item"><span>Reported By</span><strong>${esc(c.userName)} (${esc(maskPhone(c.mobile))})</strong></div>
                <div class="kv-item"><span>Submitted Date</span><strong>${formatDate(c.createdAt)}</strong></div>
                <div class="kv-item"><span>GPS Coordinates</span><strong class="tabular">${Number(c.lat).toFixed(4)}° N, ${Number(c.lng).toFixed(4)}° E</strong></div>
                <div class="kv-item"><span>Assigned Crew</span><strong>${team ? esc(team.name) : 'Awaiting Assignment'}</strong></div>
                <div class="kv-item"><span>Target Date</span><strong>${formatDate(c.targetDate)}</strong></div>
                <div class="kv-item"><span>Completion Date</span><strong>${c.completionDate ? formatDate(c.completionDate) : 'Pending Completion'}</strong></div>
              </div>
              ${c.notes ? `<div style="margin-top:12px; padding:10px 12px; background:var(--blue-50); border:1px solid var(--blue-100); border-radius:8px; font-size:13px;"><strong style="color:var(--blue-900);">Field Engineer Note:</strong> ${esc(c.notes)}</div>` : ''}
            </div>
          </div>

          <div class="card">
            <div class="card-header"><h3>Activity &amp; Status History</h3></div>
            <div class="card-body">
              <ul class="history-list">${historyItems}</ul>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // =====================================================================
  // 5. Admin Dashboard & Interactive SVG Charts
  // =====================================================================
  function showTooltip(e, html) {
    const tip = $('chartTooltip');
    if (!tip) return;
    tip.innerHTML = html;
    tip.style.display = 'block';
    tip.style.left = (e.clientX + 12) + 'px';
    tip.style.top = (e.clientY - 12) + 'px';
  }

  function hideTooltip() {
    const tip = $('chartTooltip');
    if (tip) tip.style.display = 'none';
  }

  function renderAdminCharts() {
    // 1) Bar Chart: Complaints by Damage Type
    const typeCounts = DAMAGE_TYPES.map((t) => ({
      type: t,
      count: state.complaints.filter((c) => c.type === t).length
    }));
    const maxCount = Math.max(1, ...typeCounts.map((d) => d.count));
    const barColors = ['#1d4ed8', '#2563eb', '#0284c7', '#3b82f6', '#64748b'];

    const barRows = typeCounts.map((d, i) => {
      const y = 16 + i * 38;
      const w = (d.count / maxCount) * 195;
      const shortLabel = d.type.length > 13 ? d.type.slice(0, 12) + '…' : d.type;
      return `
        <g class="chart-bar-hit" data-tip="${esc(d.type)}: ${d.count} complaint${d.count === 1 ? '' : 's'}">
          <text x="2" y="${y + 16}" font-size="11.5" font-weight="600" fill="#334155">${esc(shortLabel)}</text>
          <rect x="98" y="${y + 3}" width="195" height="18" rx="5" fill="#f1f5f9"/>
          <rect x="98" y="${y + 3}" width="${w.toFixed(1)}" height="18" rx="5" fill="${barColors[i]}" style="transition:width 0.3s ease;"/>
          <text x="${(104 + w).toFixed(1)}" y="${y + 16}" font-size="11.5" font-weight="700" fill="#0f2942">${d.count}</text>
        </g>
      `;
    }).join('');

    $('chartDamageTypes').innerHTML = `<svg viewBox="0 0 330 212" style="width:100%; height:auto;">${barRows}</svg>`;

    // 2) Donut Chart: Status Distribution
    const s = computeStats();
    const segments = [
      { label: 'Submitted', value: s.submitted, color: '#64748b' },
      { label: 'Under Review', value: s.review, color: '#f59e0b' },
      { label: 'Assigned', value: s.assigned, color: '#0284c7' },
      { label: 'In Progress', value: s.inProgress, color: '#1d4ed8' },
      { label: 'Completed', value: s.completed, color: '#059669' }
    ];
    const total = Math.max(1, s.total);
    const R = 62;
    const C = 2 * Math.PI * R;
    let offset = 0;

    const arcs = segments.map((seg) => {
      const len = (seg.value / total) * C;
      const node = seg.value > 0
        ? `<circle class="chart-bar-hit" data-tip="${esc(seg.label)}: ${seg.value} (${Math.round((seg.value / total) * 100)}%)" cx="82" cy="88" r="${R}" fill="none" stroke="${seg.color}" stroke-width="22" stroke-dasharray="${len.toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 82 88)" style="cursor:pointer;"/>`
        : '';
      offset += len;
      return node;
    }).join('');

    const legend = segments.map((seg, i) => `
      <g transform="translate(174, ${26 + i * 27})">
        <rect width="10" height="10" rx="3" fill="${seg.color}"/>
        <text x="16" y="9" font-size="11.5" font-weight="600" fill="#334155">${esc(seg.label)}</text>
        <text x="122" y="9" text-anchor="end" font-size="11.5" font-weight="800" fill="#0f2942">${seg.value}</text>
      </g>
    `).join('');

    $('chartStatusDonut').innerHTML = `
      <svg viewBox="0 0 304 176" style="width:100%; height:auto;">
        <circle cx="82" cy="88" r="${R}" fill="none" stroke="#e2e8f0" stroke-width="22"/>
        ${arcs}
        <text x="82" y="84" text-anchor="middle" font-size="22" font-weight="800" fill="#0f2942">${s.total}</text>
        <text x="82" y="102" text-anchor="middle" font-size="10.5" font-weight="600" fill="#64748b">TOTAL</text>
        ${legend}
      </svg>
    `;

    // 3) Monthly Dual Line / Area Chart
    const trend = [...MONTHLY_BASELINE, { month: 'Dec', reported: s.total, completed: s.completed }];
    const maxY = Math.max(35, ...trend.flatMap((d) => [d.reported, d.completed])) + 4;
    const xPos = (i) => 36 + i * 54;
    const yPos = (val) => 162 - (val / maxY) * 126;

    const repPts = trend.map((d, i) => `${xPos(i)},${yPos(d.reported).toFixed(1)}`).join(' ');
    const compPts = trend.map((d, i) => `${xPos(i)},${yPos(d.completed).toFixed(1)}`).join(' ');
    const repArea = `${xPos(0)},162 ${repPts} ${xPos(trend.length - 1)},162`;

    const yTicks = [0, Math.round(maxY / 2), Math.round(maxY)].map((v) => `
      <line x1="30" y1="${yPos(v).toFixed(1)}" x2="316" y2="${yPos(v).toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="3 3"/>
      <text x="24" y="${(yPos(v) + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="#64748b">${v}</text>
    `).join('');

    const dots = trend.map((d, i) => `
      <text x="${xPos(i)}" y="182" text-anchor="middle" font-size="11" font-weight="600" fill="#475569">${d.month}</text>
      <circle class="chart-bar-hit" data-tip="${d.month}: ${d.reported} reported" cx="${xPos(i)}" cy="${yPos(d.reported).toFixed(1)}" r="4.5" fill="#1d4ed8" stroke="#fff" stroke-width="1.8"/>
      <circle class="chart-bar-hit" data-tip="${d.month}: ${d.completed} completed" cx="${xPos(i)}" cy="${yPos(d.completed).toFixed(1)}" r="4.5" fill="#059669" stroke="#fff" stroke-width="1.8"/>
    `).join('');

    $('chartMonthlyTrend').innerHTML = `
      <svg viewBox="0 0 330 206" style="width:100%; height:auto;">
        ${yTicks}
        <polygon points="${repArea}" fill="rgba(29,78,216,0.09)"/>
        <polyline points="${repPts}" fill="none" stroke="#1d4ed8" stroke-width="2.5" stroke-linejoin="round"/>
        <polyline points="${compPts}" fill="none" stroke="#059669" stroke-width="2.5" stroke-linejoin="round"/>
        ${dots}
        <g transform="translate(88, 198)">
          <rect x="0" y="-7" width="10" height="4" rx="2" fill="#1d4ed8"/>
          <text x="15" y="-2" font-size="10.5" font-weight="600" fill="#334155">Reported</text>
          <rect x="82" y="-7" width="10" height="4" rx="2" fill="#059669"/>
          <text x="97" y="-2" font-size="10.5" font-weight="600" fill="#334155">Completed</text>
        </g>
      </svg>
    `;

    // Attach hover tooltips across charts
    document.querySelectorAll('.chart-bar-hit').forEach((node) => {
      node.addEventListener('mousemove', (e) => showTooltip(e, node.dataset.tip));
      node.addEventListener('mouseleave', hideTooltip);
    });
  }

  function renderAdminDashboard() {
    const s = computeStats();
    $('adminKpiGrid').innerHTML = `
      <div class="kpi-card">
        <div>
          <div class="kpi-label">Total Logged Reports</div>
          <div class="kpi-value">${s.total}</div>
          <div class="kpi-meta">Across all city wards</div>
        </div>
        <span class="kpi-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20V10M18 20V4M6 20v-4"/></svg></span>
      </div>
      <div class="kpi-card">
        <div>
          <div class="kpi-label">Awaiting Action</div>
          <div class="kpi-value">${s.submitted + s.review}</div>
          <div class="kpi-meta">${s.submitted} new &middot; ${s.review} under review</div>
        </div>
        <span class="kpi-icon red"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></span>
      </div>
      <div class="kpi-card">
        <div>
          <div class="kpi-label">Active Repairs</div>
          <div class="kpi-value">${s.assigned + s.inProgress}</div>
          <div class="kpi-meta">${s.assigned} assigned &middot; ${s.inProgress} on-site</div>
        </div>
        <span class="kpi-icon sky"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg></span>
      </div>
      <div class="kpi-card">
        <div>
          <div class="kpi-label">Resolution Rate</div>
          <div class="kpi-value">${s.rate}%</div>
          <div class="kpi-meta">${s.completed} completed repairs</div>
        </div>
        <span class="kpi-icon green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg></span>
      </div>
    `;

    renderAdminCharts();
    renderAdminTable();
  }

  function renderAdminTable() {
    const query = ($('adminSearchInput').value || '').trim().toLowerCase();
    const statusFilter = $('adminStatusFilter').value;
    const typeFilter = $('adminTypeFilter').value;

    const rows = state.complaints.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (typeFilter !== 'all' && c.type !== typeFilter) return false;
      if (query) {
        const hay = `${c.id} ${c.location} ${c.area} ${c.city} ${c.userName} ${c.type}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    $('adminTableCount').textContent = rows.length;
    const tbody = $('adminTableBody');
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state">No complaints match your search or filters.</div></td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map((c) => `
      <tr>
        <td>
          <img class="table-thumb" src="${esc(c.photo)}" alt="${esc(c.type)}" data-lightbox="${esc(c.id)}" title="Click to enlarge photo" />
        </td>
        <td>
          <div class="complaint-id">${esc(c.id)}</div>
          <div class="text-xs text-muted">${formatDate(c.createdAt)}</div>
        </td>
        <td style="min-width:190px;">
          <div class="font-semibold" style="color:var(--blue-900); font-size:12.5px;">${esc(c.location)}</div>
          <div class="text-xs text-muted">${esc(c.area)}, ${esc(c.city)}</div>
          <button type="button" class="text-xs" style="border:none;background:none;padding:0;color:var(--blue-700);cursor:pointer;font-weight:600;" data-map-jump="${esc(c.id)}">
            ${Number(c.lat).toFixed(4)}°N, ${Number(c.lng).toFixed(4)}°E &rarr;
          </button>
        </td>
        <td>
          <span class="badge badge-type">${esc(c.type)}</span>
          <div class="mt-2"><span class="badge ${getSeverityClass(c.severity)}" style="font-size:10.5px;">${esc(c.severity)}</span></div>
        </td>
        <td>
          <div class="font-semibold" style="font-size:12.5px;">${esc(c.userName)}</div>
          <div class="text-xs text-muted tabular">${esc(c.mobile)}</div>
        </td>
        <td>
          <select class="table-select" data-assign-id="${esc(c.id)}" aria-label="Assign team for ${esc(c.id)}">
            <option value="">Unassigned</option>
            ${state.teams.map((t) => `<option value="${esc(t.id)}" ${c.assignedTeamId === t.id ? 'selected' : ''}>${esc(t.name.split(' – ')[0])}</option>`).join('')}
          </select>
        </td>
        <td>
          <select class="table-select" data-status-id="${esc(c.id)}" aria-label="Update status for ${esc(c.id)}">
            ${STATUSES.map((st) => `<option value="${esc(st)}" ${c.status === st ? 'selected' : ''}>${esc(st)}</option>`).join('')}
          </select>
        </td>
        <td>
          <div class="flex gap-2">
            <button class="icon-btn" type="button" title="Track details" data-track-jump="${esc(c.id)}">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            </button>
            <button class="icon-btn danger" type="button" title="Delete invalid complaint" data-delete-id="${esc(c.id)}">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>
            </button>
          </div>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-assign-id]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const id = sel.dataset.assignId;
        const teamId = sel.value;
        const c = state.complaints.find((x) => x.id === id);
        if (!c) return;
        const team = getTeamById(teamId);
        const patch = { assignedTeamId: teamId };
        if (teamId && (c.status === 'Submitted' || c.status === 'Under Review')) {
          patch.status = 'Assigned to Maintenance Team';
          patch.progress = Math.max(c.progress || 0, 20);
        }
        await updateComplaint(id, patch, team ? `Assigned to ${team.name}.` : 'Team assignment cleared.');
        toast(team ? `${id} assigned to ${team.name.split(' – ')[0]}.` : `Unassigned crew from ${id}.`, 'success');
      });
    });

    tbody.querySelectorAll('[data-status-id]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const id = sel.dataset.statusId;
        const status = sel.value;
        const patch = { status };
        if (status === 'Submitted') patch.progress = 0;
        else if (status === 'Under Review') patch.progress = 10;
        else if (status === 'Assigned to Maintenance Team') patch.progress = 25;
        else if (status === 'Repair in Progress') patch.progress = 60;
        else if (status === 'Completed') {
          patch.progress = 100;
          patch.completionDate = todayISO();
        }
        await updateComplaint(id, patch, `Status updated to "${status}" by Admin.`);
        toast(`${id} marked as ${status}.`, 'success');
      });
    });

    tbody.querySelectorAll('[data-delete-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.pendingDeleteId = btn.dataset.deleteId;
        $('deleteModalText').textContent = `Permanently delete complaint ${state.pendingDeleteId}? This simulates removing spam, duplicate, or invalid citizen submissions.`;
        openModal('deleteModal');
      });
    });
  }

  async function updateComplaint(id, patch, historyNote) {
    const c = state.complaints.find((x) => x.id === id);
    if (!c) return;
    const statusChanged = patch.status && patch.status !== c.status;
    Object.assign(c, patch);
    if (!Array.isArray(c.history)) c.history = [];
    if (historyNote || statusChanged) {
      c.history.push({
        status: c.status,
        date: todayISO(),
        note: historyNote || `Updated to ${c.status}.`
      });
    }

    if (DB.mode === 'api') {
      try {
        await fetch(`/api/complaints/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...patch, historyNote })
        });
      } catch (e) {}
    } else {
      await persistSnapshot();
    }

    renderAllViews();
  }

  async function deleteComplaint(id) {
    state.complaints = state.complaints.filter((c) => c.id !== id);
    if (DB.mode === 'api') {
      try {
        await fetch(`/api/complaints/${encodeURIComponent(id)}`, { method: 'DELETE' });
      } catch (e) {}
    } else {
      await persistSnapshot();
    }
    toast(`Deleted complaint ${id}.`, 'info');
    renderAllViews();
  }

  function exportCsv() {
    const headers = ['ID', 'Location', 'Area', 'City', 'Type', 'Severity', 'Status', 'Reporter', 'Mobile', 'Latitude', 'Longitude', 'Assigned Team', 'Progress %', 'Completion Date'];
    const lines = [headers.join(',')];
    state.complaints.forEach((c) => {
      const team = getTeamById(c.assignedTeamId);
      const row = [
        c.id, c.location, c.area, c.city, c.type, c.severity, c.status,
        c.userName, c.mobile, c.lat, c.lng, team ? team.name : 'Unassigned',
        c.progress || 0, c.completionDate || ''
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`);
      lines.push(row.join(','));
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smart_road_care_complaints_${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast('CSV report downloaded.', 'success');
  }

  // =====================================================================
  // 6. Maintenance Management View
  // =====================================================================
  function renderMaintenanceView() {
    const teamSel = $('maintTeamFilter');
    const currentTeamVal = teamSel.value || 'all';
    teamSel.innerHTML = `<option value="all">All Maintenance Teams</option>` +
      state.teams.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
    teamSel.value = currentTeamVal;

    // Teams directory cards
    $('maintenanceTeamsGrid').innerHTML = state.teams.map((t) => {
      const assigned = state.complaints.filter((c) => c.assignedTeamId === t.id);
      const open = assigned.filter((c) => c.status !== 'Completed').length;
      const done = assigned.filter((c) => c.status === 'Completed').length;
      const loadPct = Math.min(100, Math.round((open / Math.max(1, t.capacity)) * 100));
      const initials = t.name.split(' ')[1] ? t.name.split(' ')[1].slice(0, 2).toUpperCase() : 'TM';
      return `
        <div class="team-card">
          <div class="flex items-center gap-3 mb-3">
            <span class="team-avatar">${esc(initials)}</span>
            <div style="min-width:0;">
              <div class="font-semibold" style="color:var(--blue-900); font-size:13.5px;">${esc(t.name.split(' – ')[0])}</div>
              <div class="text-xs text-muted">${esc(t.name.split(' – ')[1] || '')}</div>
            </div>
          </div>
          <div class="text-xs" style="display:grid; gap:4px; color:var(--text-secondary); margin-bottom:10px;">
            <div><strong>Lead:</strong> ${esc(t.lead)}</div>
            <div><strong>Zone:</strong> ${esc(t.zone)}</div>
            <div><strong>Phone:</strong> <span class="tabular">${esc(t.phone)}</span></div>
            <div><strong>Specialty:</strong> ${esc(t.specialty)}</div>
          </div>
          <div class="flex justify-between text-xs font-semibold mb-1">
            <span style="color:var(--blue-700);">${open} Active</span>
            <span style="color:var(--green-700);">${done} Completed</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${loadPct >= 80 ? '' : 'done'}" style="width:${loadPct}%;"></div>
          </div>
        </div>
      `;
    }).join('');

    // Assigned tasks list
    const statusFilter = $('maintStatusFilter').value;
    const tasks = state.complaints.filter((c) => {
      if (!c.assignedTeamId) return false;
      if (currentTeamVal !== 'all' && c.assignedTeamId !== currentTeamVal) return false;
      if (statusFilter === 'active' && c.status === 'Completed') return false;
      if (statusFilter === 'Completed' && c.status !== 'Completed') return false;
      return true;
    });

    const grid = $('maintenanceTasksGrid');
    if (!tasks.length) {
      grid.innerHTML = `<div class="card" style="grid-column:1/-1;"><div class="empty-state">No maintenance tasks assigned for this filter. Assign complaints in the Admin Dashboard to populate this board.</div></div>`;
      return;
    }

    grid.innerHTML = tasks.map((c) => {
      const team = getTeamById(c.assignedTeamId);
      const pct = Number(c.progress || 0);
      return `
        <div class="task-card" data-task-card="${esc(c.id)}">
          <div class="task-head">
            <img src="${esc(c.photo)}" alt="${esc(c.location)}" data-lightbox="${esc(c.id)}" />
            <div style="flex:1; min-width:0;">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="complaint-id">${esc(c.id)}</span>
                <span class="badge ${getStatusClass(c.status)}"><span class="badge-dot"></span>${esc(getStatusShort(c.status))}</span>
              </div>
              <div class="font-semibold" style="color:var(--blue-900); font-size:14px; margin-top:3px;">${esc(c.location)}</div>
              <div class="text-xs text-muted">${esc(c.type)} &middot; ${team ? esc(team.name) : ''}</div>
            </div>
          </div>

          <div class="task-controls">
            <div class="field" style="grid-column:1/-1;">
              <div class="flex justify-between">
                <label for="prog-${esc(c.id)}">Repair Progress</label>
                <strong class="tabular text-xs" id="progLabel-${esc(c.id)}" style="color:var(--blue-700);">${pct}%</strong>
              </div>
              <input type="range" min="0" max="100" step="5" value="${pct}" id="prog-${esc(c.id)}" style="width:100%; accent-color:var(--blue-700);" />
            </div>
            <div class="field">
              <label for="compDate-${esc(c.id)}">Repair Completion Date</label>
              <input class="input" type="date" id="compDate-${esc(c.id)}" value="${esc(c.completionDate || '')}" style="padding:6px 8px; font-size:12.5px;" />
            </div>
            <div class="field">
              <label for="targetDate-${esc(c.id)}">Target Date</label>
              <input class="input" type="date" id="targetDate-${esc(c.id)}" value="${esc(c.targetDate || '')}" style="padding:6px 8px; font-size:12.5px;" />
            </div>
            <div class="field" style="grid-column:1/-1;">
              <label for="notes-${esc(c.id)}">Technician Progress Notes</label>
              <input class="input" type="text" id="notes-${esc(c.id)}" value="${esc(c.notes || '')}" placeholder="e.g. Base gravel compacted, asphalt laying next..." style="padding:6px 10px; font-size:12.5px;" />
            </div>
          </div>

          <div class="flex flex-wrap gap-2">
            <button class="btn btn-primary btn-sm" type="button" data-save-task="${esc(c.id)}">Save Progress</button>
            ${c.status !== 'Completed' ? `<button class="btn btn-success btn-sm" type="button" data-complete-task="${esc(c.id)}">Mark Completed</button>` : `<span class="badge badge-completed" style="padding:6px 10px;">Completed ${formatDate(c.completionDate)}</span>`}
            <button class="btn btn-secondary btn-sm" type="button" style="margin-left:auto;" data-track-jump="${esc(c.id)}">Timeline</button>
          </div>
        </div>
      `;
    }).join('');

    tasks.forEach((c) => {
      const slider = $(`prog-${c.id}`);
      const label = $(`progLabel-${c.id}`);
      slider.addEventListener('input', () => {
        label.textContent = `${slider.value}%`;
      });
    });

    grid.querySelectorAll('[data-save-task]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.saveTask;
        const progress = parseInt($(`prog-${id}`).value, 10);
        const completionDate = $(`compDate-${id}`).value;
        const targetDate = $(`targetDate-${id}`).value;
        const notes = $(`notes-${id}`).value.trim();

        let status = 'Repair in Progress';
        if (progress >= 100 || completionDate) {
          status = 'Completed';
        } else if (progress <= 25) {
          status = 'Assigned to Maintenance Team';
        }

        await updateComplaint(
          id,
          {
            progress: status === 'Completed' ? 100 : progress,
            status,
            targetDate,
            completionDate: status === 'Completed' ? (completionDate || todayISO()) : completionDate,
            notes
          },
          notes || `Maintenance progress updated to ${progress}%.`
        );
        toast(`Saved repair progress for ${id}.`, 'success');
      });
    });

    grid.querySelectorAll('[data-complete-task]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.completeTask;
        const compDate = $(`compDate-${id}`).value || todayISO();
        const notes = $(`notes-${id}`).value.trim() || 'Repair work completed and inspected on site.';
        await updateComplaint(
          id,
          { progress: 100, status: 'Completed', completionDate: compDate, notes },
          `Repair marked Completed (${formatDate(compDate)}). ${notes}`
        );
        toast(`${id} marked Completed! Map pin turned green.`, 'success');
      });
    });
  }

  // =====================================================================
  // 7. Contact & Feedback Form
  // =====================================================================
  function renderStarPicker() {
    const wrap = $('fbStars');
    if (!wrap) return;
    wrap.innerHTML = [1, 2, 3, 4, 5].map((n) => `
      <button type="button" class="star-btn ${n <= state.feedbackRating ? 'active' : ''}" data-star="${n}" aria-label="${n} stars">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
      </button>
    `).join('');
    wrap.querySelectorAll('.star-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.feedbackRating = parseInt(btn.dataset.star, 10);
        renderStarPicker();
      });
    });
  }

  function renderFeedbackList() {
    $('feedbackCountBadge').textContent = state.feedback.length;
    const container = $('feedbackListContainer');
    if (!state.feedback.length) {
      container.innerHTML = `<div class="text-sm text-muted">No citizen feedback submitted yet.</div>`;
      return;
    }
    container.innerHTML = state.feedback.slice(0, 6).map((f) => `
      <div style="padding:12px; border:1px solid var(--border); border-radius:10px; background:var(--grey-50);">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <strong style="color:var(--blue-900); font-size:13px;">${esc(f.name)}</strong>
            <span class="badge badge-type" style="margin-left:6px; font-size:10.5px;">${esc(f.category)}</span>
          </div>
          <span style="color:#f59e0b; font-size:12px;" aria-label="${f.rating} out of 5 stars">${'&#9733;'.repeat(f.rating)}${'&#9734;'.repeat(5 - f.rating)}</span>
        </div>
        <p class="text-sm text-muted" style="margin:6px 0 4px;">${esc(f.message)}</p>
        <div class="text-xs text-muted">${formatDate(f.createdAt)}</div>
      </div>
    `).join('');
  }

  function setupContactForm() {
    renderStarPicker();
    $('feedbackForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      let valid = true;
      const name = $('fbName').value.trim();
      const email = $('fbEmail').value.trim();
      const category = $('fbCategory').value;
      const message = $('fbMessage').value.trim();

      const setErr = (inp, err, ok) => {
        $(inp).classList.toggle('invalid', !ok);
        $(err).classList.toggle('visible', !ok);
        if (!ok) valid = false;
      };
      setErr('fbName', 'err-fbName', name.length >= 2);
      setErr('fbEmail', 'err-fbEmail', /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
      setErr('fbMessage', 'err-fbMessage', message.length >= 10);

      if (!valid) return;

      const entry = {
        id: 'FB-' + (100 + state.feedback.length + 1),
        name,
        email,
        category,
        rating: state.feedbackRating,
        message,
        createdAt: todayISO()
      };

      if (DB.mode === 'api') {
        try {
          await fetch('/api/feedback', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(entry)
          });
        } catch (err) {}
      }

      state.feedback.unshift(entry);
      await persistSnapshot();
      $('feedbackForm').reset();
      state.feedbackRating = 5;
      renderStarPicker();
      autofillFromUser();
      renderFeedbackList();
      toast('Thank you! Your feedback has been submitted.', 'success');
    });
  }

  // =====================================================================
  // Auth Modal (Login & Registration)
  // =====================================================================
  function setupAuthModal() {
    document.querySelectorAll('[data-auth-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        const mode = tab.dataset.authTab;
        document.querySelectorAll('[data-auth-tab]').forEach((t) => t.classList.toggle('active', t === tab));
        $('loginForm').style.display = mode === 'login' ? 'block' : 'none';
        $('registerForm').style.display = mode === 'register' ? 'block' : 'none';
        $('loginError').classList.remove('visible');
        $('registerError').classList.remove('visible');
      });
    });

    $('demoCitizenBtn').addEventListener('click', () => {
      $('loginIdentifier').value = 'citizen@smartroadcare.in';
      $('loginPassword').value = 'password123';
      toast('Filled Demo Citizen credentials — click Sign In.', 'info');
    });

    $('demoAdminBtn').addEventListener('click', () => {
      $('loginIdentifier').value = 'admin@smartroadcare.gov.in';
      $('loginPassword').value = 'admin123';
      toast('Filled Demo Admin credentials — click Sign In.', 'info');
    });

    $('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = $('loginIdentifier').value.trim().toLowerCase();
      const pw = $('loginPassword').value;
      const err = $('loginError');
      err.classList.remove('visible');

      if (!id || !pw) {
        err.textContent = 'Please enter your email/mobile and password.';
        err.classList.add('visible');
        return;
      }

      if (DB.mode === 'api') {
        try {
          const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ identifier: id, password: pw })
          });
          if (res.ok) {
            const data = await res.json();
            saveSession(data.user);
            closeModal('authModal');
            toast(`Welcome back, ${data.user.name}!`, 'success');
            if (data.user.role === 'admin') switchView('admin');
            return;
          }
          const data = await res.json();
          err.textContent = data.error || 'Invalid credentials.';
          err.classList.add('visible');
          return;
        } catch (ex) {}
      }

      const found = state.users.find((u) => (u.email.toLowerCase() === id || u.mobile === id) && u.password === pw);
      if (!found) {
        err.textContent = 'Invalid email/mobile or password. Try a Demo Account button below.';
        err.classList.add('visible');
        return;
      }
      saveSession({ id: found.id, name: found.name, email: found.email, mobile: found.mobile, role: found.role });
      closeModal('authModal');
      toast(`Welcome back, ${found.name}!`, 'success');
      if (found.role === 'admin') switchView('admin');
    });

    $('registerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = $('regName').value.trim();
      const email = $('regEmail').value.trim().toLowerCase();
      const mobile = $('regMobile').value.trim();
      const password = $('regPassword').value;
      const role = $('regRole').value;
      const err = $('registerError');
      err.classList.remove('visible');

      if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\d{10}$/.test(mobile) || password.length < 6) {
        err.textContent = 'Fill all fields: valid email, 10-digit mobile, and password (6+ chars).';
        err.classList.add('visible');
        return;
      }

      if (DB.mode === 'api') {
        try {
          const res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, mobile, password, role })
          });
          const data = await res.json();
          if (!res.ok) {
            err.textContent = data.error || 'Registration failed.';
            err.classList.add('visible');
            return;
          }
          saveSession(data.user);
          closeModal('authModal');
          toast(`Account created! Welcome, ${data.user.name}.`, 'success');
          return;
        } catch (ex) {}
      }

      if (state.users.some((u) => u.email.toLowerCase() === email || u.mobile === mobile)) {
        err.textContent = 'An account with this email or mobile number already exists.';
        err.classList.add('visible');
        return;
      }

      const newUser = { id: 'usr-' + Date.now(), name, email, mobile, password, role };
      state.users.push(newUser);
      await persistSnapshot();
      saveSession({ id: newUser.id, name, email, mobile, role });
      closeModal('authModal');
      toast(`Account created! Welcome, ${name}.`, 'success');
    });
  }

  // =====================================================================
  // Global Delegated Events
  // =====================================================================
  function setupGlobalEvents() {
    $('brandHomeBtn').addEventListener('click', () => switchView('home'));

    $('mobileMenuBtn').addEventListener('click', () => {
      const open = $('mobileDrawer').classList.toggle('open');
      $('mobileMenuBtn').setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    document.querySelectorAll('.nav-btn[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    $('heroTrackForm').addEventListener('submit', (e) => {
      e.preventDefault();
      state.lastTrackedId = ($('heroTrackInput').value || 'SRC-2026-1001').trim().toUpperCase();
      switchView('track');
    });

    $('trackSearchForm').addEventListener('submit', (e) => {
      e.preventDefault();
      state.lastTrackedId = $('trackIdInput').value.trim().toUpperCase();
      renderTrackView(state.lastTrackedId);
    });

    $('adminSearchInput').addEventListener('input', renderAdminTable);
    $('adminStatusFilter').addEventListener('change', renderAdminTable);
    $('adminTypeFilter').addEventListener('change', renderAdminTable);
    $('exportCsvBtn').addEventListener('click', exportCsv);

    $('maintTeamFilter').addEventListener('change', renderMaintenanceView);
    $('maintStatusFilter').addEventListener('change', renderMaintenanceView);

    $('footerAuthBtn').addEventListener('click', () => openModal('authModal'));
    $('resetDemoBtn').addEventListener('click', async () => {
      if (DB.mode === 'api') {
        toast('Running on SQLite server. Delete smart_road_care.db and restart server.py to reseed.', 'info');
        return;
      }
      state.complaints = makeSeedComplaints();
      state.teams = makeSeedTeams();
      state.feedback = makeSeedFeedback();
      await persistSnapshot();
      renderAllViews();
      toast('Demo sample data restored.', 'success');
    });

    $('confirmDeleteBtn').addEventListener('click', async () => {
      if (state.pendingDeleteId) {
        const id = state.pendingDeleteId;
        state.pendingDeleteId = null;
        closeModal('deleteModal');
        await deleteComplaint(id);
      }
    });

    // Global delegated click actions
    document.addEventListener('click', (e) => {
      const goto = e.target.closest('[data-goto]');
      if (goto) {
        switchView(goto.dataset.goto);
        return;
      }
      const trackJump = e.target.closest('[data-track-jump]');
      if (trackJump) {
        state.lastTrackedId = trackJump.dataset.trackJump;
        switchView('track');
        return;
      }
      const quickTrack = e.target.closest('[data-track-id]');
      if (quickTrack) {
        state.lastTrackedId = quickTrack.dataset.trackId;
        if (state.view === 'track') renderTrackView(state.lastTrackedId);
        else switchView('track');
        return;
      }
      const mapJump = e.target.closest('[data-map-jump]');
      if (mapJump) {
        state.selectedMapId = mapJump.dataset.mapJump;
        state.mapStatusFilter = 'all';
        switchView('map');
        return;
      }
      const lb = e.target.closest('[data-lightbox]');
      if (lb) {
        const c = state.complaints.find((x) => x.id === lb.dataset.lightbox);
        if (c) {
          $('photoModalImg').src = c.photo;
          $('photoModalTitle').textContent = `${c.id} – ${c.type}`;
          $('photoModalCaption').textContent = `${c.location}, ${c.area}, ${c.city} — Status: ${c.status}`;
          openModal('photoModal');
        }
        return;
      }
      const closeBtn = e.target.closest('[data-close-modal]');
      if (closeBtn) {
        closeModal(closeBtn.dataset.closeModal);
        return;
      }
      if (e.target.classList.contains('modal-backdrop')) {
        e.target.classList.remove('open');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop.open').forEach((m) => m.classList.remove('open'));
      }
    });
  }

  // =====================================================================
  // Bootstrap
  // =====================================================================
  async function init() {
    loadSession();
    renderAuthHeader();
    setupGlobalEvents();
    setupReportForm();
    setupMapInteractions();
    setupContactForm();
    setupAuthModal();

    const loaded = await DB.loadAll();
    state.complaints = loaded.complaints;
    state.teams = loaded.teams;
    state.feedback = loaded.feedback;
    state.users = loaded.users || makeSeedUsers();

    updateStorageBadge();
    autofillFromUser();
    renderHome();
    renderTrackQuickChips();
    renderMiniPicker();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
