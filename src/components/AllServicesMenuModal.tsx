import { useEffect, useMemo, useState } from 'react';
import {
  Apple,
  ArrowRight,
  Car,
  Carrot,
  ChefHat,
  Cookie,
  Drumstick,
  Gift,
  GlassWater,
  IceCreamCone,
  Info,
  LayoutGrid,
  Pill,
  Pizza,
  Search,
  ShieldCheck,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Sprout,
  Store,
  UtensilsCrossed,
  Wheat,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Language, ServiceItem } from '../types';
import { ServiceIcon } from './ServiceIcon';

export interface InstantDeliveryMenuItem {
  id: string;
  en: string;
  te: string;
  icon: LucideIcon;
  toneClass: string;
}

export const MENU_DELIVERY_ITEMS: InstantDeliveryMenuItem[] = [
  {
    id: 'vegetables',
    en: 'Fresh Vegetables',
    te: 'కూరగాయలు',
    icon: Carrot,
    toneClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  },
  {
    id: 'fruits',
    en: 'Fruits',
    te: 'ఫ్రూట్స్',
    icon: Apple,
    toneClass: 'bg-rose-50 text-rose-600 border-rose-200/80',
  },
  {
    id: 'supermarket',
    en: 'Supermarket Items',
    te: 'సూపర్ మార్కెట్ ఐటమ్స్',
    icon: ShoppingBasket,
    toneClass: 'bg-blue-50 text-blue-700 border-blue-200/80',
  },
  {
    id: 'medicines',
    en: 'Medicines',
    te: 'మెడిసిన్స్',
    icon: Pill,
    toneClass: 'bg-teal-50 text-teal-700 border-teal-200/80',
  },
  {
    id: 'coconut',
    en: 'Chilled Coconut Water',
    te: 'చల్లని కొబ్బరినీళ్లు',
    icon: GlassWater,
    toneClass: 'bg-cyan-50 text-cyan-700 border-cyan-200/80',
  },
  {
    id: 'tiffins',
    en: 'Tiffins & Lunch',
    te: 'టిఫిన్స్ & లంచ్',
    icon: UtensilsCrossed,
    toneClass: 'bg-orange-50 text-orange-700 border-orange-200/80',
  },
  {
    id: 'snacks',
    en: 'Snacks',
    te: 'స్నాక్స్',
    icon: Cookie,
    toneClass: 'bg-amber-50 text-amber-700 border-amber-200/80',
  },
  {
    id: 'jowar',
    en: 'Jowar Rotis',
    te: 'జొన్న రొట్టెలు',
    icon: Wheat,
    toneClass: 'bg-yellow-50 text-amber-800 border-amber-200/80',
  },
  {
    id: 'icecreams',
    en: 'Ice Creams',
    te: 'ఐస్ క్రీమ్స్',
    icon: IceCreamCone,
    toneClass: 'bg-pink-50 text-pink-600 border-pink-200/80',
  },
  {
    id: 'millet',
    en: 'Millet Tiffins',
    te: 'చిరుధాన్యాల టిఫిన్స్',
    icon: Sprout,
    toneClass: 'bg-lime-50 text-lime-700 border-lime-200/80',
  },
  {
    id: 'pindivantalu',
    en: 'Telangana Pindi Vantalu',
    te: 'తెలంగాణ పిండి వంటలు',
    icon: ChefHat,
    toneClass: 'bg-orange-50 text-amber-700 border-orange-200/80',
  },
  {
    id: 'burgerpizza',
    en: 'Burger & Pizza',
    te: 'బర్గర్ & పిజ్జా',
    icon: Pizza,
    toneClass: 'bg-red-50 text-red-600 border-red-200/80',
  },
  {
    id: 'dryfruits',
    en: 'Dry Fruits',
    te: 'డ్రై ఫ్రూట్స్',
    icon: Sparkles,
    toneClass: 'bg-amber-50 text-amber-700 border-amber-200/80',
  },
  {
    id: 'meatfish',
    en: 'Mutton, Chicken & Fish',
    te: 'మటన్, చికెన్ & ఫిష్',
    icon: Drumstick,
    toneClass: 'bg-rose-50 text-rose-700 border-rose-200/80',
  },
  {
    id: 'clothes',
    en: 'Clothes & Garments',
    te: 'బట్టలు',
    icon: Shirt,
    toneClass: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
  },
  {
    id: 'phoneacc',
    en: 'Cell Phone Accessories',
    te: 'సెల్ ఫోన్ యాక్సెసరీస్',
    icon: Smartphone,
    toneClass: 'bg-sky-50 text-sky-700 border-sky-200/80',
  },
  {
    id: 'autoitems',
    en: 'Automobile Items',
    te: 'ఆటోమొబైల్ ఐటమ్స్',
    icon: Car,
    toneClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  {
    id: 'gifts',
    en: 'Gift Items',
    te: 'గిఫ్ట్ ఐటమ్స్',
    icon: Gift,
    toneClass: 'bg-violet-50 text-violet-700 border-violet-200/80',
  },
];

export const MENU_TECHNICIAN_SERVICES: ServiceItem[] = [
  {
    id: 'physio',
    en: 'Physiotherapy Doctor',
    te: 'ఫిజియోథెరపీ డాక్టర్',
    descTe: 'ఇంటి వద్దకే వచ్చి ఫిజియోథెరపీ చికిత్స',
    descEn: 'Doorstep physiotherapy treatment & pain care',
    etaTe: 'అదే రోజు విజిట్',
    etaEn: 'Same-day home visit',
    type: 'service',
  },
  {
    id: 'packers',
    en: 'Packers & Movers',
    te: 'ప్యాకింగ్ & మూవర్స్',
    descTe: 'సురక్షితమైన హౌస్ & ఆఫీస్ షిఫ్టింగ్ సేవలు',
    descEn: 'Safe home & office packing and shifting',
    etaTe: '60 నిమిషాల్లో సర్వే',
    etaEn: 'Visit in 60 mins',
    type: 'service',
  },
  {
    id: 'beauty',
    en: 'Beautician',
    te: 'బ్యూటిషన్',
    descTe: 'ఇంటి వద్దే బ్యూటీ & మేకప్ సేవలు',
    descEn: 'Doorstep beauty, facial & grooming care',
    etaTe: '60 నిమిషాల్లో విజిట్',
    etaEn: 'Visit in 60 mins',
    type: 'service',
  },
  {
    id: 'elec',
    en: 'Electrician',
    te: 'ఎలక్ట్రిషన్',
    descTe: 'వైరింగ్, ఫ్యాన్, స్విచ్ బోర్డ్ & ఎంసీబీ రిపేర్',
    descEn: 'Wiring, fan, switchboard & MCB repairs',
    etaTe: '45–60 నిమిషాల్లో విజిట్',
    etaEn: 'Visit in 45–60 mins',
    type: 'service',
  },
  {
    id: 'plumb',
    en: 'Plumber',
    te: 'ప్లంబర్',
    descTe: 'ట్యాప్ లీకేజ్, పైప్ ఫిట్టింగ్ & బాత్రూమ్ పనులు',
    descEn: 'Tap leaks, pipe fitting & bathroom repairs',
    etaTe: '45–60 నిమిషాల్లో విజిట్',
    etaEn: 'Visit in 45–60 mins',
    type: 'service',
  },
  {
    id: 'sofa',
    en: 'Sofa Repair',
    te: 'సోఫా రిపేర్',
    descTe: 'సోఫా కుషన్, ఫోమ్ & అప్‌హోల్స్టరీ రిపేర్',
    descEn: 'Sofa cushion, spring & upholstery repair',
    etaTe: 'అదే రోజు విజిట్',
    etaEn: 'Same-day visit',
    type: 'service',
  },
  {
    id: 'earthmoving',
    en: 'Earth Movers / JCB',
    te: 'ఎర్త్ మూవర్',
    descTe: 'జెసిబి & ఎర్త్ మూవింగ్ మెషినరీ సేవలు',
    descEn: 'JCB & heavy earth-moving machinery support',
    etaTe: 'అదే రోజు సైట్ విజిట్',
    etaEn: 'Same-day dispatch',
    type: 'service',
  },
  {
    id: 'hairsalon',
    en: 'Hair Salon Boy',
    te: 'హెయిర్ సెలూన్',
    descTe: 'ఇంటి వద్దే హెయిర్ కట్ & గ్రూమింగ్ సేవ',
    descEn: 'Doorstep haircut & men grooming specialist',
    etaTe: '45–60 నిమిషాల్లో విజిట్',
    etaEn: 'Visit in 45–60 mins',
    type: 'service',
  },
  {
    id: 'dryclean',
    en: 'Dry Cleaning Pickup/Boy',
    te: 'డ్రై క్లీనింగ్',
    descTe: 'బట్టల డ్రై క్లీనింగ్ పికప్ & డెలివరీ',
    descEn: 'Garment dry cleaning pickup & drop',
    etaTe: '30 నిమిషాల్లో పికప్',
    etaEn: 'Pickup in 30 mins',
    type: 'service',
  },
  {
    id: 'tuition',
    en: 'Home Tuition Teacher',
    te: 'ట్యూషన్ టీచర్',
    descTe: 'విద్యార్థుల కోసం హోమ్ ట్యూషన్ సేవలు',
    descEn: 'One-on-one home tuition for school students',
    etaTe: 'అదే రోజు డెమో విజిట్',
    etaEn: 'Same-day demo visit',
    type: 'service',
  },
  {
    id: 'carwash',
    en: 'Car Washing Technician',
    te: 'కార్ వాషింగ్ టెక్నీషియన్',
    descTe: 'ఇంటి వద్దే ఫోమ్ వాష్ & ఇంటీరియర్ క్లీనింగ్',
    descEn: 'Doorstep car foam wash & interior cleaning',
    etaTe: '45–60 నిమిషాల్లో విజిట్',
    etaEn: 'Visit in 45–60 mins',
    type: 'service',
  },
  {
    id: 'carmech',
    en: 'Car Mechanic',
    te: 'కార్ మెకానిక్',
    descTe: 'ఎమర్జెన్సీ కార్ రిపేర్ & ఆన్-సైట్ చెక్',
    descEn: 'Emergency breakdown & on-site car repair',
    etaTe: '30–45 నిమిషాల్లో విజిట్',
    etaEn: 'Visit in 30–45 mins',
    type: 'service',
  },
  {
    id: 'bikemech',
    en: 'Bike Mechanic',
    te: 'బైక్ మెకానిక్',
    descTe: 'టూ-వీలర్ పంక్చర్, సర్వీస్ & బ్రేక్‌డౌన్ రిపేర్',
    descEn: 'Two-wheeler puncture, servicing & breakdown fix',
    etaTe: '30 నిమిషాల్లో విజిట్',
    etaEn: 'Visit in 30 mins',
    type: 'service',
  },
  {
    id: 'ac',
    en: 'AC Repair Technician',
    te: 'ఏసీ రిపేర్ టెక్నీషియన్',
    descTe: 'ఏసీ జెట్ సర్వీస్, గ్యాస్ చెక్ & ఇన్‌స్టాలేషన్',
    descEn: 'AC jet service, gas refill & installation',
    etaTe: 'అదే రోజు విజిట్',
    etaEn: 'Same-day technician visit',
    type: 'service',
  },
  {
    id: 'fridgepurifier',
    en: 'Fridge & Water Purifier Technician',
    te: 'ఫ్రిడ్జ్ & వాటర్ ప్యూరిఫైయర్ టెక్నీషియన్',
    descTe: 'రిఫ్రిజిరేటర్ కూలింగ్ & ఆర్వో వాటర్ ప్యూరిఫైయర్ సర్వీస్',
    descEn: 'Fridge cooling & RO water purifier repair',
    etaTe: 'అదే రోజు విజిట్',
    etaEn: 'Same-day technician visit',
    type: 'service',
  },
  {
    id: 'welding',
    en: 'Welding Man',
    te: 'వెల్డింగ్ మ్యాన్',
    descTe: 'ఇంటి వద్దే గేట్, గ్రిల్ & ఫ్యాబ్రికేషన్ వెల్డింగ్',
    descEn: 'On-site gate, grill & fabrication welding',
    etaTe: '60 నిమిషాల్లో విజిట్',
    etaEn: 'Visit in 60 mins',
    type: 'service',
  },
  {
    id: 'autoads',
    en: 'Auto Ads Branding',
    te: 'ఆటో యాడ్స్ బ్రాండింగ్',
    descTe: 'హైదరాబాద్ ఆటో రిక్షాలపై వ్యాపార ప్రకటనల బ్రాండింగ్',
    descEn: 'Local business promotion & auto-rickshaw branding',
    etaTe: 'అదే రోజు కన్సల్టేషన్',
    etaEn: 'Same-day setup visit',
    type: 'service',
  },
  {
    id: 'cctv',
    en: 'CCTV Camera Technician',
    te: 'సీసీ కెమెరా టెక్నీషియన్',
    descTe: 'సీసీ కెమెరాల ఇన్‌స్టాలేషన్ & డీవీఆర్ రిపేర్',
    descEn: 'CCTV installation, wiring & DVR support',
    etaTe: 'అదే రోజు విజిట్',
    etaEn: 'Same-day technician visit',
    type: 'service',
  },
];

type MenuTab = 'all' | 'delivery' | 'technicians';

interface AllServicesMenuModalProps {
  isOpen: boolean;
  lang: Language;
  onClose: () => void;
  onSelectDeliveryItem: (item: InstantDeliveryMenuItem) => void;
  onSelectTechnicianService: (service: ServiceItem) => void;
  onOpenAppInfoRates: () => void;
}

export function AllServicesMenuModal({
  isOpen,
  lang,
  onClose,
  onSelectDeliveryItem,
  onSelectTechnicianService,
  onOpenAppInfoRates,
}: AllServicesMenuModalProps) {
  const [activeTab, setActiveTab] = useState<MenuTab>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredDeliveryItems = useMemo(() => {
    if (!normalizedQuery) return MENU_DELIVERY_ITEMS;
    return MENU_DELIVERY_ITEMS.filter(
      (item) =>
        item.en.toLowerCase().includes(normalizedQuery) ||
        item.te.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  const filteredTechnicianServices = useMemo(() => {
    if (!normalizedQuery) return MENU_TECHNICIAN_SERVICES;
    return MENU_TECHNICIAN_SERVICES.filter(
      (svc) =>
        svc.en.toLowerCase().includes(normalizedQuery) ||
        svc.te.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  if (!isOpen) return null;

  const showDeliverySection = activeTab === 'all' || activeTab === 'delivery';
  const showTechnicianSection = activeTab === 'all' || activeTab === 'technicians';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        lang === 'te'
          ? 'మెనూ & అన్ని సేవలు'
          : 'Menu & All Services'
      }
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-4xl bg-[#F8FAFC] rounded-t-3xl sm:rounded-3xl shadow-[0_30px_80px_-15px_rgba(15,23,42,0.55)] border border-slate-200/80 max-h-[92vh] sm:max-h-[88vh] flex flex-col overflow-hidden animate-[slideUpModal_0.22s_cubic-bezier(0.16,1,0.3,1)]"
      >
        {/* Top Midnight Navy Header */}
        <div className="bg-gradient-to-br from-[#0B1120] via-[#0F172A] to-[#172554] text-white px-4 sm:px-6 pt-3 pb-4 sm:py-5 shrink-0">
          <div
            aria-hidden="true"
            className="sm:hidden w-11 h-1.5 rounded-full bg-white/25 mx-auto mb-3"
          />

          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#2563EB] to-emerald-500 text-white flex items-center justify-center shrink-0 shadow-[0_8px_20px_-4px_rgba(37,99,235,0.6)]">
                <LayoutGrid className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-xl font-extrabold tracking-tight text-white leading-tight">
                  {lang === 'te'
                    ? 'మెనూ · అన్ని సేవలు & డెలివరీలు'
                    : 'All Services & Instant Shop Delivery'}
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5 truncate">
                  {lang === 'te'
                    ? 'మీకు కావాల్సిన ప్రతీ వస్తువు & టెక్నీషియన్ సేవ ఒకే చోట'
                    : 'Every daily essential & verified technician under one roof in Hyderabad'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close all services menu"
              className="min-w-[44px] min-h-[44px] rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer tap-spring"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Search & Tab Controls */}
          <div className="mt-4 flex flex-col sm:flex-row gap-2.5 sm:items-center justify-between">
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'te'
                    ? 'కూరగాయలు, మెడిసిన్స్, ఎలక్ట్రిషన్, ఏసీ... వెతకండి'
                    : 'Search vegetables, medicines, electrician, AC...'
                }
                className="w-full h-11 pl-10 pr-9 rounded-2xl bg-white/10 border border-white/15 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:bg-white/15 focus:border-sky-400/70 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 sm:flex items-center gap-1.5 bg-white/10 p-1 rounded-2xl border border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all cursor-pointer tap-spring ${
                  activeTab === 'all'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                {lang === 'te' ? 'అన్నీ (36)' : 'All (36)'}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('delivery')}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all cursor-pointer tap-spring ${
                  activeTab === 'delivery'
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                {lang === 'te' ? 'డెలివరీ (18)' : 'Delivery (18)'}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('technicians')}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all cursor-pointer tap-spring ${
                  activeTab === 'technicians'
                    ? 'bg-[#2563EB] text-white shadow-sm'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                {lang === 'te' ? 'టెక్నీషియన్లు (18)' : 'Technicians (18)'}
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-7">
          {/* Section 1: Instant Delivery Items */}
          {showDeliverySection && (
            <section aria-labelledby="menu-section-delivery" className="space-y-4">
              {/* Prominent Tagline Banner */}
              <div className="rounded-2xl bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-700 text-white p-4 sm:p-5 shadow-[0_14px_30px_-12px_rgba(5,150,105,0.55)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                    <Store className="w-5 h-5 text-white" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3
                      id="menu-section-delivery"
                      className="text-sm sm:text-base font-extrabold tracking-tight text-white"
                    >
                      {lang === 'te'
                        ? 'మీకు నచ్చిన షాపు నుండి డెలివరీ ఇవ్వబడును'
                        : 'Delivered from any shop of your choice!'}
                    </h3>
                    <p className="text-xs text-emerald-100 mt-0.5 font-medium">
                      {lang === 'te'
                        ? 'Instant Delivery Items · Delivered from any shop of your choice!'
                        : 'Instant Delivery Items · మీకు నచ్చిన షాపు నుండి డెలివరీ ఇవ్వబడును'}
                    </p>
                  </div>
                </div>
                <span className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 border border-white/25 text-xs font-bold text-white whitespace-nowrap shrink-0">
                  ₹30 (≤3 km) · Instant
                </span>
              </div>

              {filteredDeliveryItems.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs sm:text-sm text-slate-500">
                  {lang === 'te'
                    ? 'ఈ పేరుతో డెలివరీ ఐటమ్ కనుగొనబడలేదు.'
                    : 'No instant delivery items matched your search.'}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3.5">
                  {filteredDeliveryItems.map((item) => {
                    const IconComponent = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectDeliveryItem(item)}
                        className="group text-left bg-white hover:bg-emerald-50/50 border border-slate-200/90 hover:border-emerald-300 rounded-2xl p-3 sm:p-4 shadow-[0_4px_14px_-6px_rgba(15,23,42,0.08)] hover:shadow-[0_12px_26px_-10px_rgba(5,150,105,0.25)] transition-all flex flex-col justify-between gap-2.5 cursor-pointer tap-spring min-h-[104px]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div
                            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${item.toneClass}`}
                          >
                            <IconComponent className="w-5 h-5" aria-hidden="true" />
                          </div>
                          <ArrowRight
                            className="w-4 h-4 text-slate-300 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all shrink-0 mt-1"
                            aria-hidden="true"
                          />
                        </div>

                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-emerald-800 leading-snug">
                            {lang === 'te' ? item.te : item.en}
                          </div>
                          <div className="text-[11px] font-medium text-slate-500 mt-0.5 leading-snug">
                            {lang === 'te' ? item.en : item.te}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Section 2: On-Demand Technician & Home Services */}
          {showTechnicianSection && (
            <section aria-labelledby="menu-section-technicians" className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white border border-slate-200/90 rounded-2xl p-4 shadow-[0_4px_14px_-6px_rgba(15,23,42,0.06)]">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] border border-blue-200/80 flex items-center justify-center shrink-0">
                    <Wrench className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3
                      id="menu-section-technicians"
                      className="text-sm sm:text-base font-extrabold text-slate-900"
                    >
                      {lang === 'te'
                        ? 'ఆన్-డిమాండ్ టెక్నీషియన్ & హోమ్ సేవలు'
                        : 'On-Demand Technician & Home Services'}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {lang === 'te'
                        ? 'వెరిఫైడ్ నిపుణులు · కేవలం ₹199 విజిటింగ్ ఛార్జ్'
                        : 'Verified doorstep professionals · ₹199 Visiting Charge'}
                    </p>
                  </div>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-xl self-start sm:self-center shrink-0">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>₹199 Visit</span>
                </div>
              </div>

              {filteredTechnicianServices.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs sm:text-sm text-slate-500">
                  {lang === 'te'
                    ? 'ఈ పేరుతో టెక్నీషియన్ సేవ కనుగొనబడలేదు.'
                    : 'No technician services matched your search.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredTechnicianServices.map((svc) => (
                    <div
                      key={svc.id}
                      onClick={() => onSelectTechnicianService(svc)}
                      className="group bg-white hover:bg-blue-50/40 border border-slate-200/90 hover:border-blue-300 rounded-2xl p-3.5 sm:p-4 shadow-[0_4px_14px_-6px_rgba(15,23,42,0.08)] hover:shadow-[0_12px_26px_-10px_rgba(37,99,235,0.22)] transition-all flex items-center justify-between gap-3 cursor-pointer tap-spring"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-orange-50 text-[#EA580C] border border-orange-200/80 flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
                          <ServiceIcon serviceId={svc.id} className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-[#2563EB] transition-colors leading-snug">
                            {lang === 'te' ? svc.te : svc.en}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                            {lang === 'te' ? svc.en : svc.te}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectTechnicianService(svc);
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold whitespace-nowrap shrink-0 shadow-xs transition-colors cursor-pointer tap-spring"
                      >
                        {lang === 'te' ? 'బుక్' : 'Book'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Bottom Bar: App Info & Rates */}
        <div className="shrink-0 px-4 sm:px-6 py-3 bg-white border-t border-slate-200/90 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 truncate">
              {lang === 'te' ? 'రేట్లు, నిబంధనలు & సేఫ్టీ పాలసీ' : 'Rates, Terms & Safety Policy'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {lang === 'te'
                ? '₹30 కొరియర్ · ₹199 టెక్నీషియన్ విజిట్'
                : '₹30 Courier · ₹199 Technician Registration'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAppInfoRates}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-[#2563EB] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs transition-colors cursor-pointer tap-spring"
          >
            <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>App Info &amp; Rates</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
