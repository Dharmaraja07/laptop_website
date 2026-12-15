import type { ServiceStatusStep, WebsiteSettings } from '@/types/domain';

export const SERVICE_WORKFLOW_STEPS: ServiceStatusStep[] = [
  {
    code: 'request_received',
    label: { en: 'Request Received', ta: 'கோரிக்கை பெறப்பட்டது' },
    colorToken: 'blue',
    step: 1,
  },
  {
    code: 'device_received',
    label: { en: 'Device Received', ta: 'சாதனம் பெறப்பட்டது' },
    colorToken: 'blue',
    step: 2,
  },
  {
    code: 'initial_inspection',
    label: { en: 'Initial Inspection', ta: 'ஆரம்ப ஆய்வு' },
    colorToken: 'cyan',
    step: 3,
  },
  {
    code: 'diagnosis',
    label: { en: 'Diagnosis', ta: 'பழுது கண்டறிதல்' },
    colorToken: 'cyan',
    step: 4,
  },
  {
    code: 'estimate_prepared',
    label: { en: 'Estimate Prepared', ta: 'மதிப்பீடு தயார்' },
    colorToken: 'amber',
    step: 5,
  },
  {
    code: 'waiting_approval',
    label: { en: 'Waiting for Customer Approval', ta: 'வாடிக்கையாளர் ஒப்புதலுக்காக காத்திருக்கிறது' },
    colorToken: 'amber',
    step: 6,
  },
  {
    code: 'approved',
    label: { en: 'Approved', ta: 'ஒப்புதல் அளிக்கப்பட்டது' },
    colorToken: 'blue',
    step: 7,
  },
  {
    code: 'waiting_parts',
    label: { en: 'Waiting for Spare Parts', ta: 'உதிரி பாகங்களுக்காக காத்திருக்கிறது' },
    colorToken: 'amber',
    step: 8,
  },
  {
    code: 'repair_in_progress',
    label: { en: 'Repair In Progress', ta: 'பழுதுபார்ப்பு நடைபெறுகிறது' },
    colorToken: 'blue',
    step: 9,
  },
  {
    code: 'quality_testing',
    label: { en: 'Quality Testing', ta: 'தரச் சோதனை' },
    colorToken: 'cyan',
    step: 10,
  },
  {
    code: 'ready_for_delivery',
    label: { en: 'Ready for Delivery', ta: 'விநியோகத்திற்குத் தயார்' },
    colorToken: 'green',
    step: 11,
  },
  {
    code: 'delivered',
    label: { en: 'Delivered', ta: 'ஒப்படைக்கப்பட்டது' },
    colorToken: 'green',
    step: 12,
  },
  {
    code: 'cancelled',
    label: { en: 'Cancelled', ta: 'ரத்து செய்யப்பட்டது' },
    colorToken: 'red',
    step: 13,
  },
];

export const DEFAULT_WEBSITE_SETTINGS: WebsiteSettings = {
  businessName: 'SMARTTECH',
  tagline: {
    en: 'Universal Computer Sales, Chip-Level Service & IT Lifecycle Solutions',
    ta: 'கணினி விற்பனை, சிப்-நிலை பழுது & முழுமையான IT சேவை மையம்',
  },
  phone: '+91 44 4812 9400',
  whatsapp: '+91 98400 72510',
  email: 'support@smarttech.in',
  address: {
    en: '42 Mount Road, Anna Salai Tech Hub, Chennai, Tamil Nadu 600002',
    ta: '42 மவுண்ட் ரோடு, அண்ணா சாலை டெக் ஹப், சென்னை, தமிழ்நாடு 600002',
  },
  workingHours: {
    en: 'Mon – Sat: 9:30 AM – 8:30 PM | Sun: 10:30 AM – 4:00 PM',
    ta: 'திங்கள் – சனி: காலை 9:30 – இரவு 8:30 | ஞாயிறு: காலை 10:30 – மாலை 4:00',
  },
  gstin: '33AABCS1429B1Z5',
  socialLinks: {
    linkedin: 'https://linkedin.com',
    instagram: 'https://instagram.com',
    youtube: 'https://youtube.com',
    x: 'https://x.com',
  },
  seoTitle: {
    en: 'SMARTTECH — Computer Sales, Repair Lab & Enterprise IT Support',
    ta: 'SMARTTECH — கணினி விற்பனை & அங்கீகரிக்கப்பட்ட பழுது மையம்',
  },
  seoDescription: {
    en: 'Shop enterprise laptops, desktops, printers, and components or book chip-level repairs with live ticket tracking.',
    ta: 'லேப்டாப், டெஸ்க்டாப், பிரிண்டர் விற்பனை மற்றும் நேரடி டிக்கெட் கண்காணிப்புடன் பழுது சேவைகள்.',
  },
  footerText: {
    en: 'Authorized multi-brand IT hardware dealer and ESD-safe chip-level repair laboratory serving professionals and enterprises.',
    ta: 'அங்கீகரிக்கப்பட்ட பல பிராண்ட் கணினி விற்பனையகம் மற்றும் ESD-பாதுகாப்பான சிப்-நிலை பழுது ஆய்வகம்.',
  },
  metrics: {
    yearsExperience: '14+ Yrs',
    devicesRepaired: '38,400+',
    enterpriseClients: '420+',
    avgTurnaround: '24 Hrs',
  },
};
