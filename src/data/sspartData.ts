import type { Language } from '../types';

export const CUSTOMER_CARE_PHONE = '9491954341';

export const HYDERABAD_LOCALITIES = [
  'Vanasthalipuram',
  'LB Nagar',
  'Ameerpet',
  'Dilsukhnagar',
  'Madhapur',
  'Kukatpally',
  'Secunderabad',
  'Gachibowli',
  'Uppal',
  'Jubilee Hills',
  'Banjara Hills',
  'Miyapur',
];

export const HYDERABAD_CENTER = { lat: 17.385, lng: 78.4867 };

export const HYDERABAD_LOCALITY_COORDS: Record<
  string,
  { lat: number; lng: number }
> = {
  Vanasthalipuram: { lat: 17.3292, lng: 78.5567 },
  'LB Nagar': { lat: 17.3457, lng: 78.5522 },
  Ameerpet: { lat: 17.4375, lng: 78.4482 },
  Dilsukhnagar: { lat: 17.3688, lng: 78.5247 },
  Madhapur: { lat: 17.4483, lng: 78.3915 },
  Kukatpally: { lat: 17.4948, lng: 78.3996 },
  Secunderabad: { lat: 17.4399, lng: 78.4983 },
  Gachibowli: { lat: 17.4401, lng: 78.3489 },
  Uppal: { lat: 17.4018, lng: 78.5602 },
  'Jubilee Hills': { lat: 17.4326, lng: 78.4071 },
  'Banjara Hills': { lat: 17.4156, lng: 78.4347 },
  Miyapur: { lat: 17.4968, lng: 78.3614 },
};

export interface PartnerAppTranslations {
  appName: string;
  appShortName: string;
  appSubtitle: string;
  headerSubline: string;
  splashTitle: string;
  splashSubtitle: string;
  splashActionBtn: string;
  splashDashboardBtn: string;
  langToggle: string;
  partnerHomeHeroTitle: string;
  startNavigationBtn: string;
  liveMapGpsActiveLabel: string;
  liveMapCenterBtnLabel: string;
  partnerLoginTab: string;
  partnerRegisterTab: string;
  partnerIdOrPhoneLabel: string;
  partnerIdOrPhonePlaceholder: string;
  partnerLoginBtn: string;
  partnerNameLabel: string;
  partnerNamePlaceholder: string;
  partnerPhoneLabel: string;
  partnerPhonePlaceholder: string;
  partnerAreaLabel: string;
  partnerAreaPlaceholder: string;
  partnerBikeLabel: string;
  partnerBikePlaceholder: string;
  partnerRegisterBtn: string;
  partnerPasswordLabel: string;
  partnerPasswordPlaceholder: string;
  partnerPasswordMinError: string;
  partnerInvalidCredentialsError: string;
  partnerAccountNotFoundError: string;
  partnerWrongPasswordError: string;
  partnerLegacyNoPasswordError: string;
  partnerNetworkConnectionError: string;
  partnerPermissionDeniedError: string;
  partnerDuplicatePhoneError: string;
  partnerLoginSubNote: string;
  partnerForgotPasswordLink: string;
  partnerResetTitle: string;
  partnerResetSubNote: string;
  partnerNewPasswordLabel: string;
  partnerConfirmPasswordLabel: string;
  partnerConfirmPasswordPlaceholder: string;
  partnerPasswordMismatchError: string;
  partnerResetSubmitBtn: string;
  partnerResetSubmittingBtn: string;
  partnerBackToLoginBtn: string;
  partnerResetSuccessToast: string;
  validationError: string;
  partnerWelcomePrefix: string;
  partnerDutyOffLogoutBtn: string;
  partnerGpsLiveBadge: string;
  partnerGpsSearchingBadge: string;
  partnerGpsManualFallbackTitle: string;
  partnerGpsManualSelectLabel: string;
  partnerApprovedBadge: string;
  partnerStatusPending: string;
  partnerStatusRejected: string;
  partnerPendingApprovalTitle: string;
  partnerPendingApprovalDesc: string;
  partnerRejectedTitle: string;
  partnerRejectedDesc: string;
  partnerRegistrationPendingToast: string;
  partnerSendNewIdWhatsappBtn: string;
  partnerRefreshStatusBtn: string;
  partnerStatusRefreshedToast: string;
  careCallLabel: string;
  partnerAvailableOrdersTitle: string;
  partnerMyBookingsTitle: string;
  partnerMyBookingsSub: string;
  partnerPickupLabel: string;
  partnerDropLabel: string;
  partnerItemLabel: string;
  partnerAcceptBtn: string;
  partnerAcceptingLabel: string;
  partnerAcceptedBadge: string;
  partnerMarkPickedUpBtn: string;
  partnerPickedUpBadge: string;
  partnerMarkDeliveredBtn: string;
  partnerCompletedBadge: string;
  partnerNoAvailableOrders: string;
  partnerNoAcceptedOrders: string;
  partnerAvailableStatLabel: string;
  partnerActiveStatLabel: string;
  partnerCompletedStatLabel: string;
  partnerActiveTabLabel: string;
  partnerCompletedTabLabel: string;
  partnerNoCompletedOrders: string;
  partnerAcceptedToast: string;
  partnerPickedUpToast: string;
  partnerCompletedToast: string;
  partnerKmAwayLabel: string;
  partnerIncomingModalTitle: string;
  partnerIncomingModalSub: string;
  partnerDistanceLabel: string;
  partnerEarningsLabel: string;
  partnerAcceptActionBtn: string;
  partnerDeclineActionBtn: string;
  partnerOrderAlreadyClaimedToast: string;
  partnerPickupOtpAskLabel: string;
  partnerAcceptPermissionErrorToast: string;
  partnerAcceptNetworkErrorToast: string;
  partnerAcceptGenericErrorToast: string;
  partnerSyncWarningToast: string;
  partnerCustomerDetailsHeading: string;
  partnerCustomerLabel: string;
  partnerCallCustomerBtn: string;
  partnerFullAddressLabel: string;
  partnerLoadingCustomerDetails: string;
  enableAlertsBtn: string;
  alertsEnabledLabel: string;
  testAlertBtn: string;
  testAlertToast: string;
  wakeLockActiveLabel: string;
  wakeLockKeepAwakeBtn: string;
  wakeLockUnsupportedLabel: string;
  partnerLoggedOutToast: string;
  footerText: string;
  appInfoRatesBtn: string;
}

export interface AppInfoTranslations {
  courierRuleTitle: string;
  courierRuleDesc: string;
  homeServiceRuleTitle: string;
  homeServiceRuleDesc: string;
  noteBannerPrefix: string;
  noteBannerBody: string;
}

export const TRANSLATIONS: Record<Language, AppInfoTranslations> = {
  te: {
    courierRuleTitle: 'స్పాట్ డెలివరీ & కొరియర్ రేటు',
    courierRuleDesc:
      'మొదటి 3 కి.మీ వరకు కనీస ఛార్జీ ₹30, ఆ తర్వాత ప్రతి కిలోమీటరుకు ₹8. లైవ్ రూట్ దూరం ఆధారంగా పారదర్శక ఛార్జీ.',
    homeServiceRuleTitle: 'హోమ్ సర్వీస్ రిజిస్ట్రేషన్',
    homeServiceRuleDesc:
      'ఎలక్ట్రీషియన్, ప్లంబర్, AC, కార్పెంటర్ & వాషింగ్ మెషిన్ సర్వీసుల విజిట్/ఇన్‌స్పెక్షన్ రిజిస్ట్రేషన్ ఛార్జీ ₹199.',
    noteBannerPrefix: 'గమనిక:',
    noteBannerBody:
      'అధిక బరువు పార్సెళ్లు, విడి భాగాలు లేదా అదనపు రిపేర్ పనులకు పని ప్రారంభించే ముందు కస్టమర్ అంగీకారంతో ఛార్జీలు నిర్ధారించబడతాయి. సహాయం కోసం 9491954341 కు కాల్ చేయండి.',
  },
  en: {
    courierRuleTitle: 'Spot Delivery & Courier Rate',
    courierRuleDesc:
      '₹30 base fare for the first 3 km, plus ₹8 per additional km across Hyderabad. Transparent distance-based pricing.',
    homeServiceRuleTitle: 'Home Service Registration',
    homeServiceRuleDesc:
      '₹199 standard visit & inspection registration fee for Electrician, Plumber, AC, Carpenter & Washing Machine services.',
    noteBannerPrefix: 'Note:',
    noteBannerBody:
      'Spare parts, additional repair scope, or extra parcel weight charges are confirmed upfront before service. For assistance, call Customer Care at 9491954341.',
  },
};

export const PARTNER_TRANSLATIONS: Record<Language, PartnerAppTranslations> = {
  te: {
    appName: 'S Spot Delivery Partner',
    appShortName: 'S Spot Partner',
    appSubtitle: 'హైదరాబాద్ బైక్ & సైకిల్ డెలివరీ రైడర్ పోర్టల్',
    headerSubline: 'హైదరాబాద్ రైడర్ డిస్పాచ్ & లైవ్ ఆర్డర్స్',
    splashTitle: 'S Spot డెలివరీ పార్టనర్',
    splashSubtitle: 'హైదరాబాద్ ఫాస్ట్ పార్సెల్ డెలివరీ & లైవ్ ఆర్డర్స్',
    splashActionBtn: 'రైడర్ లాగిన్‌కు వెళ్ళండి',
    splashDashboardBtn: 'డ్యూటీ ప్రారంభించండి',
    langToggle: 'English',
    partnerHomeHeroTitle: 'S Spot కొరియర్ పార్ట్నర్',
    startNavigationBtn: 'నావిగేషన్ ఆన్ చేయండి (Google Maps)',
    liveMapGpsActiveLabel: 'లైవ్ GPS · హైదరాబాద్',
    liveMapCenterBtnLabel: 'నా లొకేషన్',
    partnerLoginTab: 'రైడర్ లాగిన్',
    partnerRegisterTab: 'కొత్త రిజిస్ట్రేషన్ (Bike / Cycle)',
    partnerIdOrPhoneLabel: 'మొబైల్ నంబర్ లేదా పార్టనర్ ID',
    partnerIdOrPhonePlaceholder: 'ఉదా: 9876543210 లేదా SSP-1234',
    partnerLoginBtn: 'లాగిన్ అవ్వండి (Duty ON)',
    partnerNameLabel: 'పూర్తి పేరు (Full Name)',
    partnerNamePlaceholder: 'ఉదా: సురేష్ కుమార్',
    partnerPhoneLabel: 'మొబైల్ నంబర్ (WhatsApp)',
    partnerPhonePlaceholder: '10 అంకెల మొబైల్ నంబర్',
    partnerAreaLabel: 'ప్రాంతం (Area in Hyderabad)',
    partnerAreaPlaceholder: 'ఉదా: వనస్థలీపురం / LB నగర్',
    partnerBikeLabel: 'బైక్ / సైకిల్ నంబర్ (Vehicle)',
    partnerBikePlaceholder: 'ఉదా: TS 07 AB 1234 లేదా CYCLE',
    partnerRegisterBtn: 'ID క్రియేట్ చేసి రిజిస్టర్ అవ్వండి',
    partnerPasswordLabel: 'పాస్‌వర్డ్ (Password)',
    partnerPasswordPlaceholder: 'కనీసం 6 అక్షరాలు / అంకెలు',
    partnerPasswordMinError: 'దయచేసి కనీసం 6 అక్షరాల పాస్‌వర్డ్ నమోదు చేయండి.',
    partnerInvalidCredentialsError:
      'తప్పు మొబైల్ నంబర్ / పార్టనర్ ID లేదా పాస్‌వర్డ్! దయచేసి సరిచూసుకోండి.',
    partnerAccountNotFoundError:
      'ఈ మొబైల్ నంబర్ లేదా పార్టనర్ ID తో రైడర్ అకౌంట్ కనుగొనబడలేదు. దయచేసి కొత్త రిజిస్ట్రేషన్ చేయండి లేదా నంబర్ సరిచూసుకోండి.',
    partnerWrongPasswordError:
      'పాస్‌వర్డ్ సరిపోలలేదు. దయచేసి సరైన పాస్‌వర్డ్ నమోదు చేసి మళ్ళీ ప్రయత్నించండి.',
    partnerLegacyNoPasswordError:
      'ఈ పాత పార్టనర్ ID కు పాస్‌వర్డ్ సెట్ కాలేదు. దయచేసి మీ 10-అంకెల మొబైల్ నంబర్‌తో కొత్త రిజిస్ట్రేషన్ చేయండి లేదా కస్టమర్ కేర్‌ను సంప్రదించండి.',
    partnerNetworkConnectionError:
      'డేటాబేస్ / ఇంటర్నెట్ కనెక్షన్ సమస్య ఉంది. దయచేసి నెట్‌వర్క్ చెక్ చేసి మళ్ళీ ప్రయత్నించండి.',
    partnerPermissionDeniedError:
      'డేటాబేస్ అనుమతి సమస్య (Permission Error). దయచేసి కస్టమర్ కేర్ (9491954341) ను సంప్రదించండి.',
    partnerDuplicatePhoneError:
      'ఈ మొబైల్ నంబర్‌తో ఇప్పటికే పార్టనర్ ID రిజిస్టర్ అయి ఉంది. దయచేసి లాగిన్ చేయండి.',
    partnerLoginSubNote:
      'మొబైల్ నంబర్ లేదా పార్టనర్ ID మరియు పాస్‌వర్డ్‌తో నేరుగా లాగిన్ అవ్వండి',
    partnerForgotPasswordLink:
      'పాస్‌వర్డ్ మర్చిపోయారా? కొత్త పాస్‌వర్డ్ క్రియేట్ చేయండి',
    partnerResetTitle: 'కొత్త పాస్‌వర్డ్ క్రియేట్ చేయండి',
    partnerResetSubNote:
      'మీ రిజిస్టర్ అయిన మొబైల్ నంబర్ లేదా పార్టనర్ ID నమోదు చేసి కొత్త పాస్‌వర్డ్ సెట్ చేసుకోండి.',
    partnerNewPasswordLabel: 'కొత్త పాస్‌వర్డ్ (New Password)',
    partnerConfirmPasswordLabel: 'కొత్త పాస్‌వర్డ్ నిర్ధారించండి (Confirm Password)',
    partnerConfirmPasswordPlaceholder: 'కొత్త పాస్‌వర్డ్‌ను మళ్ళీ నమోదు చేయండి',
    partnerPasswordMismatchError:
      'కొత్త పాస్‌వర్డ్ మరియు నిర్ధారణ పాస్‌వర్డ్ సరిపోలలేదు. దయచేసి సరిచూసుకోండి.',
    partnerResetSubmitBtn: 'కొత్త పాస్‌వర్డ్ సేవ్ చేయండి',
    partnerResetSubmittingBtn: 'పాస్‌వర్డ్ అప్‌డేట్ అవుతోంది...',
    partnerBackToLoginBtn: 'లాగిన్‌కు తిరిగి వెళ్ళండి',
    partnerResetSuccessToast:
      'కొత్త పాస్‌వర్డ్ అప్‌డేట్ అయింది! దయచేసి కొత్త పాస్‌వర్డ్‌తో లాగిన్ చేయండి',
    validationError:
      'దయచేసి సరైన పేరు, 10-అంకెల ఫోన్ నంబర్, ప్రాంతం మరియు వాహనం/సైకిల్ వివరాలు నమోదు చేయండి.',
    partnerWelcomePrefix: 'స్వాగతం,',
    partnerDutyOffLogoutBtn: 'లాగౌట్ (Duty OFF)',
    partnerGpsLiveBadge: 'ఆన్‌లైన్ · లైవ్ GPS యాక్టివ్',
    partnerGpsSearchingBadge: 'GPS లొకేషన్ తీసుకుంటోంది...',
    partnerGpsManualFallbackTitle:
      'GPS లభించకపోతే మీ ప్రస్తుత హైదరాబాద్ ప్రాంతాన్ని ఎంచుకోండి:',
    partnerGpsManualSelectLabel: 'నా ప్రస్తుత ప్రాంతం సెట్ చేయి',
    partnerApprovedBadge: 'అప్రూవ్ చేసిన పార్టనర్',
    partnerStatusPending: 'అప్రూవల్ పెండింగ్',
    partnerStatusRejected: 'తిరస్కరించబడింది',
    partnerPendingApprovalTitle: 'కస్టమర్ కేర్ అప్రూవల్ కోసం వేచి ఉంది',
    partnerPendingApprovalDesc:
      'మీ రిజిస్ట్రేషన్ పూర్తయింది. కస్టమర్ కేర్ (9491954341) మీ వివరాలు చూసి అప్రూవల్ ఇచ్చిన తర్వాత మాత్రమే మీరు డెలివరీ ఆర్డర్స్ చూడగలరు మరియు యాక్సెప్ట్ చేయగలరు.',
    partnerRejectedTitle: 'మీ పార్టనర్ అకౌంట్ అప్రూవల్ నిలిపివేయబడింది',
    partnerRejectedDesc:
      'దయచేసి మరిన్ని వివరాల కోసం Sspart కస్టమర్ కేర్ (9491954341) ను సంప్రదించండి.',
    partnerRegistrationPendingToast:
      'రిజిస్ట్రేషన్ పూర్తయింది! కస్టమర్ కేర్ అప్రూవల్ తర్వాత మీకు డెలివరీలు కనిపిస్తాయి.',
    partnerSendNewIdWhatsappBtn: 'కొత్త రైడర్ ID WhatsApp లో పంపండి',
    partnerRefreshStatusBtn: 'అప్రూవల్ స్టేటస్ రీఫ్రెష్ చేయి',
    partnerStatusRefreshedToast: 'అప్రూవల్ స్టేటస్ అప్‌డేట్ చేయబడింది.',
    careCallLabel: 'కస్టమర్ కేర్',
    partnerAvailableOrdersTitle: 'అందుబాటులో ఉన్న ఆర్డర్స్',
    partnerMyBookingsTitle: 'మై బుకింగ్స్ (My Bookings)',
    partnerMyBookingsSub:
      'మీరు యాక్సెప్ట్ చేసిన, పికప్ చేసిన మరియు పూర్తి చేసిన డెలివరీ ఆర్డర్లు',
    partnerPickupLabel: 'పికప్',
    partnerDropLabel: 'డ్రాప్',
    partnerItemLabel: 'వస్తువు / వివరాలు',
    partnerAcceptBtn: 'Accept Order (ఆర్డర్ తీసుకోండి)',
    partnerAcceptingLabel: 'యాక్సెప్ట్ అవుతోంది...',
    partnerAcceptedBadge: 'యాక్సెప్ట్ చేయబడింది',
    partnerMarkPickedUpBtn: 'పికప్ పూర్తయింది (Picked Up)',
    partnerPickedUpBadge: 'పికప్ అయింది (On Route to Drop)',
    partnerMarkDeliveredBtn: 'డెలివరీ పూర్తయింది (Delivered)',
    partnerCompletedBadge: 'డెలివరీ పూర్తయింది',
    partnerNoAvailableOrders:
      'ప్రస్తుతం కొత్త బుకింగ్స్ లేవు · No active bookings right now — Ready for new orders',
    partnerNoAcceptedOrders:
      'ప్రస్తుతం యాక్టివ్ బుకింగ్స్ లేవు · No active bookings right now — Ready for new orders',
    partnerAvailableStatLabel: 'అందుబాటులో ఉన్నవి',
    partnerActiveStatLabel: 'యాక్టివ్ ఆర్డర్స్',
    partnerCompletedStatLabel: 'పూర్తయిన ఆర్డర్స్',
    partnerActiveTabLabel: 'యాక్టివ్ ఆర్డర్స్',
    partnerCompletedTabLabel: 'పూర్తయిన ఆర్డర్స్',
    partnerNoCompletedOrders:
      'ప్రస్తుతం పూర్తయిన బుకింగ్స్ లేవు · No completed bookings right now — Ready for new orders',
    partnerAcceptedToast: 'డెలివరీ ఆర్డర్ యాక్సెప్ట్ చేయబడింది!',
    partnerPickedUpToast: 'పార్సల్ పికప్ అయింది! డ్రాప్ లొకేషన్‌కు వెళ్ళండి.',
    partnerCompletedToast: 'డెలివరీ పూర్తయినట్లు అప్‌డేట్ చేయబడింది!',
    partnerKmAwayLabel: 'కి.మీ దూరంలో',
    partnerIncomingModalTitle: 'కొత్త డెలివరీ ఆర్డర్ వచ్చింది!',
    partnerIncomingModalSub:
      'సమీప 10 కి.మీ పరిధిలో కొత్త పికప్ అభ్యర్థన · వెంటనే స్పందించండి',
    partnerDistanceLabel: 'ట్రిప్ దూరం',
    partnerEarningsLabel: 'మీ ఆదాయం',
    partnerAcceptActionBtn: 'ACCEPT (యాక్సెప్ట్)',
    partnerDeclineActionBtn: 'DECLINE (తిరస్కరించు)',
    partnerOrderAlreadyClaimedToast:
      'ఈ ఆర్డర్‌ను ఇప్పటికే మరో రైడర్ యాక్సెప్ట్ చేశారు.',
    partnerPickupOtpAskLabel: 'పికప్ వద్ద కస్టమర్‌ను 4-అంకెల OTP అడగండి',
    partnerAcceptPermissionErrorToast:
      'బుకింగ్ స్టేటస్ అప్‌డేట్ చేయడానికి అనుమతి లేదు. దయచేసి కస్టమర్ కేర్‌ను సంప్రదించండి.',
    partnerAcceptNetworkErrorToast:
      'నెట్‌వర్క్ సమస్య ఉంది. దయచేసి ఇంటర్నెట్ చెక్ చేసి మళ్ళీ ప్రయత్నించండి.',
    partnerAcceptGenericErrorToast:
      'బుకింగ్ అప్‌డేట్ చేయలేకపోయాము. దయచేసి మళ్ళీ ప్రయత్నించండి.',
    partnerSyncWarningToast:
      'బుకింగ్స్ సింక్‌లో తాత్కాలిక సమస్య ఉంది. మళ్ళీ ప్రయత్నిస్తోంది...',
    partnerCustomerDetailsHeading: 'కస్టమర్ / సెండర్ & రిసీవర్ వివరాలు',
    partnerCustomerLabel: 'కస్టమర్',
    partnerCallCustomerBtn: 'కాల్ చేయండి',
    partnerFullAddressLabel: 'పూర్తి చిరునామా / రూట్',
    partnerLoadingCustomerDetails: 'కస్టమర్ వివరాలు లోడ్ అవుతున్నాయి...',
    enableAlertsBtn: 'రింగ్‌టోన్ & అలర్ట్స్ ఆన్ చేయి',
    alertsEnabledLabel: 'అలర్ట్‌లు సిద్ధంగా ఉన్నాయి',
    testAlertBtn: 'రింగ్‌టోన్ టెస్ట్',
    testAlertToast: 'డెలివరీ రింగ్‌టోన్ & వైబ్రేషన్ టెస్ట్ ప్లే అయింది!',
    wakeLockActiveLabel: 'స్క్రీన్ Wake-Lock ఆన్',
    wakeLockKeepAwakeBtn: 'స్క్రీన్ ఆన్ ఉంచు',
    wakeLockUnsupportedLabel: 'Wake-Lock సపోర్ట్ లేదు',
    partnerLoggedOutToast: 'మీరు డ్యూటీ నుండి లాగౌట్ అయ్యారు.',
    footerText: 'S Spot Delivery Partner · హైదరాబాద్ రైడర్ నెట్‌వర్క్',
    appInfoRatesBtn: 'యాప్ సమాచారం & రేట్లు',
  },
  en: {
    appName: 'S Spot Delivery Partner',
    appShortName: 'S Spot Partner',
    appSubtitle: 'Hyderabad Bike & Cycle Delivery Rider Portal',
    headerSubline: 'Hyderabad Rider Dispatch & Live Orders',
    splashTitle: 'S Spot Delivery Partner',
    splashSubtitle: 'Fast Hyderabad Parcel Dispatch & Live Orders',
    splashActionBtn: 'Continue to Rider Login',
    splashDashboardBtn: 'Continue to Start Duty',
    langToggle: 'తెలుగు',
    partnerHomeHeroTitle: 'S Spot Courier Partner',
    startNavigationBtn: 'Start Navigation (Google Maps)',
    liveMapGpsActiveLabel: 'Live GPS · Hyderabad',
    liveMapCenterBtnLabel: 'My GPS',
    partnerLoginTab: 'Rider Login',
    partnerRegisterTab: 'New Registration (Bike / Cycle)',
    partnerIdOrPhoneLabel: 'Mobile Number or Partner ID',
    partnerIdOrPhonePlaceholder: 'e.g. 9876543210 or SSP-1234',
    partnerLoginBtn: 'Login (Duty ON)',
    partnerNameLabel: 'Full Name',
    partnerNamePlaceholder: 'e.g. Suresh Kumar',
    partnerPhoneLabel: 'Mobile Number (WhatsApp)',
    partnerPhonePlaceholder: '10-digit WhatsApp mobile number',
    partnerAreaLabel: 'Area in Hyderabad',
    partnerAreaPlaceholder: 'e.g. Vanasthalipuram / LB Nagar',
    partnerBikeLabel: 'Bike / Cycle Details',
    partnerBikePlaceholder: 'e.g. TS 07 AB 1234 or BICYCLE',
    partnerRegisterBtn: 'Create Partner ID & Register',
    partnerPasswordLabel: 'Password',
    partnerPasswordPlaceholder: 'Minimum 6 characters',
    partnerPasswordMinError: 'Please enter a password of at least 6 characters.',
    partnerInvalidCredentialsError:
      'Invalid Mobile Number / Partner ID or Password. Please try again.',
    partnerAccountNotFoundError:
      'No Delivery Partner account found for that Mobile Number or Partner ID. Please check it or register as a new partner.',
    partnerWrongPasswordError:
      'Incorrect password. Please check your password and try again.',
    partnerLegacyNoPasswordError:
      'This older Partner ID does not have a login password set. Please register with your 10-digit mobile number or contact Customer Care.',
    partnerNetworkConnectionError:
      'Unable to connect to the database. Please check your internet connection and try again.',
    partnerPermissionDeniedError:
      'Database permission denied while signing in. Please contact Customer Care (9491954341).',
    partnerDuplicatePhoneError:
      'This Mobile Number is already registered. Please sign in on the Login tab.',
    partnerLoginSubNote:
      'Sign in directly with your Mobile Number (or Partner ID) and Password',
    partnerForgotPasswordLink: 'Forgot Password? Create New Password',
    partnerResetTitle: 'Create New Password',
    partnerResetSubNote:
      'Enter your registered mobile number or Partner ID to set a new login password.',
    partnerNewPasswordLabel: 'New Password',
    partnerConfirmPasswordLabel: 'Confirm New Password',
    partnerConfirmPasswordPlaceholder: 'Re-enter your new password',
    partnerPasswordMismatchError:
      'New password and confirm password do not match. Please check and try again.',
    partnerResetSubmitBtn: 'Save New Password',
    partnerResetSubmittingBtn: 'Updating Password...',
    partnerBackToLoginBtn: 'Back to Login',
    partnerResetSuccessToast:
      'Password updated successfully! Please log in with your new password',
    validationError:
      'Please enter your name, 10-digit mobile number, Hyderabad area, and vehicle/cycle details.',
    partnerWelcomePrefix: 'Welcome,',
    partnerDutyOffLogoutBtn: 'Logout (Duty OFF)',
    partnerGpsLiveBadge: 'ONLINE · Live GPS Active',
    partnerGpsSearchingBadge: 'Acquiring Live GPS...',
    partnerGpsManualFallbackTitle:
      'GPS unavailable? Select your current Hyderabad zone:',
    partnerGpsManualSelectLabel: 'Set Current Area',
    partnerApprovedBadge: 'Approved Delivery Partner',
    partnerStatusPending: 'Pending Approval',
    partnerStatusRejected: 'Rejected',
    partnerPendingApprovalTitle: 'Waiting for Customer Care Approval',
    partnerPendingApprovalDesc:
      'Your registration is saved with status "pending". You cannot view or accept delivery orders until Customer Care (9491954341) approves your Partner ID.',
    partnerRejectedTitle: 'Partner Account Suspended / Rejected',
    partnerRejectedDesc:
      'Please contact Sspart Customer Care (9491954341) for assistance with your Rider ID.',
    partnerRegistrationPendingToast:
      'Registration submitted! Status is pending until Customer Care approves your ID.',
    partnerSendNewIdWhatsappBtn: 'Send New Rider ID via WhatsApp',
    partnerRefreshStatusBtn: 'Check Approval Status Now',
    partnerStatusRefreshedToast: 'Partner approval status refreshed.',
    careCallLabel: 'Customer Care',
    partnerAvailableOrdersTitle: 'Available Orders',
    partnerMyBookingsTitle: 'My Bookings (మై బుకింగ్స్)',
    partnerMyBookingsSub:
      'Your assigned active deliveries, pickup progress, and completed trips',
    partnerPickupLabel: 'Pickup',
    partnerDropLabel: 'Drop',
    partnerItemLabel: 'Parcel / Item',
    partnerAcceptBtn: 'Accept Order (ఆర్డర్ తీసుకోండి)',
    partnerAcceptingLabel: 'Accepting...',
    partnerAcceptedBadge: 'Accepted',
    partnerMarkPickedUpBtn: 'Mark Picked Up',
    partnerPickedUpBadge: 'Picked Up (En Route to Drop)',
    partnerMarkDeliveredBtn: 'Mark Delivered',
    partnerCompletedBadge: 'Delivered',
    partnerNoAvailableOrders:
      'No active bookings right now / ప్రస్తుతం కొత్త బుకింగ్స్ లేవు — Ready for new orders',
    partnerNoAcceptedOrders:
      'No active bookings right now / ప్రస్తుతం కొత్త బుకింగ్స్ లేవు — Ready for new orders',
    partnerAvailableStatLabel: 'Available',
    partnerActiveStatLabel: 'Active Orders',
    partnerCompletedStatLabel: 'Completed Orders',
    partnerActiveTabLabel: 'Active Orders',
    partnerCompletedTabLabel: 'Completed Orders',
    partnerNoCompletedOrders:
      'No completed bookings right now / ప్రస్తుతం పూర్తయిన బుకింగ్స్ లేవు — Ready for new orders',
    partnerAcceptedToast: 'Delivery order accepted and synced!',
    partnerPickedUpToast: 'Marked as Picked Up! Head to drop location.',
    partnerCompletedToast: 'Delivery marked as completed!',
    partnerKmAwayLabel: 'km away',
    partnerIncomingModalTitle: 'New Delivery Order Incoming!',
    partnerIncomingModalSub:
      'Live pickup request within 10 km · Respond immediately',
    partnerDistanceLabel: 'Trip Distance',
    partnerEarningsLabel: 'Earnings',
    partnerAcceptActionBtn: 'ACCEPT',
    partnerDeclineActionBtn: 'DECLINE',
    partnerOrderAlreadyClaimedToast:
      'This order was already claimed by another rider.',
    partnerPickupOtpAskLabel:
      'Ask customer for the 4-digit Pickup OTP at pickup',
    partnerAcceptPermissionErrorToast:
      'Permission issue updating booking status. Please contact Customer Care or try again.',
    partnerAcceptNetworkErrorToast:
      'Network issue updating booking status. Please check your connection and try again.',
    partnerAcceptGenericErrorToast:
      'Unable to update booking status right now. Please try again.',
    partnerSyncWarningToast:
      'Temporary network or permission issue syncing bookings.',
    partnerCustomerDetailsHeading: 'Customer / Sender & Receiver Details',
    partnerCustomerLabel: 'Customer',
    partnerCallCustomerBtn: 'Call Customer',
    partnerFullAddressLabel: 'Full Route / Address',
    partnerLoadingCustomerDetails: 'Loading customer details...',
    enableAlertsBtn: 'Enable Sound & Alerts',
    alertsEnabledLabel: 'Alerts Enabled',
    testAlertBtn: 'Test Ringtone',
    testAlertToast: 'Dispatch ringtone & vibration test played!',
    wakeLockActiveLabel: 'Screen Wake-Lock ON',
    wakeLockKeepAwakeBtn: 'Keep Screen Awake',
    wakeLockUnsupportedLabel: 'Wake-Lock unsupported',
    partnerLoggedOutToast: 'You have logged out from duty.',
    footerText: 'S Spot Delivery Partner · Hyderabad Rider Network',
    appInfoRatesBtn: 'App Info & Rates',
  },
};
