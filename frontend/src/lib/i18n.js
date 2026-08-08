import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

// Supported admin panel languages. Adding a new language = add a code here and
// fill in the DICT below (missing keys will fall back to English).
export const LANGUAGES = [
  { code: "en", name: "English",  native_name: "English" },
  { code: "hi", name: "Hindi",    native_name: "हिन्दी" },
  { code: "bn", name: "Bengali",  native_name: "বাংলা" },
  { code: "ta", name: "Tamil",    native_name: "தமிழ்" },
];

// Translation dictionary. Keyed by string identifier. English is the source of truth.
const DICT = {
  // Sidebar
  "nav.dashboard":     { en: "Dashboard",            hi: "डैशबोर्ड",         bn: "ড্যাশবোর্ড",         ta: "டாஷ்போர்டு" },
  "nav.users":         { en: "Users",                hi: "यूज़र्स",          bn: "ব্যবহারকারী",       ta: "பயனர்கள்" },
  "nav.gurujis":       { en: "Gurujis",              hi: "गुरुजी",            bn: "গুরুজি",             ta: "குருஜி" },
  "nav.schedule":      { en: "Schedule",             hi: "शेड्यूल",           bn: "সময়সূচি",           ta: "அட்டவணை" },
  "nav.shop":          { en: "Shop",                 hi: "शॉप",              bn: "শপ",               ta: "கடை" },
  "nav.consultations": { en: "Consultation Reports", hi: "परामर्श रिपोर्ट",  bn: "পরামর্শ রিপোর্ট",   ta: "ஆலோசனை அறிக்கை" },
  "nav.payments":      { en: "Payments & Payouts",   hi: "पेमेंट व पेआउट",  bn: "পেমেন্ট ও পেআউট",   ta: "கட்டணம் & கொடுப்பனவு" },
  "nav.content":       { en: "Content & Notifications", hi: "कंटेंट व नोटिफ़िकेशन", bn: "কন্টেন্ট ও নোটিফিকেশন", ta: "உள்ளடக்கம் & அறிவிப்பு" },
  "nav.support":       { en: "Support & Help",       hi: "सपोर्ट व सहायता",  bn: "সাপোর্ট ও সাহায্য",  ta: "ஆதரவு & உதவி" },
  "nav.settings":      { en: "Settings",             hi: "सेटिंग्स",          bn: "সেটিংস",            ta: "அமைப்புகள்" },
  // Header
  "header.admin":      { en: "Admin",                hi: "एडमिन",            bn: "অ্যাডমিন",         ta: "நிர்வாகி" },
  "header.search_placeholder": { en: "Search users, gurujis, orders…", hi: "यूज़र, गुरुजी, ऑर्डर खोजें…", bn: "ব্যবহারকারী, গুরুজি, অর্ডার খুঁজুন…", ta: "பயனர், குரு, ஆர்டர் தேடு…" },
  // Sidebar section header
  "nav.manage":        { en: "Manage",               hi: "प्रबंधन",          bn: "পরিচালনা",         ta: "நிர்வாகம்" },
  // Support
  "support.title":              { en: "Support & Help",      hi: "सपोर्ट व सहायता",  bn: "সাপোর্ট ও সাহায্য",  ta: "ஆதரவு & உதவி" },
  "support.subtitle":           { en: "Complaints and queries raised by users and gurujis. Reply in-chat and close resolved tickets.", hi: "यूज़र और गुरुजी द्वारा उठाए गए मुद्दे। चैट में जवाब दें और हल हो चुके टिकट बंद करें।", bn: "ব্যবহারকারী ও গুরুজিদের অভিযোগ ও প্রশ্ন। চ্যাটে উত্তর দিন এবং সমাধান হওয়া টিকিট বন্ধ করুন।", ta: "பயனர்கள் மற்றும் குருஜிகள் எழுப்பிய குறைகள். அரட்டையில் பதிலளிக்கவும், தீர்ந்த டிக்கெட்டுகளை மூடவும்." },
  "support.tab_user":           { en: "User Support",        hi: "यूज़र सपोर्ट",       bn: "ব্যবহারকারী সাপোর্ট", ta: "பயனர் ஆதரவு" },
  "support.tab_guruji":         { en: "Guruji Support",      hi: "गुरुजी सपोर्ट",     bn: "গুরুজি সাপোর্ট",     ta: "குரு ஆதரவு" },
  // Settings
  "settings.title":     { en: "Settings",            hi: "सेटिंग्स",          bn: "সেটিংস",            ta: "அமைப்புகள்" },
  "settings.subtitle":  { en: "Manage admin panel language and utility calculators.", hi: "एडमिन पैनल की भाषा और उपयोगिता कैलकुलेटर प्रबंधित करें।", bn: "অ্যাডমিন প্যানেলের ভাষা ও ইউটিলিটি ক্যালকুলেটর পরিচালনা করুন।", ta: "நிர்வாக பேனல் மொழி மற்றும் பயன்பாட்டு கால்குலேட்டர்களை நிர்வகிக்கவும்." },
  "settings.language":  { en: "Language",            hi: "भाषा",             bn: "ভাষা",              ta: "மொழி" },
  "settings.language.help": { en: "The entire admin panel switches to the selected language.", hi: "पूरा एडमिन पैनल चुनी गई भाषा में बदल जाता है।", bn: "সম্পূর্ণ অ্যাডমিন প্যানেল নির্বাচিত ভাষায় পরিবর্তিত হয়।", ta: "முழு நிர்வாக பேனலும் தேர்ந்தெடுக்கப்பட்ட மொழிக்கு மாறும்." },
  "settings.calculator": { en: "Earnings Calculator", hi: "आय कैलकुलेटर",     bn: "উপার্জন ক্যালকুলেটর", ta: "வருவாய் கால்குலேட்டர்" },
  "settings.calculator.help": { en: "Compute net platform earnings after GST, commission and other charges.", hi: "GST, कमीशन और अन्य चार्जेस के बाद प्लेटफ़ॉर्म की शुद्ध आय की गणना करें।", bn: "GST, কমিশন এবং অন্যান্য চার্জের পরে প্ল্যাটফর্মের নেট উপার্জন গণনা করুন।", ta: "GST, கமிஷன் மற்றும் பிற கட்டணங்களுக்குப் பிறகு நிகர வருவாயை கணக்கிடவும்." },
  // Shop
  "shop.title":         { en: "Shop",                hi: "शॉप",              bn: "শপ",               ta: "கடை" },
  "shop.subtitle":      { en: "Manage products, categories, orders and coupons across the User & Guruji apps.", hi: "यूज़र और गुरुजी ऐप्स के लिए प्रोडक्ट, कैटेगरी, ऑर्डर व कूपन प्रबंधित करें।", bn: "ব্যবহারকারী ও গুরুজি অ্যাপ জুড়ে পণ্য, বিভাগ, অর্ডার ও কুপন পরিচালনা করুন।", ta: "பயனர் மற்றும் குரு பயன்பாடுகள் முழுவதும் தயாரிப்புகள், வகைகள், ஆர்டர்கள் மற்றும் கூப்பன்களை நிர்வகிக்கவும்." },
  "shop.tab_products":  { en: "Products",            hi: "प्रोडक्ट्स",        bn: "পণ্য",              ta: "தயாரிப்புகள்" },
  "shop.tab_orders":    { en: "Orders",              hi: "ऑर्डर्स",           bn: "অর্ডার",            ta: "ஆர்டர்கள்" },
  "shop.tab_coupons":   { en: "Coupon Codes",        hi: "कूपन कोड",         bn: "কুপন কোড",         ta: "கூப்பன் குறியீடுகள்" },
  "shop.tab_categories":{ en: "Categories",          hi: "कैटेगरी",           bn: "বিভাগ",             ta: "வகைகள்" },
};

// ---------- Context ----------
const LangContext = createContext(null);
const LS_KEY = "admin_lang";

export const LanguageProvider = ({ children }) => {
  const [lang, setLangState] = useState(() => {
    if (typeof window === "undefined") return "en";
    return window.localStorage.getItem(LS_KEY) || "en";
  });

  useEffect(() => {
    if (typeof window !== "undefined") window.localStorage.setItem(LS_KEY, lang);
  }, [lang]);

  const setLang = useCallback((code) => setLangState(code), []);

  const t = useCallback((key, fallback) => {
    const row = DICT[key];
    if (!row) return fallback ?? key;
    return row[lang] ?? row.en ?? fallback ?? key;
  }, [lang]);

  const value = useMemo(() => ({ lang, setLang, t, languages: LANGUAGES }), [lang, setLang, t]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
};

export const useI18n = () => {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error("useI18n must be used inside <LanguageProvider>");
  return ctx;
};
