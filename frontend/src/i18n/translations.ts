export type Language = "en" | "hi" | "mr";

const translations = {
  en: {
    dashboard: "Overview", irrigation: "Irrigation", storage: "Storage", analytics: "Analytics", settings: "Settings",
    live: "LIVE", reconnecting: "RECONNECTING", offline: "OFFLINE", soil: "Soil moisture", rain: "Rain",
    temperature: "Temperature", humidity: "Humidity", pump: "Pump control", mode: "Control mode", turnOn: "Turn pump ON",
    turnOff: "Turn pump OFF", auto: "Automatic", manual: "Manual", safety: "Safety alerts", advice: "Today's advice",
    silo: "Storage stock", volume: "Estimated volume", height: "Stock height", space: "Available space", security: "Security",
    rfid: "RFID access log", search: "Search RFID records", reset: "Reset tamper alert", raw: "All live Firebase parameters",
    chooseCrop: "Crop profile", save: "Save profile", language: "Language", theme: "Dark mode", refresh: "Refresh",
    range: "Time range", export: "Download CSV", noData: "Waiting for live readings from Firebase…", source: "Source",
    runtime: "Pump runtime today", water: "Estimated water used", nodeHealth: "Node health", online: "Online", degraded: "Degraded", alert: "Alert",
    farmConsole: "FARM CONSOLE", fieldStatus: "FIELD STATUS", atGlance: "Your farm, at a glance", pumpRunning: "Pump running",
    pumpStopped: "Pump stopped", gasActive: "Gas alert active. Move people away and investigate only when safe.",
    tamperTitle: "Storage tamper alert", tamperMessage: "Unexpected stock change detected. Review the RFID audit log.",
    rainTitle: "Rain detected", rainMessage: "Review field conditions before manual irrigation.", confirmRain: "Rain is currently detected. Turn the pump on anyway?",
    fieldActions: "Field actions", historicReadings: "Historical field readings", pumpAccounting: "PUMP WATER ACCOUNTING",
    farmConfig: "Farm configuration", nextHour: "next hour", forecastUnavailable: "Unavailable", monitoring: "Monitoring field",
  },
  hi: {
    dashboard: "अवलोकन", irrigation: "सिंचाई", storage: "भंडारण", analytics: "विश्लेषण", settings: "सेटिंग्स",
    live: "लाइव", reconnecting: "फिर जुड़ रहा है", offline: "ऑफ़लाइन", soil: "मिट्टी की नमी", rain: "बारिश",
    temperature: "तापमान", humidity: "नमी", pump: "पंप नियंत्रण", mode: "नियंत्रण मोड", turnOn: "पंप चालू करें",
    turnOff: "पंप बंद करें", auto: "स्वचालित", manual: "मैनुअल", safety: "सुरक्षा चेतावनी", advice: "आज की सलाह",
    silo: "भंडार", volume: "अनुमानित मात्रा", height: "भंडार ऊंचाई", space: "खाली जगह", security: "सुरक्षा",
    rfid: "RFID प्रवेश लॉग", search: "RFID रिकॉर्ड खोजें", reset: "छेड़छाड़ चेतावनी रीसेट", raw: "सभी लाइव Firebase पैरामीटर",
    chooseCrop: "फसल प्रोफ़ाइल", save: "प्रोफ़ाइल सहेजें", language: "भाषा", theme: "डार्क मोड", refresh: "रीफ़्रेश",
    range: "समय सीमा", export: "CSV डाउनलोड", noData: "Firebase से लाइव रीडिंग की प्रतीक्षा…", source: "स्रोत",
    runtime: "आज पंप संचालन", water: "अनुमानित पानी", nodeHealth: "नोड स्थिति", online: "ऑनलाइन", degraded: "कमज़ोर", alert: "चेतावनी",
    farmConsole: "खेत नियंत्रण", fieldStatus: "खेत की स्थिति", atGlance: "आपके खेत का संक्षिप्त विवरण", pumpRunning: "पंप चल रहा है",
    pumpStopped: "पंप बंद है", gasActive: "गैस चेतावनी सक्रिय है। लोगों को दूर रखें और केवल सुरक्षित होने पर जांच करें।",
    tamperTitle: "भंडार से छेड़छाड़ चेतावनी", tamperMessage: "भंडार में अनपेक्षित बदलाव मिला। RFID लॉग देखें।",
    rainTitle: "बारिश का पता चला", rainMessage: "मैनुअल सिंचाई से पहले खेत की स्थिति जांचें।", confirmRain: "अभी बारिश हो रही है। क्या फिर भी पंप चालू करें?",
    fieldActions: "खेत के लिए सलाह", historicReadings: "पुराने खेत माप", pumpAccounting: "पंप और पानी का हिसाब",
    farmConfig: "खेत सेटिंग", nextHour: "अगले घंटे", forecastUnavailable: "उपलब्ध नहीं", monitoring: "खेत की निगरानी जारी है",
  },
  mr: {
    dashboard: "आढावा", irrigation: "सिंचन", storage: "साठवण", analytics: "विश्लेषण", settings: "सेटिंग्ज",
    live: "थेट", reconnecting: "पुन्हा जोडत आहे", offline: "ऑफलाइन", soil: "मातीतील ओलावा", rain: "पाऊस",
    temperature: "तापमान", humidity: "आर्द्रता", pump: "पंप नियंत्रण", mode: "नियंत्रण पद्धत", turnOn: "पंप सुरू करा",
    turnOff: "पंप बंद करा", auto: "स्वयंचलित", manual: "मॅन्युअल", safety: "सुरक्षा सूचना", advice: "आजचा सल्ला",
    silo: "साठा", volume: "अंदाजे घनफळ", height: "साठ्याची उंची", space: "उपलब्ध जागा", security: "सुरक्षा",
    rfid: "RFID प्रवेश नोंद", search: "RFID नोंदी शोधा", reset: "छेडछाड सूचना रीसेट", raw: "सर्व थेट Firebase मापदंड",
    chooseCrop: "पीक प्रोफाइल", save: "प्रोफाइल जतन करा", language: "भाषा", theme: "डार्क मोड", refresh: "रिफ्रेश",
    range: "कालावधी", export: "CSV डाउनलोड", noData: "Firebase कडून थेट वाचनाची प्रतीक्षा…", source: "स्रोत",
    runtime: "आजचा पंप कालावधी", water: "अंदाजे वापरलेले पाणी", nodeHealth: "नोड स्थिती", online: "ऑनलाइन", degraded: "कमकुवत", alert: "सूचना",
    farmConsole: "शेत नियंत्रण", fieldStatus: "शेताची स्थिती", atGlance: "तुमच्या शेताचा आढावा", pumpRunning: "पंप सुरू आहे",
    pumpStopped: "पंप बंद आहे", gasActive: "गॅसची सूचना सक्रिय आहे. लोकांना दूर ठेवा आणि सुरक्षित असल्यासच तपासणी करा.",
    tamperTitle: "साठ्यात छेडछाड सूचना", tamperMessage: "साठ्यात अनपेक्षित बदल आढळला. RFID नोंद तपासा.",
    rainTitle: "पाऊस आढळला", rainMessage: "मॅन्युअल सिंचनापूर्वी शेताची स्थिती तपासा.", confirmRain: "सध्या पाऊस आढळतो. तरीही पंप सुरू करायचा?",
    fieldActions: "शेतासाठी सल्ला", historicReadings: "मागील शेत मोजमाप", pumpAccounting: "पंप व पाण्याचा हिशेब",
    farmConfig: "शेत संरचना", nextHour: "पुढील तास", forecastUnavailable: "उपलब्ध नाही", monitoring: "शेत निरीक्षण सुरू आहे",
  },
} as const;

export type TranslationKey = keyof typeof translations.en;
export function translate(language: Language, key: TranslationKey): string {
  return translations[language][key];
}

export function advisoryCopy(language: Language, title: string, message: string): { title: string; message: string } {
  if (language === "en") return { title, message };
  const isHindi = language === "hi";
  const copy: Record<string, { title: string; hiTitle: string; mrTitle: string; hiMessage: string; mrMessage: string }> = {
    "Consider skipping irrigation": {
      title, hiTitle: "सिंचाई रोकने पर विचार करें", mrTitle: "सिंचन टाळण्याचा विचार करा",
      hiMessage: "अगले 12 घंटों में बारिश की संभावना अधिक है। पंप चलाने से पहले खेत की स्थिति जांचें।",
      mrMessage: "पुढील 12 तासांत पावसाची शक्यता जास्त आहे. पंप सुरू करण्यापूर्वी शेत तपासा.",
    },
    "Forecast unavailable": {
      title, hiTitle: "मौसम पूर्वानुमान उपलब्ध नहीं", mrTitle: "हवामान अंदाज उपलब्ध नाही",
      hiMessage: "बारिश से जुड़ी सलाह उपलब्ध नहीं है। सिंचाई से पहले स्थानीय परिस्थितियां जांचें।",
      mrMessage: "पावसाबाबतचा सल्ला उपलब्ध नाही. सिंचनापूर्वी स्थानिक परिस्थिती तपासा.",
    },
    "Crop water stress": {
      title, hiTitle: "फसल में पानी का तनाव", mrTitle: "पिकांवरील पाण्याचा ताण",
      hiMessage: message.includes("Low VPD") ? "नमी अधिक है; फफूंद का जोखिम बढ़ सकता है।" : message.includes("High VPD") ? "वाष्पीकरण तेज़ हो सकता है। मिट्टी की नमी जांचें और जरूरत पर सिंचाई करें।" : "VPD सामान्य अनुकूल सीमा में है।",
      mrMessage: message.includes("Low VPD") ? "आर्द्रता जास्त आहे; बुरशीचा धोका वाढू शकतो." : message.includes("High VPD") ? "पाण्याचे बाष्पीभवन वेगाने होऊ शकते. मातीतील ओलावा तपासा." : "VPD योग्य मर्यादेत आहे.",
    },
    "High heat index": {
      title, hiTitle: "गर्मी का प्रभाव अधिक", mrTitle: "उष्णतेचा निर्देशांक जास्त",
      hiMessage: "अधिक गर्मी में खेत का पानी जांचें और दोपहर के समय भारी काम से बचें।",
      mrMessage: "जास्त उष्णतेत पिकांना पाणी पुरेसे आहे का तपासा आणि दुपारी कष्टाचे काम टाळा.",
    },
    "Air / gas safety alert": {
      title, hiTitle: "हवा / गैस सुरक्षा चेतावनी", mrTitle: "हवा / गॅस सुरक्षा सूचना",
      hiMessage: "गैस चेतावनी सक्रिय है। लोगों को दूर रखें और सुरक्षित होने पर ही स्रोत की जांच करें।",
      mrMessage: "गॅसची सूचना सक्रिय आहे. लोकांना दूर ठेवा आणि सुरक्षित असल्यासच स्रोत तपासा.",
    },
    "Possible spoilage or fumes": {
      title, hiTitle: "खराबी या धुएं का जोखिम", mrTitle: "माल खराब होणे किंवा धुराचा धोका",
      hiMessage: "NH₃/CO₂ अधिक हो सकता है। वेंटिलेशन जांचें और भंडार को सुरक्षित तरीके से देखें।",
      mrMessage: "NH₃/CO₂ वाढलेले असू शकते. हवा खेळती ठेवा आणि साठ्याची सुरक्षितपणे तपासणी करा.",
    },
    "Storage stock is low": {
      title, hiTitle: "भंडार में स्टॉक कम है", mrTitle: "साठ्यातील माल कमी आहे",
      hiMessage: "भंडार का स्तर कम है। दोबारा भरने या इन्वेंटरी की योजना बनाएं।",
      mrMessage: "साठ्याची पातळी कमी आहे. पुन्हा भरण्याचे किंवा साठा नियोजन करा.",
    },
    "Storage tamper alert": {
      title, hiTitle: "भंडार से छेड़छाड़ चेतावनी", mrTitle: "साठ्यात छेडछाड सूचना",
      hiMessage: "अनधिकृत बदलाव का संकेत मिला। RFID लॉग देखें और भंडार की जांच करें।",
      mrMessage: "अनधिकृत बदल आढळला. RFID नोंद तपासा आणि साठ्याची पाहणी करा.",
    },
    "No immediate action": {
      title, hiTitle: "अभी कोई कार्रवाई जरूरी नहीं", mrTitle: "सध्या तातडीची कृती आवश्यक नाही",
      hiMessage: "उपलब्ध रीडिंग में तत्काल कृषि चेतावनी नहीं है।", mrMessage: "सध्याच्या वाचनात तातडीची कृषी सूचना नाही.",
    },
  };
  const item = copy[title];
  return item ? { title: isHindi ? item.hiTitle : item.mrTitle, message: isHindi ? item.hiMessage : item.mrMessage } : { title, message };
}
